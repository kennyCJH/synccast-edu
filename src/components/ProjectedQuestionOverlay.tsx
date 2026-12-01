'use client';

import React from 'react';
import { MessageSquareQuote, X } from 'lucide-react';
import type { QuestionItem } from '@/types/room';

interface ProjectedQuestionOverlayProps {
  question: QuestionItem | null;
  canDismiss?: boolean;
  onDismiss?: () => void;
}

export function ProjectedQuestionOverlay({
  question,
  canDismiss = false,
  onDismiss,
}: ProjectedQuestionOverlayProps) {
  if (!question) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 sm:bottom-24">
      <div className="pointer-events-auto relative w-full max-w-2xl rounded-2xl border border-indigo-400/40 bg-slate-900/95 p-5 text-white shadow-2xl ring-1 ring-indigo-500/30 backdrop-blur-xl sm:p-6">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300">
              <MessageSquareQuote className="h-3.5 w-3.5" />
              觀眾提問投影
            </span>
            <span className="text-xs text-slate-400">提問人：{question.author}</span>
          </div>
          {canDismiss && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              title="取消投影"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="text-lg leading-relaxed font-semibold text-white sm:text-2xl">
          「{question.text}」
        </p>
      </div>
    </div>
  );
}
