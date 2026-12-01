import { NextResponse } from 'next/server';
import { dispatchRoomAction, getRoom, setRoom } from '@/lib/server/room-store';
import type { RoomAction, RoomState } from '@/types/room';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await context.params;
  const room = getRoom(roomId);
  if (!room) {
    return NextResponse.json({ error: `找不到簡報房間「${roomId.toUpperCase()}」。` }, { status: 404 });
  }
  return NextResponse.json({ ok: true, room });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await context.params;
  try {
    const body = (await request.json()) as { action?: RoomAction; initRoom?: RoomState };

    if (body.initRoom) {
      const created = setRoom({ ...body.initRoom, roomId: roomId.toUpperCase() });
      return NextResponse.json({ ok: true, room: created });
    }

    if (!body.action) {
      return NextResponse.json({ error: '缺少必要操作參數 (action)。' }, { status: 400 });
    }

    const updated = dispatchRoomAction(roomId, body.action);
    if (!updated) {
      return NextResponse.json({ error: `找不到簡報房間「${roomId.toUpperCase()}」。` }, { status: 404 });
    }

    return NextResponse.json({ ok: true, room: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : '更新房間狀態失敗。';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
