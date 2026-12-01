'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Lock,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  QrCode,
  Radio,
  RotateCcw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { SlideStage } from '@/components/SlideStage';
import { FloatingReactions } from '@/components/FloatingReactions';
import { FocusModeOverlay } from '@/components/FocusModeOverlay';
import { PollOverlay } from '@/components/PollOverlay';
import { ProjectedQuestionOverlay } from '@/components/ProjectedQuestionOverlay';
import type { ConnectionStatus, SyncMode } from '@/lib/sync/useRoomSync';
import {
  REACTION_META,
  type ReactionType,
  type RoomAction,
  type RoomRole,
  type RoomState,
} from '@/types/room';

interface AudienceViewProps {
  room: RoomState;
  role: Extract<RoomRole, 'audience' | 'smartboard'>;
  status: ConnectionStatus;
  mode: SyncMode;
  connectedCount: number;
  clientId: string;
  dispatch: (action: RoomAction) => Promise<void>;
}

export function AudienceView({
  room,
  role,
  status,
  mode,
  connectedCount,
  clientId,
  dispatch,
}: AudienceViewProps) {
  const isSmartboard = role === 'smartboard';

  // Free browse local page state
  const [localPage, setLocalPage] = useState<number>(room.currentPage);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCornerQr, setShowCornerQr] = useState(isSmartboard);
  const [origin, setOrigin] = useState('');

  // Q&A modal state
  const [qaOpen, setQaOpen] = useState(false);
  const [author, setAuthor] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [qaSubmittedToast, setQaSubmittedToast] = useState(false);

  // Dismissed closed poll tracking
  const [dismissedPollId, setDismissedPollId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      const savedName = window.sessionStorage.getItem('synccast_edu_nickname');
      if (savedName) setAuthor(savedName);
    }
  }, []);

  // Sync Lock enforcement: snap to presenter's page whenever locked or when presenter changes page while synced
  const [followingPresenter, setFollowingPresenter] = useState(true);

  useEffect(() => {
    if (!room.allowFreeBrowse || followingPresenter) {
      setLocalPage(room.currentPage);
      setFollowingPresenter(true);
    }
  }, [room.currentPage, room.allowFreeBrowse, followingPresenter]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be unsupported on some mobile Safari versions
    }
  };

  const displayedPage = room.allowFreeBrowse ? localPage : room.currentPage;
  const isDetachedFromPresenter = room.allowFreeBrowse && displayedPage !== room.currentPage;
  const pageStrokes = room.annotations?.[String(displayedPage)] ?? [];

  const browseTo = (target: number) => {
    if (!room.allowFreeBrowse) return;
    const clamped = Math.max(1, Math.min(room.totalPages, target));
    setLocalPage(clamped);
    setFollowingPresenter(clamped === room.currentPage);
  };

  const snapBackToPresenter = () => {
    setLocalPage(room.currentPage);
    setFollowingPresenter(true);
  };

  const handleSendReaction = (reactionType: ReactionType) => {
    void dispatch({ type: 'ADD_REACTION', reactionType });
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = questionText.trim();
    if (!clean) return;
    if (typeof window !== 'undefined' && author.trim()) {
      window.sessionStorage.setItem('synccast_edu_nickname', author.trim());
    }
    await dispatch({
      type: 'SUBMIT_QUESTION',
      text: clean,
      author: author.trim() || '匿名同學',
    });
    setQuestionText('');
    setQaSubmittedToast(true);
    setTimeout(() => setQaSubmittedToast(false), 2200);
  };

  const projectedQuestion =
    (room.questions ?? []).find((q) => q.id === room.projectedQuestionId) ?? null;

  const downloadHref = room.pdfUrl.startsWith('/api/files/')
    ? `${room.pdfUrl}?download=1&name=${encodeURIComponent(room.fileName || `${room.roomId}.pdf`)}`
    : room.pdfUrl;

  const audienceJoinUrl = `${origin}/?room=${encodeURIComponent(room.roomId)}&role=audience`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#070B14] text-slate-100">
      {/* Slim Distraction-Free Top Bar */}
      <header className="z-20 flex items-center justify-between gap-2 border-b border-white/5 bg-slate-950/75 px-3 py-2 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            title="離開房間"
          >
            <Home className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-white">{room.title}</span>
              <span className="shrink-0 rounded bg-blue-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-blue-300">
                {room.roomId}
              </span>
              {isSmartboard && (
                <span className="hidden rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300 sm:inline">
                  大螢幕投影模式
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Radio className={`h-3 w-3 ${status === 'connected' ? 'animate-pulse' : ''}`} />
                {status === 'connected'
                  ? mode === 'firebase'
                    ? '雲端即時同步中'
                    : '即時同步中'
                  : '重新連線中...'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" />
                {connectedCount}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {room.allowDownload && (
            <a
              href={downloadHref}
              download={room.fileName}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span>下載簡報 PDF</span>
            </a>
          )}

          {isSmartboard && (
            <button
              type="button"
              onClick={() => setShowCornerQr((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                showCornerQr
                  ? 'border-blue-500/50 bg-blue-500/15 text-blue-200'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
              title="顯示／隱藏加入 QR Code"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">加入 QR</span>
            </button>
          )}

          <span className="rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-300 ring-1 ring-white/10">
            {displayedPage} / {room.totalPages}
          </span>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-slate-300 ring-1 ring-white/10 transition hover:bg-slate-800 hover:text-white"
            title={isFullscreen ? '退出全螢幕' : '全螢幕觀看'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Full-Bleed Slide Canvas Area */}
      <main className="relative flex-1 overflow-hidden p-2 sm:p-4">
        <SlideStage
          pdfUrl={room.pdfUrl}
          pageNumber={displayedPage}
          strokes={pageStrokes}
          laser={room.laser}
          showLaser={!isDetachedFromPresenter}
          toolMode={room.allowFreeBrowse ? 'swipe' : 'view'}
          onSwipeNext={() => browseTo(displayedPage + 1)}
          onSwipePrev={() => browseTo(displayedPage - 1)}
        />

        {/* Snap-Back Floating Banner when Audience browses away */}
        {isDetachedFromPresenter && (
          <div className="fixed bottom-20 left-1/2 z-30 -translate-x-1/2">
            <button
              type="button"
              onClick={snapBackToPresenter}
              className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-2xl shadow-blue-600/40 ring-2 ring-blue-300/40 transition hover:bg-blue-500 active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              回到講者目前頁面（第 {room.currentPage} 頁）
            </button>
          </div>
        )}

        {/* Smartboard Corner Join QR Card */}
        {isSmartboard && showCornerQr && origin && (
          <div className="fixed right-5 bottom-5 z-20 hidden flex-col items-center rounded-2xl border border-white/15 bg-slate-950/90 p-3 text-center shadow-2xl backdrop-blur-md md:flex">
            <div className="rounded-xl bg-white p-2">
              <QRCodeSVG value={audienceJoinUrl} size={108} level="M" />
            </div>
            <div className="mt-2 font-mono text-sm font-bold tracking-widest text-blue-300">
              {room.roomId}
            </div>
            <div className="text-[10px] text-slate-400">手機掃碼即時同步</div>
          </div>
        )}
      </main>

      {/* Bottom Interactive Dock (Audience Mode, or Free-Browse Controls) */}
      {(!isSmartboard || room.allowFreeBrowse) && (
        <footer className="z-20 border-t border-white/5 bg-slate-950/85 px-3 py-2.5 backdrop-blur-md sm:px-5">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            {/* Left: Free-Browse Controls or Sync Lock Indicator */}
            <div className="flex items-center gap-2">
              {room.allowFreeBrowse ? (
                <>
                  <button
                    type="button"
                    disabled={displayedPage <= 1}
                    onClick={() => browseTo(displayedPage - 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一頁
                  </button>
                  <button
                    type="button"
                    disabled={displayedPage >= room.totalPages}
                    onClick={() => browseTo(displayedPage + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-35"
                  >
                    下一頁
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
                  <Lock className="h-3.5 w-3.5 text-blue-400" />
                  畫面已與講者同步鎖定
                </span>
              )}
            </div>

            {/* Right: Audience Engagement Reactions & Q&A */}
            {!isSmartboard && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {(['like', 'aha', 'question'] as ReactionType[]).map((type) => {
                  const meta = REACTION_META[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleSendReaction(type)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-90 sm:px-3.5 sm:py-2 sm:text-sm ${meta.color}`}
                    >
                      <span className="text-base leading-none">{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setQaOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 active:scale-95 sm:text-sm"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>提問牆</span>
                </button>
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Audience Q&A Drawer / Modal */}
      {qaOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl border border-slate-700/80 bg-slate-900 p-5 text-white shadow-2xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white">課堂提問牆 (Q&A)</h3>
                <p className="text-xs text-slate-400">送出問題後，講者可選擇投影至全場螢幕解答</p>
              </div>
              <button
                type="button"
                onClick={() => setQaOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitQuestion} className="space-y-3">
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={30}
                placeholder="您的暱稱或座號（選填，預設為「匿名同學」）"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <textarea
                rows={3}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                maxLength={300}
                required
                placeholder="請輸入您想向講者發問的內容..."
                className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400">
                  {qaSubmittedToast ? '✓ 已送出問題給講者！' : `${questionText.length} / 300`}
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500"
                >
                  <Send className="h-4 w-4" />
                  送出提問
                </button>
              </div>
            </form>

            {/* Recent Questions Feed */}
            {(room.questions ?? []).length > 0 && (
              <div className="mt-5 flex-1 overflow-y-auto border-t border-slate-800 pt-3">
                <div className="mb-2 text-xs font-semibold text-slate-400">
                  大家的問題（{room.questions.length}）
                </div>
                <div className="space-y-2">
                  {room.questions.slice(0, 20).map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-sm"
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-300">{q.author}</span>
                        {q.answered && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            講者已回覆
                          </span>
                        )}
                      </div>
                      <p className="text-slate-100">{q.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Real-time Classroom Overlays */}
      <FloatingReactions reactions={room.recentReactions ?? []} />
      <PollOverlay
        poll={room.poll}
        role={role}
        voterId={clientId}
        dismissedPollId={dismissedPollId}
        onDismissLocal={() => setDismissedPollId(room.poll?.id ?? null)}
        onVote={(option) => {
          if (!room.poll) return;
          void dispatch({
            type: 'VOTE_POLL',
            pollId: room.poll.id,
            option,
            voterId: clientId,
          });
        }}
      />
      <ProjectedQuestionOverlay question={projectedQuestion} />
      <FocusModeOverlay active={room.focusMode} />
    </div>
  );
}
