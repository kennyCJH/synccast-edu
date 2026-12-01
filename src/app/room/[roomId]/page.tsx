import React from 'react';
import { RoomWorkspace } from '@/components/RoomWorkspace';
import type { RoomRole } from '@/types/room';

interface PageProps {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ role?: string; pin?: string }>;
}

function parseRole(raw?: string): RoomRole {
  if (raw === 'presenter') return 'presenter';
  if (raw === 'smartboard') return 'smartboard';
  return 'audience';
}

export default async function RoomPage({ params, searchParams }: PageProps) {
  const { roomId } = await params;
  const query = await searchParams;
  const role = parseRole(query.role);
  const pin = typeof query.pin === 'string' ? query.pin : '';

  return (
    <RoomWorkspace
      roomId={roomId.toUpperCase()}
      initialRole={role}
      initialPin={pin}
    />
  );
}
