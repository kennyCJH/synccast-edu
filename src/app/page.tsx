import React, { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { LandingClient } from '@/components/LandingClient';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      }
    >
      <LandingClient />
    </Suspense>
  );
}
