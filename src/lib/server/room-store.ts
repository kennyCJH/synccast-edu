import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import type { RoomAction, RoomState } from '@/types/room';
import { applyRoomAction } from '@/lib/room-utils';

interface RoomRegistry {
  rooms: Map<string, RoomState>;
  listeners: Map<string, number>;
  emitter: EventEmitter;
}

const globalForSyncCast = globalThis as unknown as {
  __synccastRegistry?: RoomRegistry;
};

function getMetadataDir(): string {
  const base = process.env.UPLOAD_DIR || path.join(process.cwd(), 'data', 'uploads');
  const dir = path.join(base, '_rooms');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function persistRoomMetadata(room: RoomState): void {
  try {
    const filePath = path.join(getMetadataDir(), `${room.roomId}.json`);
    fs.writeFileSync(filePath, JSON.stringify(room), 'utf-8');
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

function loadRoomMetadata(roomId: string): RoomState | undefined {
  try {
    const filePath = path.join(getMetadataDir(), `${roomId}.json`);
    if (!fs.existsSync(filePath)) return undefined;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as RoomState;
  } catch {
    return undefined;
  }
}

function getRegistry(): RoomRegistry {
  if (!globalForSyncCast.__synccastRegistry) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForSyncCast.__synccastRegistry = {
      rooms: new Map<string, RoomState>(),
      listeners: new Map<string, number>(),
      emitter,
    };
  }
  return globalForSyncCast.__synccastRegistry;
}

export function getRoom(roomId: string): RoomState | undefined {
  const registry = getRegistry();
  const key = roomId.toUpperCase();
  let room = registry.rooms.get(key);
  if (!room) {
    room = loadRoomMetadata(key);
    if (room) {
      room.connectedCount = Math.max(1, registry.listeners.get(key) ?? 0);
      registry.rooms.set(key, room);
    }
  }
  return room;
}

export function setRoom(room: RoomState): RoomState {
  const registry = getRegistry();
  const key = room.roomId.toUpperCase();
  const normalized: RoomState = {
    ...room,
    roomId: key,
    connectedCount: Math.max(1, registry.listeners.get(key) ?? room.connectedCount ?? 1),
  };
  registry.rooms.set(key, normalized);
  persistRoomMetadata(normalized);
  registry.emitter.emit(`room:${key}`, normalized);
  return normalized;
}

export function dispatchRoomAction(roomId: string, action: RoomAction): RoomState | undefined {
  const registry = getRegistry();
  const key = roomId.toUpperCase();
  const current = getRoom(key);
  if (!current) return undefined;

  const updated = applyRoomAction(current, action);
  updated.connectedCount = Math.max(1, registry.listeners.get(key) ?? current.connectedCount ?? 1);
  registry.rooms.set(key, updated);

  // Persist non-laser actions to disk so room survives server restart
  if (action.type !== 'SET_LASER') {
    persistRoomMetadata(updated);
  }

  registry.emitter.emit(`room:${key}`, updated);
  return updated;
}

export function subscribeRoom(
  roomId: string,
  onUpdate: (state: RoomState) => void,
): () => void {
  const registry = getRegistry();
  const key = roomId.toUpperCase();
  const eventName = `room:${key}`;

  const nextCount = (registry.listeners.get(key) ?? 0) + 1;
  registry.listeners.set(key, nextCount);
  registry.emitter.on(eventName, onUpdate);

  const existing = getRoom(key);
  if (existing) {
    const withCount: RoomState = { ...existing, connectedCount: nextCount };
    registry.rooms.set(key, withCount);
    registry.emitter.emit(eventName, withCount);
  }

  return () => {
    registry.emitter.off(eventName, onUpdate);
    const remaining = Math.max(0, (registry.listeners.get(key) ?? 1) - 1);
    registry.listeners.set(key, remaining);
    const latest = registry.rooms.get(key);
    if (latest) {
      const withCount: RoomState = { ...latest, connectedCount: Math.max(1, remaining) };
      registry.rooms.set(key, withCount);
      registry.emitter.emit(eventName, withCount);
    }
  };
}

export function listActiveRooms(): Array<{
  roomId: string;
  title: string;
  totalPages: number;
  connectedCount: number;
  updatedAt: number;
}> {
  const registry = getRegistry();
  const result: Array<{
    roomId: string;
    title: string;
    totalPages: number;
    connectedCount: number;
    updatedAt: number;
  }> = [];

  // Hydrate from disk if empty
  try {
    const dir = getMetadataDir();
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const id = file.replace(/\.json$/, '').toUpperCase();
      if (!registry.rooms.has(id)) {
        const loaded = loadRoomMetadata(id);
        if (loaded) {
          registry.rooms.set(id, loaded);
        }
      }
    }
  } catch {
    // ignore
  }

  for (const room of registry.rooms.values()) {
    result.push({
      roomId: room.roomId,
      title: room.title,
      totalPages: room.totalPages,
      connectedCount: Math.max(1, registry.listeners.get(room.roomId) ?? 0),
      updatedAt: room.updatedAt,
    });
  }

  return result.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12);
}
