'use client';

import React from 'react';
import { BarChart3, CheckCircle2, X } from 'lucide-react';
import type { PollState, RoomRole } from '@/types/room';

interface PollBarChartProps {
  poll: PollState;
  compact?: boolean;
}

const BAR_COLORS = [
  'from-blue-500 to-indigo-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
];

export function PollBarChart({ poll, compact = false }: PollBarChartProps) {
  const totalVotes = poll.options.reduce((sum, opt) => sum + (poll.votes?.[opt] ?? 0), 0);

  return (
    <div className="space-y-3">
      {poll.options.map((opt, idx) => {
        const count = poll.votes?.[opt] ?? 0;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const gradient = BAR_COLORS[idx % BAR_COLORS.length];

        return (
          <div key={opt} className="space-y-1">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-white">{opt}</span>
              <span className="font-mono text-slate-300">
                {count} 票 <span className="text-slate-400">({pct}%)</span>
              </span>
            </div>
            <div
              className={`w-full overflow-hidden rounded-full bg-slate-800/90 ${
                compact ? 'h-3' : 'h-4 sm:h-5'
              }`}
            >
              <div
                style={{ width: `${pct}%` }}
                className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-500 ease-out`}
              />
            </div>
          </div>
        );
      })}
      <div className="pt-1 text-right text-xs text-slate-400">
        目前總票數：{totalVotes} 票
      </div>
    </div>
  );
}

interface PollOverlayProps {
  poll: PollState | null;
  role: RoomRole;
  voterId: string;
  onVote?: (option: string) => void;
  onDismissLocal?: () => void;
  dismissedPollId?: string | null;
}

export function PollOverlay({
  poll,
  role,
  voterId,
  onVote,
  onDismissLocal,
  dismissedPollId,
}: PollOverlayProps) {
  if (!poll) return null;
  if (dismissedPollId === poll.id && !poll.active) return null;

  const myVote = poll.voters?.[voterId] ?? null;
  const isAudience = role === 'audience';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4 sm:top-20">
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-emerald-400/35 bg-slate-900/95 p-5 text-white shadow-2xl ring-1 ring-emerald-500/20 backdrop-blur-xl sm:p-6">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  poll.active
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {poll.active ? '隨堂快問快答進行中' : '快問快答結果統計'}
              </span>
            </div>
            <h3 className="text-base font-bold text-white sm:text-lg">{poll.prompt}</h3>
          </div>
          {!poll.active && onDismissLocal && (
            <button
              type="button"
              onClick={onDismissLocal}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              title="隱藏結果"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Audience interactive voting buttons */}
        {isAudience && poll.active && onVote && (
          <div className="mb-4">
            <div
              className={`grid gap-2.5 ${
                poll.options.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {poll.options.map((opt) => {
                const selected = myVote === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onVote(opt)}
                    className={`flex min-h-[54px] items-center justify-center gap-2 rounded-xl border text-lg font-bold transition active:scale-95 ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-lg shadow-emerald-500/15'
                        : 'border-slate-700 bg-slate-800/80 text-white hover:border-blue-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {selected && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">
              {myVote ? `您已選擇「${myVote}」，截止前仍可點擊修改答案` : '請點擊上方選項作答'}
            </p>
          </div>
        )}

        {/* Live animated bar chart */}
        <PollBarChart poll={poll} />
      </div>
    </div>
  );
}
