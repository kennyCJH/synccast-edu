import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createDemoPdfBuffer, getUploadDir } from '@/lib/server/file-converter';
import { setRoom } from '@/lib/server/room-store';
import { createId, createInitialRoomState, generateRoomId, normalizeRoomId } from '@/lib/room-utils';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    let customRoomId = '';
    let pin = '';
    try {
      const body = (await request.json()) as { roomId?: string; pin?: string };
      customRoomId = String(body.roomId ?? '').trim();
      pin = String(body.pin ?? '').trim().slice(0, 12);
    } catch {
      // Optional JSON body
    }

    const roomId = normalizeRoomId(customRoomId) || generateRoomId(6);
    const uploadDir = getUploadDir();
    const fileId = createId('demo');
    const { buffer, totalPages, speakerNotes } = await createDemoPdfBuffer();

    const pdfPath = path.join(uploadDir, `${fileId}.pdf`);
    fs.writeFileSync(pdfPath, buffer);

    const room = setRoom(
      createInitialRoomState({
        roomId,
        title: 'SyncCast EDU 互動教學範例簡報',
        pdfUrl: `/api/files/${fileId}`,
        fileId,
        fileName: 'SyncCast-EDU-範例簡報.pdf',
        totalPages,
        pin,
        speakerNotes,
      }),
    );

    return NextResponse.json({ ok: true, room });
  } catch (error) {
    const message = error instanceof Error ? error.message : '建立範例簡報失敗。';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
