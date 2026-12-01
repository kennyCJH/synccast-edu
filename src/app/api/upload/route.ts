import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import {
  convertPresentationToPdf,
  countPdfPages,
  extractPptxSpeakerNotes,
  getUploadDir,
} from '@/lib/server/file-converter';
import { setRoom } from '@/lib/server/room-store';
import { createId, createInitialRoomState, generateRoomId, normalizeRoomId } from '@/lib/room-utils';

export const runtime = 'nodejs';
export const maxDuration = 120;

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.ppt', '.pptx']);
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const customRoomIdRaw = String(formData.get('roomId') ?? '').trim();
    const pin = String(formData.get('pin') ?? '').trim().slice(0, 12);
    const customTitle = String(formData.get('title') ?? '').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: '請先選擇要上傳的簡報檔案（.ppt / .pptx / .pdf）。' }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: '上傳的檔案內容為空，請重新選擇。' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '檔案大小超過 50MB 上限，請壓縮圖片後再上傳。' }, { status: 413 });
    }

    const originalName = file.name || 'presentation.pdf';
    const ext = path.extname(originalName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `不支援的檔案格式「${ext || '未知'}」，僅支援 .ppt、.pptx 或 .pdf 檔案。` },
        { status: 400 },
      );
    }

    const roomId = normalizeRoomId(customRoomIdRaw) || generateRoomId(6);
    if (roomId.length < 3) {
      return NextResponse.json({ error: '自訂房間代碼至少需要 3 個英數字元。' }, { status: 400 });
    }

    const uploadDir = getUploadDir();
    const fileId = createId('deck');
    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    const finalPdfPath = path.join(uploadDir, `${fileId}.pdf`);
    let speakerNotes: Record<string, string> = {};

    if (ext === '.pdf') {
      fs.writeFileSync(finalPdfPath, rawBuffer);
    } else {
      if (ext === '.pptx') {
        speakerNotes = await extractPptxSpeakerNotes(rawBuffer);
      }

      const tempDir = path.join(uploadDir, `_tmp_${fileId}`);
      fs.mkdirSync(tempDir, { recursive: true });
      const tempInputPath = path.join(tempDir, `${fileId}${ext}`);
      fs.writeFileSync(tempInputPath, rawBuffer);

      try {
        const convertedPath = await convertPresentationToPdf(tempInputPath, tempDir);
        fs.copyFileSync(convertedPath, finalPdfPath);
      } finally {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch {
          // Ignore temp cleanup errors
        }
      }
    }

    const pdfBuffer = fs.readFileSync(finalPdfPath);
    const totalPages = await countPdfPages(pdfBuffer);
    const baseTitle = customTitle || path.parse(originalName).name || `簡報房間 ${roomId}`;
    const pdfFileName = `${path.parse(originalName).name || 'presentation'}.pdf`;

    const initialState = createInitialRoomState({
      roomId,
      title: baseTitle,
      pdfUrl: `/api/files/${fileId}`,
      fileId,
      fileName: pdfFileName,
      totalPages,
      pin,
      speakerNotes,
    });

    const savedRoom = setRoom(initialState);

    return NextResponse.json({
      ok: true,
      room: savedRoom,
      convertedFrom: ext !== '.pdf' ? ext : null,
      extractedNotesCount: Object.keys(speakerNotes).length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '檔案上傳或轉檔過程發生錯誤。';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
