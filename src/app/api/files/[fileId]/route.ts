import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getUploadDir } from '@/lib/server/file-converter';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await context.params;
  const safeId = fileId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) {
    return NextResponse.json({ error: '無效的檔案識別碼。' }, { status: 400 });
  }

  const filePath = path.join(getUploadDir(), `${safeId}.pdf`);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: '找不到簡報檔案，房間可能已過期。' }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  const url = new URL(request.url);
  const isDownload = url.searchParams.get('download') === '1';
  const rawName = url.searchParams.get('name') || `${safeId}.pdf`;
  const cleanName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

  const headers = new Headers();
  headers.set('Content-Type', 'application/pdf');
  headers.set('Content-Length', String(buffer.byteLength));
  headers.set('Cache-Control', 'public, max-age=3600');
  if (isDownload) {
    headers.set(
      'Content-Disposition',
      `attachment; filename="presentation.pdf"; filename*=UTF-8''${encodeURIComponent(cleanName)}`,
    );
  } else {
    headers.set('Content-Disposition', 'inline');
  }

  return new NextResponse(buffer, { status: 200, headers });
}
