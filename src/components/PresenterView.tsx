'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileText,
  Hand,
  Home,
  Lock,
  MessageSquare,
  Monitor,
  PenTool,
  QrCode,
  Radio,
  Settings2,
  Sparkles,
  Unlock,
  Users,
} from 'lucide-react';
import { SlideStage, type StageToolMode } from '@/components/SlideStage';
import { SlideThumbnail } from '@/components/SlideThumbnail';
import { FloatingReactions } from '@/components/FloatingReactions';
import { PollBarChart } from '@/components/PollOverlay';
import { ProjectedQuestionOverlay } from '@/components/ProjectedQuestionOverlay';
import { ShareQrModal } from '@/components/ShareQrModal';
import { PresentationTimer } from '@/components/PresentationTimer';
import type { ConnectionStatus, SyncMode } from '@/lib/sync/useRoomSync';
import {
  ANNOTATION_COLOR_STYLE,
  type AnnotationColor,
  type RoomAction,
  type RoomState,
} from '@/types/room';

interface PresenterViewProps {
  room: RoomState;
  status: ConnectionStatus;
  mode: SyncMode;
  connectedCount: number;
  dispatch: (action: RoomAction) => Promise<void>;
}

type RightTab = 'notes' | 'qa' | 'poll' | 'settings';

