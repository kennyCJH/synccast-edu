'use client';

import React, { useEffect, useRef, useState } from 'react';
import { REACTION_META, type ReactionEvent } from '@/types/room';

interface Bubble {
  id: string;
  emoji: string;
  label: string;
  rightPct: number;
  driftX: number;
}

interface FloatingReactionsProps {
  reactions: ReactionEvent[];
}

export function FloatingReactions({ reactions }: FloatingReactionsProps) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef<number>(Date.now() - 1500);

  useEffect(() => {
    const fresh: Bubble[] = [];
    for (const evt of reactions) {
      if (seenRef.current.has(evt.id)) continue;
      seenRef.current.add(evt.id);
      // Skip stale events from before this viewer opened the room
      if (evt.createdAt < mountedAtRef.current) continue;
      const meta = REACTION_META[evt.type];
      if (!meta) continue;
      fresh.push({
        id: evt.id,
        emoji: meta.emoji,
        label: meta.label,
        rightPct: 6 + Math.random() * 14,
        driftX: (Math.random() - 0.5) * 32,
      });
    }

    if (fresh.length === 0) return;

    setBubbles((prev) => [...prev.slice(-20), ...fresh]);

    const timers = fresh.map((b) =>
      setTimeout(() => {
        setBubbles((prev) => prev.filter((item) => item.id !== b.id));
      }, 2700),
    );

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [reactions]);

  if (bubbles.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {bubbles.map((b) => (
        <div
          key={b.id}
          style={
            {
              right: `${b.rightPct}%`,
              bottom: '84px',
              '--drift-x': `${b.driftX}px`,
            } as React.CSSProperties
          }
          className="animate-float-up absolute flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/80 px-3.5 py-1.5 text-sm font-medium text-white shadow-xl backdrop-blur-md"
        >
          <span className="text-xl leading-none">{b.emoji}</span>
          <span>{b.label}</span>
        </div>
      ))}
    </div>
  );
}
