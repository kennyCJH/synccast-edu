'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onDisconnect,
  onValue,
  ref,
  runTransaction,
  set,
  update,
} from 'firebase/database';
import { getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';
import { applyRoomAction, getOrCreateClientId } from '@/lib/room-utils';
import type { RoomAction, RoomState } from '@/types/room';

export type SyncMode = 'firebase' | 'local';
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'not_found' | 'error';

export async function publishRoomToSyncBackend(room: RoomState): Promise<void> {
  if (isFirebaseConfigured()) {
    const db = getFirebaseDb();
    if (db) {
      await set(ref(db, `rooms/${room.roomId.toUpperCase()}`), room);
    }
  }
}

function normalizeFirebaseRoom(raw: Partial<RoomState> | null): RoomState | null {
  if (!raw || !raw.roomId || !raw.pdfUrl) return null;
  return {
    roomId: raw.roomId,
    title: raw.title || `簡報房間 ${raw.roomId}`,
    pdfUrl: raw.pdfUrl,
    fileId: raw.fileId || '',
    fileName: raw.fileName || 'presentation.pdf',
    totalPages: raw.totalPages || 1,
    currentPage: raw.currentPage || 1,
    pin: raw.pin || '',
    allowFreeBrowse: Boolean(raw.allowFreeBrowse),
    focusMode: Boolean(raw.focusMode),
    allowDownload: Boolean(raw.allowDownload),
    laser: raw.laser ?? {
      active: false,
      x: 0.5,
      y: 0.5,
      page: raw.currentPage || 1,
      updatedAt: Date.now(),
    },
    annotations: raw.annotations ?? {},
    speakerNotes: raw.speakerNotes ?? {},
    questions: Array.isArray(raw.questions)
      ? raw.questions
      : raw.questions
        ? Object.values(raw.questions)
        : [],
    projectedQuestionId: raw.projectedQuestionId ?? null,
    poll: raw.poll
      ? {
          ...raw.poll,
          options: Array.isArray(raw.poll.options) ? raw.poll.options : Object.values(raw.poll.options ?? {}),
          votes: raw.poll.votes ?? {},
          voters: raw.poll.voters ?? {},
        }
      : null,
    recentReactions: Array.isArray(raw.recentReactions)
      ? raw.recentReactions
      : raw.recentReactions
        ? Object.values(raw.recentReactions)
        : [],
    connectedCount: raw.connectedCount || 1,
    createdAt: raw.createdAt || Date.now(),
    updatedAt: raw.updatedAt || Date.now(),
  };
}

export function useRoomSync(roomIdRaw: string) {
  const roomId = roomIdRaw.toUpperCase();
  const mode: SyncMode = isFirebaseConfigured() ? 'firebase' : 'local';

  const [room, setRoom] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [connectedCount, setConnectedCount] = useState<number>(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clientIdRef = useRef<string>('');
  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastLaserSendRef = useRef<number>(0);

  useEffect(() => {
    clientIdRef.current = getOrCreateClientId();
  }, []);

  // Subscription Effect
  useEffect(() => {
    if (!roomId) return;
    let active = true;
    setStatus('connecting');
    setErrorMessage(null);

    if (mode === 'firebase') {
      const db = getFirebaseDb();
      if (!db) {
        setStatus('error');
        setErrorMessage('Firebase 初始化失敗，請檢查 .env.local 設定。');
        return;
      }

      const roomRef = ref(db, `rooms/${roomId}`);
      const unsubRoom = onValue(
        roomRef,
        (snapshot) => {
          if (!active) return;
          const val = snapshot.val() as Partial<RoomState> | null;
          const normalized = normalizeFirebaseRoom(val);
          if (!normalized) {
            setRoom(null);
            setStatus('not_found');
            return;
          }
          setRoom(normalized);
          setStatus('connected');
        },
        (err) => {
          if (!active) return;
          setStatus('error');
          setErrorMessage(err.message || '無法連線至 Firebase 即時資料庫。');
        },
      );

      // Presence tracking
      const cid = clientIdRef.current || getOrCreateClientId();
      const myPresenceRef = ref(db, `presence/${roomId}/${cid}`);
      const allPresenceRef = ref(db, `presence/${roomId}`);
      set(myPresenceRef, { joinedAt: Date.now() }).catch(() => {});
      onDisconnect(myPresenceRef).remove().catch(() => {});

      const unsubPresence = onValue(allPresenceRef, (snap) => {
        if (!active) return;
        const val = snap.val() as Record<string, unknown> | null;
        setConnectedCount(Math.max(1, val ? Object.keys(val).length : 1));
      });

      return () => {
        active = false;
        unsubRoom();
        unsubPresence();
        set(myPresenceRef, null).catch(() => {});
      };
    }

    // Local mode: BroadcastChannel (instant same-browser multi-tab) + Server-Sent Events (LAN multi-device)
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel(`synccast-room-${roomId}`);
      channelRef.current = bc;
      bc.onmessage = (event: MessageEvent) => {
        if (!active) return;
        const payload = event.data as { senderId?: string; action?: RoomAction; state?: RoomState };
        if (payload.senderId === clientIdRef.current) return;
        if (payload.state) {
          setRoom(payload.state);
          setConnectedCount(payload.state.connectedCount || 1);
          setStatus('connected');
        } else if (payload.action) {
          setRoom((prev) => (prev ? applyRoomAction(prev, payload.action!) : prev));
        }
      };
    }

    // Fetch initial snapshot immediately so UI paints fast even before SSE flushes
    fetch(`/api/rooms/${encodeURIComponent(roomId)}/state`, { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 404) {
          setStatus('not_found');
          return;
        }
        const data = (await res.json()) as { room?: RoomState };
        if (data.room) {
          setRoom(data.room);
          setConnectedCount(data.room.connectedCount || 1);
          setStatus('connected');
        }
      })
      .catch(() => {
        // SSE will handle reconnect
      });

    const eventSource = new EventSource(`/api/rooms/${encodeURIComponent(roomId)}/stream`);

    eventSource.addEventListener('state', (evt) => {
      if (!active) return;
      try {
        const nextState = JSON.parse((evt as MessageEvent).data) as RoomState;
        setRoom(nextState);
        setConnectedCount(nextState.connectedCount || 1);
        setStatus('connected');
      } catch {
        // ignore parse errors
      }
    });

    eventSource.addEventListener('not_found', () => {
      if (!active) return;
      setRoom(null);
      setStatus('not_found');
    });

    eventSource.onerror = () => {
      if (!active) return;
      setStatus((prev) => (prev === 'not_found' ? 'not_found' : 'reconnecting'));
    };

    return () => {
      active = false;
      eventSource.close();
      if (bc) {
        bc.close();
        channelRef.current = null;
      }
    };
  }, [roomId, mode]);

  const dispatch = useCallback(
    async (action: RoomAction) => {
      if (!roomId) return;

      // Throttle laser pointer network writes (~30fps) while keeping local UI instant
      const isLaserMove = action.type === 'SET_LASER' && action.laser.active;
      const now = Date.now();
      const shouldSkipNetwork = isLaserMove && now - lastLaserSendRef.current < 32;
      if (isLaserMove && !shouldSkipNetwork) {
        lastLaserSendRef.current = now;
      }

      // Optimistic local state update
      setRoom((prev) => (prev ? applyRoomAction(prev, action) : prev));

      if (shouldSkipNetwork) return;

      if (mode === 'firebase') {
        const db = getFirebaseDb();
        if (!db) return;
        const roomRef = ref(db, `rooms/${roomId}`);

        // Fast path for high-frequency laser updates without full transaction overhead
        if (action.type === 'SET_LASER') {
          await update(roomRef, {
            laser: {
              ...action.laser,
              x: Math.max(0, Math.min(1, action.laser.x)),
              y: Math.max(0, Math.min(1, action.laser.y)),
              updatedAt: now,
            },
            updatedAt: now,
          });
          return;
        }

        await runTransaction(roomRef, (current: RoomState | null) => {
          const normalized = normalizeFirebaseRoom(current);
          if (!normalized) return current;
          return applyRoomAction(normalized, action);
        });
        return;
      }

      // Local mode: broadcast immediately to same-browser tabs + POST to server for LAN SSE push
      if (channelRef.current) {
        try {
          channelRef.current.postMessage({
            senderId: clientIdRef.current,
            action,
          });
        } catch {
          // ignore closed channel
        }
      }

      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        if (res.ok) {
          const data = (await res.json()) as { room?: RoomState };
          if (data.room && action.type !== 'SET_LASER') {
            setRoom(data.room);
          }
        }
      } catch {
        // Best-effort; optimistic state already applied
      }
    },
    [roomId, mode],
  );

  return {
    room,
    status,
    mode,
    connectedCount,
    errorMessage,
    clientId: clientIdRef.current,
    dispatch,
  };
}
