'use client';

import React from 'react';
import { Eye } from 'lucide-react';

interface FocusModeOverlayProps {
  active: boolean;
}

export function FocusModeOverlay({ active }: FocusModeOverlayProps) {
  if (!active) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/92 p-6 text-center backdrop-blur-md transition-opacity duration-300">
      <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
        <div className="animate-breathe absolute inset-0 rounded-full bg-amber-400/20 blur-md" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-lg">
          <Eye className="h-9 w-9" />
        </div>
      </div>

      <span className="mb-3 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-1 text-xs font-semibold tracking-widest text-amber-300 uppercase">
        專注模式
      </span>
      <h2 className="text-3xl font-bold tracking-wide text-white sm:text-5xl">
        請將目光移向講台
      </h2>
      <p className="mt-4 max-w-md text-sm text-slate-400 sm:text-base">
        講者已暫時鎖定螢幕畫面，待講解結束後將自動恢復投影片同步。
      </p>
    </div>
  );
}
