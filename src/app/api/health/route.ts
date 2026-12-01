import { NextResponse } from 'next/server';
import { findLibreOfficeBinary } from '@/lib/server/file-converter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const soffice = await findLibreOfficeBinary();
  const firebaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  );

  return NextResponse.json({
    ok: true,
    app: 'synccast-edu',
    syncMode: firebaseConfigured ? 'firebase' : 'local-sse',
    libreOfficeAvailable: Boolean(soffice),
    timestamp: new Date().toISOString(),
  });
}