export function PresenterView({
  room,
  status,
  mode,
  connectedCount,
  dispatch,
}: PresenterViewProps) {
  const [toolMode, setToolMode] = useState<StageToolMode>('swipe');
  const [drawColor, setDrawColor] = useState<AnnotationColor>('red');
  const [activeTab, setActiveTab] = useState<RightTab>('notes');
  const [shareOpen, setShareOpen] = useState(false);

  // Speaker note local state for smooth typing with debounced sync
  const currentNoteFromRoom = room.speakerNotes?.[String(room.currentPage)] ?? '';
  const [noteDraft, setNoteDraft] = useState(currentNoteFromRoom);
  const [noteSaved, setNoteSaved] = useState(true);
  const noteDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPageRef = useRef<number>(room.currentPage);

  // Quick Poll custom prompt
  const [pollPrompt, setPollPrompt] = useState('');

  // Thumbnail auto-scroll ref
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (lastPageRef.current !== room.currentPage) {
      lastPageRef.current = room.currentPage;
      setNoteDraft(room.speakerNotes?.[String(room.currentPage)] ?? '');
      setNoteSaved(true);
    }
  }, [room.currentPage, room.speakerNotes]);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [room.currentPage]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = Math.max(1, Math.min(room.totalPages, target));
      if (clamped === room.currentPage) return;
      void dispatch({ type: 'SET_PAGE', page: clamped });
    },
    [dispatch, room.currentPage, room.totalPages],
  );

  // Keyboard shortcuts for presenter desktop control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goToPage(room.currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(room.currentPage - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToPage, room.currentPage]);

  const handleNoteChange = (val: string) => {
    setNoteDraft(val);
    setNoteSaved(false);
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    const pageForSave = room.currentPage;
    noteDebounceRef.current = setTimeout(() => {
      void dispatch({ type: 'SET_SPEAKER_NOTE', page: pageForSave, note: val });
      setNoteSaved(true);
    }, 350);
  };

  const handlePdfLoaded = useCallback(
    (numPages: number) => {
      if (numPages > 0 && numPages !== room.totalPages) {
        void dispatch({ type: 'SET_TOTAL_PAGES', totalPages: numPages });
      }
    },
    [dispatch, room.totalPages],
  );

  const pageStrokes = room.annotations?.[String(room.currentPage)] ?? [];
  const unansweredCount = (room.questions ?? []).filter((q) => !q.answered).length;
  const projectedQuestion =
    (room.questions ?? []).find((q) => q.id === room.projectedQuestionId) ?? null;

  const pageNumbers = Array.from({ length: room.totalPages }, (_, i) => i + 1);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1120] text-slate-100">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              title="返回首頁"
            >
              <Home className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="max-w-[160px] truncate text-sm font-bold text-white sm:max-w-xs sm:text-base">
                  {room.title}
                </span>
                <span className="rounded-md bg-blue-500/20 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-blue-300 ring-1 ring-blue-400/30">
                  {room.roomId}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Radio className={`h-3 w-3 ${status === 'connected' ? 'animate-pulse' : ''}`} />
                  {status === 'connected'
                    ? mode === 'firebase'
                      ? 'Firebase 即時雲端'
                      : '本機即時同步'
                    : '重新連線中...'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3 text-slate-400" />
                  {connectedCount} 裝置在線
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PresentationTimer />

            <button
              type="button"
              onClick={() => void dispatch({ type: 'SET_FOCUS_MODE', focusMode: !room.focusMode })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                room.focusMode
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25'
                  : 'border border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {room.focusMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span>{room.focusMode ? '關閉專注模式' : '專注模式'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
            >
              <QrCode className="h-4 w-4" />
              <span>分享 / QR</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-3 sm:p-5 lg:grid-cols-12">
        {/* Left / Center: Interactive Slide Stage + Controls + Thumbnails */}
        <section className="flex flex-col gap-3 lg:col-span-8">
          {/* Interactive Tool Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setToolMode('swipe')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  toolMode === 'swipe'
                    ? 'bg-blue-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                滑動翻頁
              </button>

              <button
                type="button"
                onClick={() => setToolMode('laser')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  toolMode === 'laser'
                    ? 'bg-red-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                雷射筆
              </button>

              <button
                type="button"
                onClick={() => setToolMode('draw')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  toolMode === 'draw'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                畫筆標註
              </button>

              {toolMode === 'draw' && (
                <div className="ml-1 flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2 py-1">
                  {(['red', 'yellow', 'blue'] as AnnotationColor[]).map((c) => {
                    const meta = ANNOTATION_COLOR_STYLE[c];
                    const selected = drawColor === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDrawColor(c)}
                        title={meta.label}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          selected
                            ? 'scale-110 border-white ring-2 ring-white/40'
                            : 'border-slate-700 opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: meta.hex }}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {pageStrokes.length > 0 && (
                <button
                  type="button"
                  onClick={() => void dispatch({ type: 'CLEAR_ANNOTATIONS', page: room.currentPage })}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  清除筆跡
                </button>
              )}
              <span className="rounded-lg bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold text-slate-300">
                第 {room.currentPage} / {room.totalPages} 頁
              </span>
            </div>
          </div>

          {/* Slide Canvas Preview */}
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/90 p-2 sm:p-3">
            <SlideStage
              pdfUrl={room.pdfUrl}
              pageNumber={room.currentPage}
              strokes={pageStrokes}
              laser={room.laser}
              toolMode={toolMode}
              drawColor={drawColor}
              onLaserChange={(laser) => void dispatch({ type: 'SET_LASER', laser })}
              onStrokeComplete={(stroke) => void dispatch({ type: 'ADD_STROKE', stroke })}
              onSwipeNext={() => goToPage(room.currentPage + 1)}
              onSwipePrev={() => goToPage(room.currentPage - 1)}
              onPdfLoaded={handlePdfLoaded}
            />
            {room.focusMode && (
              <div className="pointer-events-none absolute right-4 bottom-4 z-20 rounded-full border border-amber-400/50 bg-amber-500/90 px-3 py-1 text-xs font-bold text-slate-950 shadow-lg">
                專注模式已開啟・觀眾端顯示「請將目光移向講台」
              </div>
            )}
          </div>

          {/* Ergonomic Large Prev / Next Navigation Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={room.currentPage <= 1}
              onClick={() => goToPage(room.currentPage - 1)}
              className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-800/90 px-5 text-base font-bold text-white shadow-lg transition hover:bg-slate-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[68px] sm:text-lg"
            >
              <ChevronLeft className="h-6 w-6" />
              <span>上一頁</span>
            </button>
            <button
              type="button"
              disabled={room.currentPage >= room.totalPages}
              onClick={() => goToPage(room.currentPage + 1)}
              className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-base font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[68px] sm:text-lg"
            >
              <span>下一頁</span>
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Quick Jump Thumbnail Strip */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between px-1 text-xs text-slate-400">
              <span>投影片快速跳頁縮圖列</span>
              <span>支援鍵盤 ← / → 或於畫面左右滑動</span>
            </div>
            <div className="thin-scrollbar flex gap-2.5 overflow-x-auto pb-1.5">
              {pageNumbers.map((num) => {
                const isCurrent = num === room.currentPage;
                const hasInk = (room.annotations?.[String(num)]?.length ?? 0) > 0;
                return (
                  <button
                    key={num}
                    ref={isCurrent ? activeThumbRef : null}
                    type="button"
                    onClick={() => goToPage(num)}
                    className={`group relative shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      isCurrent
                        ? 'border-blue-500 ring-2 ring-blue-500/40'
                        : 'border-slate-700/80 opacity-75 hover:border-slate-500 hover:opacity-100'
                    }`}
                  >
                    <SlideThumbnail
                      pdfUrl={room.pdfUrl}
                      pageNumber={num}
                      width={128}
                      className="h-[72px] w-[128px]"
                    />
                    <span
                      className={`absolute bottom-1 left-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        isCurrent
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-950/80 text-slate-200'
                      }`}
                    >
                      {num}
                    </span>
                    {hasInk && (
                      <span
                        title="此頁有畫筆標註"
                        className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-slate-950"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Panel: Speaker Notes + Next Slide + Q&A + Quick Poll + Classroom Controls */}
        <aside className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/80 lg:col-span-4">
          {/* Tabs */}
          <div className="grid grid-cols-4 border-b border-slate-800 p-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2.5 transition ${
                activeTab === 'notes'
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>備忘錄</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('qa')}
              className={`relative flex items-center justify-center gap-1 rounded-lg py-2.5 transition ${
                activeTab === 'qa'
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>提問牆</span>
              {unansweredCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unansweredCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('poll')}
              className={`relative flex items-center justify-center gap-1 rounded-lg py-2.5 transition ${
                activeTab === 'poll'
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>快問快答</span>
              {room.poll?.active && (
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2.5 transition ${
                activeTab === 'settings'
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>教室控制</span>
            </button>
          </div>

          {/* Tab Content */}
          <div className="thin-scrollbar flex-1 overflow-y-auto p-4">
            {/* TAB 1: Speaker Notes & Next Slide Preview */}
            {activeTab === 'notes' && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">下一頁預覽</span>
                    <span className="font-mono text-slate-500">
                      {room.currentPage < room.totalPages
                        ? `第 ${room.currentPage + 1} 頁`
                        : '已是最後一頁'}
                    </span>
                  </div>
                  {room.currentPage < room.totalPages ? (
                    <button
                      type="button"
                      onClick={() => goToPage(room.currentPage + 1)}
                      className="block w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 transition hover:border-blue-500/70"
                      title="點擊立即切換至下一頁"
                    >
                      <SlideThumbnail
                        pdfUrl={room.pdfUrl}
                        pageNumber={room.currentPage + 1}
                        width={360}
                        className="aspect-[16/9] w-full"
                      />
                    </button>
                  ) : (
                    <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/50 text-xs text-slate-500">
                      本頁為簡報最後一頁
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      第 {room.currentPage} 頁講者備忘錄（僅講者可見）
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {noteSaved ? '✓ 已自動儲存' : '儲存中...'}
                    </span>
                  </div>
                  <textarea
                    rows={8}
                    value={noteDraft}
                    onChange={(e) => handleNoteChange(e.target.value)}
                    placeholder="在此輸入本頁講稿提示、數據重點或轉場台詞（不會顯示在觀眾或大螢幕畫面上）..."
                    className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950/90 p-3.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: Q&A Question Wall */}
            {activeTab === 'qa' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    觀眾提問清單（共 {room.questions?.length ?? 0} 則）
                  </h3>
                  {room.projectedQuestionId && (
                    <button
                      type="button"
                      onClick={() => void dispatch({ type: 'PROJECT_QUESTION', questionId: null })}
                      className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                    >
                      取消目前投影
                    </button>
                  )}
                </div>

                {(room.questions ?? []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center text-xs text-slate-400">
                    目前尚無觀眾提問。觀眾於手機端送出問題後，將即時顯示於此。
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {room.questions.map((q) => {
                      const isProjected = room.projectedQuestionId === q.id;
                      return (
                        <div
                          key={q.id}
                          className={`rounded-xl border p-3.5 transition ${
                            isProjected
                              ? 'border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/30'
                              : q.answered
                                ? 'border-slate-800 bg-slate-950/40 opacity-65'
                                : 'border-slate-700/80 bg-slate-950/80'
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-300">{q.author}</span>
                            <span>
                              {new Date(q.createdAt).toLocaleTimeString('zh-TW', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-white">{q.text}</p>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void dispatch({
                                  type: 'PROJECT_QUESTION',
                                  questionId: isProjected ? null : q.id,
                                })
                              }
                              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                isProjected
                                  ? 'bg-indigo-500 text-white'
                                  : 'bg-blue-600/90 text-white hover:bg-blue-500'
                              }`}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              {isProjected ? '正在投影（點擊取消）' : '投影此問題'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void dispatch({ type: 'TOGGLE_QUESTION_ANSWERED', questionId: q.id })
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                                q.answered
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {q.answered ? '已回覆' : '標記已答'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Instant Quick Poll */}
            {activeTab === 'poll' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    題目提示（選填，留空將使用預設提示）
                  </label>
                  <input
                    type="text"
                    value={pollPrompt}
                    onChange={(e) => setPollPrompt(e.target.value)}
                    placeholder="例如：這題的正確選項是哪一個？"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void dispatch({
                        type: 'START_POLL',
                        pollType: 'abcd',
                        prompt: pollPrompt,
                      })
                    }
                    className="rounded-xl bg-emerald-600 px-3 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500"
                  >
                    發起 A / B / C / D 單選
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void dispatch({
                        type: 'START_POLL',
                        pollType: 'yesno',
                        prompt: pollPrompt,
                      })
                    }
                    className="rounded-xl bg-indigo-600 px-3 py-3 text-xs font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
                  >
                    發起 是 / 否 快答
                  </button>
                </div>

                {room.poll ? (
                  <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            room.poll.active
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {room.poll.active ? '投票進行中' : '已結束投票'}
                        </span>
                        <h4 className="mt-1 text-sm font-bold text-white">{room.poll.prompt}</h4>
                      </div>
                    </div>

                    <PollBarChart poll={room.poll} compact />

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      {room.poll.active && (
                        <button
                          type="button"
                          onClick={() => void dispatch({ type: 'CLOSE_POLL' })}
                          className="rounded-lg border border-amber-500/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                        >
                          截止投票
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void dispatch({ type: 'CLEAR_POLL' })}
                        className={`rounded-lg border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 ${
                          room.poll.active ? '' : 'col-span-2'
                        }`}
                      >
                        關閉大螢幕投票看板
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
                    點擊上方按鈕即可於全場觀眾手機彈出即時作答視窗，並於大螢幕顯示動畫長條圖。
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: Classroom Controls */}
            {activeTab === 'settings' && (
              <div className="space-y-3">
                {/* Free Browse Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    void dispatch({
                      type: 'SET_FREE_BROWSE',
                      allowFreeBrowse: !room.allowFreeBrowse,
                    })
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3.5 text-left transition hover:border-slate-600"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        room.allowFreeBrowse
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {room.allowFreeBrowse ? (
                        <Unlock className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">允許觀眾自由回顧頁面</div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {room.allowFreeBrowse
                          ? '已開放：觀眾可自行往前翻看，並隨時一鍵回到講者目前頁面'
                          : '預設鎖定：全場觀眾螢幕強制同步於講者目前頁面'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      room.allowFreeBrowse
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {room.allowFreeBrowse ? '已開啟' : '鎖定中'}
                  </span>
                </button>

                {/* Focus Mode Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    void dispatch({ type: 'SET_FOCUS_MODE', focusMode: !room.focusMode })
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3.5 text-left transition hover:border-slate-600"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        room.focusMode
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">專注模式</div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        一鍵將全場觀眾畫面暗化並顯示「請將目光移向講台」
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      room.focusMode
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {room.focusMode ? '進行中' : '已關閉'}
                  </span>
                </button>

                {/* PDF Download Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    void dispatch({
                      type: 'SET_ALLOW_DOWNLOAD',
                      allowDownload: !room.allowDownload,
                    })
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3.5 text-left transition hover:border-slate-600"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        room.allowDownload
                          ? 'bg-blue-500/20 text-blue-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Download className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">開放下載簡報 PDF</div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        演講尾聲開啟後，觀眾裝置會出現一鍵儲存簡報檔案按鈕
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      room.allowDownload
                        ? 'bg-blue-500 text-white'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {room.allowDownload && <Check className="h-3 w-3" />}
                    {room.allowDownload ? '已開放' : '未開放'}
                  </span>
                </button>

                {/* Launch Smartboard View Shortcut */}
                <a
                  href={`/?room=${encodeURIComponent(room.roomId)}&role=smartboard`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/10 py-3 text-xs font-bold text-blue-300 transition hover:bg-blue-500/20"
                >
                  <Monitor className="h-4 w-4" />
                  開啟教室大螢幕投影視窗（Smartboard）
                </a>
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Overlays */}
      <FloatingReactions reactions={room.recentReactions ?? []} />
      <ProjectedQuestionOverlay
        question={projectedQuestion}
        canDismiss
        onDismiss={() => void dispatch({ type: 'PROJECT_QUESTION', questionId: null })}
      />
      <ShareQrModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        roomId={room.roomId}
        pin={room.pin}
      />
    </div>
  );
}
