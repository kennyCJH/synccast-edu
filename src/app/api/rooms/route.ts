import { NextResponse } from 'next/server';
import { listActiveRooms } from '@/lib/server/room-store';
import { findLibreOfficeBinary } from '@/lib/server/file-converter';

export const runtime = 'nodejs';

export async function GET() {
  const [rooms, sofficePath] = await Promise.all([
    Promise.resolve(listActiveRooms()),
    findLibreOfficeBinary(),
  ]);

  return NextResponse.json({
    rooms,
    capabilities: {
      libreOfficeAvailable: Boolean(sofficePath),
    },
  });
}
