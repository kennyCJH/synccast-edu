'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Crosshair,
  Dices,
  Eye,
  FileUp,
  KeyRound,
  Layers,
  Loader2,
  Monitor,
  Presentation,
  Radio,
  Smartphone,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import { isFirebaseConfigured, isFirebaseStorageConfigured, uploadPdfBlobToFirebase } from '@/lib/firebase';
import { publishRoomToSyncBackend } from '@/lib/sync/useRoomSync';
import { generateRoomId, normalizeRoomId } from '@/lib/room-utils';
import type { RoomRole, RoomState } from '@/types/room';

interface ActiveRoomSummary {
  roomId: string;
  title: string;
  totalPages: number;
  connectedCount: number;
  updatedAt: number;
}

export function LandingClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Handle direct QR query params: /?room=XXXXXX&role=audience|presenter|smartboard&pin=XXXX
  const queryRoom = searchParams.get('room');
  const queryRole = searchParams.get('role');
  const queryPin = searchParams.get('pin');

  useEffect(() => {
    if (!queryRoom) return;
    const cleanId = normalizeRoomId(queryRoom);
    if (!cleanId) return;
    const role =
      queryRole === 'presenter' || queryRole === 'smartboard' ? queryRole : 'audience';
    const pinParam = queryPin ? `&pin=${encodeURIComponent(queryPin)}` : '';
    router.replace(`/room/${encodeURIComponent(cleanId)}?role=${role}${pinParam}`);
  }, [queryRoom, queryRole, queryPin, router]);

  // Create Room (Presenter) Form State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [customRoomId, setCustomRoomId] = useState('');
  const [hostPin, setHostPin] = useState('');
  const [creating, setCreating] = useState(false);
  const [creatingStep, setCreatingStep] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Join Room (Audience) Form State
  const [joinRoomId, setJoinRoomId] = useState('');
  const [joinRole, setJoinRole] = useState<RoomRole>('audience');
  const [joinPin, setJoinPin] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  // System Capabilities & Recent Local Rooms
  const [activeRooms, setActiveRooms] = useState<ActiveRoomSummary[]>([]);
  const [libreOfficeAvailable, setLibreOfficeAvailable] = useState<boolean | null>(null);
  const firebaseEnabled = isFirebaseConfigured();

  useEffect(() => {
    setCustomRoomId(generateRoomId(6));
    fetch('/api/rooms', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { rooms?: ActiveRoomSummary[]; capabilities?: { libreOfficeAvailable?: boolean } }) => {
        if (Array.isArray(data.rooms)) setActiveRooms(data.rooms);
        if (typeof data.capabilities?.libreOfficeAvailable === 'boolean') {
          setLibreOfficeAvailable(data.capabilities.libreOfficeAvailable);
        }
      })
      .catch(() => {});
  }, []);

  const finalizeAndEnterPresenterRoom = async (room: RoomState) => {
    let finalRoom = room;

    // If Firebase Storage is configured, mirror the converted PDF there so remote internet devices can load it
    if (isFirebaseStorageConfigured() && room.pdfUrl.startsWith('/api/files/')) {
      try {
        setCreatingStep('正在同步簡報檔案至 Firebase Storage...');
        const pdfRes = await fetch(room.pdfUrl);
        const blob = await pdfRes.blob();
        const remoteUrl = await uploadPdfBlobToFirebase(room.roomId, room.fileName, blob);
        if (remoteUrl) {
          finalRoom = { ...room, pdfUrl: remoteUrl };
        }
      } catch {
        // Fallback to local API URL if Firebase Storage rules block upload
      }
    }

    if (firebaseEnabled) {
      setCreatingStep('正在建立 Firebase 即時同步房間...');
      await publishRoomToSyncBackend(finalRoom);
    }

    if (finalRoom.pin) {
      try {
        window.sessionStorage.setItem(`synccast_pin_${finalRoom.roomId}`, finalRoom.pin);
      } catch {
        // ignore
      }
    }

    const pinQuery = finalRoom.pin ? `&pin=${encodeURIComponent(finalRoom.pin)}` : '';
    router.push(`/room/${encodeURIComponent(finalRoom.roomId)}?role=presenter${pinQuery}`);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!selectedFile) {
      setCreateError('請先拖曳或選擇一份 .ppt、.pptx 或 .pdf 簡報檔案。');
      return;
    }

    const roomId = normalizeRoomId(customRoomId) || generateRoomId(6);
    setCreating(true);
    const isPpt = /\.(ppt|pptx)$/i.test(selectedFile.name);
    setCreatingStep(
      isPpt
        ? '正在透過 LibreOffice 高畫質轉換為 PDF 並解析備忘錄...'
        : '正在上傳並準備簡報投影片...',
    );

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('roomId', roomId);
      if (hostPin.trim()) formData.append('pin', hostPin.trim());

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as { ok?: boolean; room?: RoomState; error?: string };
      if (!res.ok || !data.room) {
        throw new Error(data.error || '建立房間失敗，請稍後再試。');
      }

      await finalizeAndEnterPresenterRoom(data.room);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '上傳過程發生錯誤。');
      setCreating(false);
      setCreatingStep('');
    }
  };

  const handleLaunchDemo = async () => {
    setCreateError(null);
    setCreating(true);
    setCreatingStep('正在產生 6 頁互動教學範例簡報...');
    try {
      const roomId = normalizeRoomId(customRoomId) || generateRoomId(6);
      const res = await fetch('/api/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, pin: hostPin.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; room?: RoomState; error?: string };
      if (!res.ok || !data.room) {
        throw new Error(data.error || '無法載入範例簡報。');
      }
      await finalizeAndEnterPresenterRoom(data.room);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '建立範例簡報失敗。');
      setCreating(false);
      setCreatingStep('');
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const clean = normalizeRoomId(joinRoomId);
    if (clean.length < 3) {
      setJoinError('請輸入有效的簡報房間代碼（例如 6 碼英數代碼）。');
      return;
    }
    const pinParam =
      joinRole === 'presenter' && joinPin.trim()
        ? `&pin=${encodeURIComponent(joinPin.trim())}`
        : '';
    router.push(`/room/${encodeURIComponent(clean)}?role=${joinRole}${pinParam}`);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setCreateError(null);
    }
  };

  if (queryRoom) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 text-white">
        <Loader2 className="mb-3 h-8 w-8 animate-spin text-blue-500" />
        <p className="text-sm text-slate-300">正在進入簡報房間 {queryRoom.toUpperCase()}...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50/40">
      {/* Top Navbar */}
      <nav className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
              <Presentation className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                  SyncCast <span className="text-blue-600">EDU</span>
                </span>
                <span className="hidden rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200 sm:inline">
                  智慧教室即時同步
                </span>
              </div>
              <p className="text-[11px] text-slate-500">多裝置即時同步簡報與互動教學平台</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                firebaseEnabled
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-slate-100 text-slate-700 ring-slate-200'
              }`}
            >
              <Radio className="h-3.5 w-3.5 text-emerald-500" />
              {firebaseEnabled ? 'Firebase 雲端模式' : '本機即時同步模式'}
            </span>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            一份簡報，全場裝置
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              毫秒級即時同步
            </span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
            專為校長演講、教師授課與研討會打造。上傳簡報即可讓手機、平板與教室大螢幕同步翻頁，
            並結合雷射筆、即時畫筆標註、專注模式、提問牆與隨堂快問快答。
          </p>
        </div>

        {/* Two Primary Cards */}
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          {/* Card 1: Create Presentation Room (Presenter) */}
          <section className="flex flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  <UploadCloud className="h-3.5 w-3.5" />
                  講者端
                </span>
                <h2 className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  建立簡報房間 (講者端)
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  上傳 .ppt、.pptx 或 .pdf，自動轉成高畫質跨裝置投影片
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateRoom} className="flex flex-1 flex-col space-y-5">
              {/* File Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/70'
                    : selectedFile
                      ? 'border-emerald-400 bg-emerald-50/40'
                      : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      setCreateError(null);
                    }
                  }}
                />

                {selectedFile ? (
                  <>
                    <CheckCircle2 className="mb-2 h-9 w-9 text-emerald-600" />
                    <p className="max-w-full truncate text-sm font-bold text-slate-900">
                      {selectedFile.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB ・ 點擊可更換檔案
                    </p>
                  </>
                ) : (
                  <>
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                      <FileUp className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-800">
                      點擊選擇或拖曳簡報檔案至此
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      支援 .PPT / .PPTX / .PDF（上限 50MB，PPTX 將自動擷取講者備忘錄）
                    </p>
                  </>
                )}
              </div>

              {libreOfficeAvailable === false && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
                  偵測到目前本機尚未安裝 LibreOffice：可直接上傳 <strong>.PDF</strong> 檔案或使用下方範例簡報；若需轉換 <strong>.PPT / .PPTX</strong>，請安裝 LibreOffice 或使用 Docker 啟動。
                </div>
              )}

              {/* Room ID & Optional Host PIN */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    房間代碼（6 碼英數，可自訂）
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customRoomId}
                      onChange={(e) => setCustomRoomId(normalizeRoomId(e.target.value))}
                      placeholder="例如 EDU2026"
                      maxLength={12}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-slate-900 uppercase focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomRoomId(generateRoomId(6))}
                      className="flex shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-3 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                      title="隨機產生 6 碼代碼"
                    >
                      <Dices className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    講者密碼 PIN（選填）
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={hostPin}
                      onChange={(e) => setHostPin(e.target.value.slice(0, 12))}
                      placeholder="例如 1234（留空不設密碼）"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {createError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                  {createError}
                </div>
              )}

              <div className="mt-auto space-y-2.5 pt-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{creatingStep || '處理中...'}</span>
                    </>
                  ) : (
                    <>
                      <span>建立簡報房間並進入講者控制台</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={creating}
                  onClick={handleLaunchDemo}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>沒有簡報檔？一鍵載入 6 頁互動範例簡報立即體驗</span>
                </button>
              </div>
            </form>
          </section>

          {/* Card 2: Join Presentation Room (Audience / Smartboard / Remote) */}
          <section className="flex flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                <Users className="h-3.5 w-3.5" />
                觀眾端／大螢幕
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold text-slate-900">
                加入簡報房間 (觀眾端)
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                輸入 6 碼房間代碼，或使用手機相機直接掃描講台上的 QR Code
              </p>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  簡報房間代碼
                </label>
                <input
                  type="text"
                  value={joinRoomId}
                  onChange={(e) => {
                    setJoinRoomId(normalizeRoomId(e.target.value));
                    setJoinError(null);
                  }}
                  placeholder="輸入房間代碼（如 A7K9P2）"
                  maxLength={12}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50/60 px-4 py-4 text-center font-mono text-2xl font-extrabold tracking-[0.25em] text-slate-900 uppercase placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  選擇裝置角色
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setJoinRole('audience')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                      joinRole === 'audience'
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500/30'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="h-5 w-5" />
                    <span>觀眾端</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJoinRole('smartboard')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                      joinRole === 'smartboard'
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500/30'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Monitor className="h-5 w-5" />
                    <span>教室大螢幕</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJoinRole('presenter')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                      joinRole === 'presenter'
                        ? 'border-amber-500 bg-amber-50 text-amber-800 ring-1 ring-amber-500/30'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Presentation className="h-5 w-5" />
                    <span>講者遙控端</span>
                  </button>
                </div>
              </div>

              {joinRole === 'presenter' && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    講者密碼 PIN（若該房間有設定）
                  </label>
                  <input
                    type="password"
                    value={joinPin}
                    onChange={(e) => setJoinPin(e.target.value)}
                    placeholder="輸入講者 PIN 碼"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}

              {joinError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800"
              >
                <span>立即加入簡報房間</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Recently Active Local Rooms for Instant Testing */}
            {activeRooms.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">近期進行中的簡報房間</span>
                  <span className="text-slate-400">點擊快速加入</span>
                </div>
                <div className="space-y-2">
                  {activeRooms.slice(0, 4).map((r) => (
                    <div
                      key={r.roomId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-blue-700">{r.roomId}</span>
                          <span className="truncate font-semibold text-slate-800">{r.title}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          共 {r.totalPages} 頁・{r.connectedCount} 裝置在線
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/room/${encodeURIComponent(r.roomId)}?role=audience`)
                          }
                          className="rounded-lg bg-indigo-600 px-2.5 py-1.5 font-bold text-white hover:bg-indigo-500"
                        >
                          觀眾加入
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/room/${encodeURIComponent(r.roomId)}?role=smartboard`)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
                        >
                          大螢幕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Core Capabilities Strip */}
        <section className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Layers,
              title: '毫秒級跨裝置同步',
              desc: '支援 Firebase 雲端即時資料庫，無金鑰亦可零設定啟動區網與多分頁即時同步。',
              color: 'bg-blue-50 text-blue-600',
            },
            {
              icon: Crosshair,
              title: '同步雷射筆與畫筆標註',
              desc: '講者手機拖曳雷射紅點或使用紅／黃／藍畫筆標記，任何螢幕比例皆精準對位。',
              color: 'bg-rose-50 text-rose-600',
            },
            {
              icon: Eye,
              title: '專注模式與頁面鎖定',
              desc: '預設鎖定講者進度，隨時開放觀眾自由回顧，或一鍵暗化全場畫面聚焦講台。',
              color: 'bg-amber-50 text-amber-600',
            },
            {
              icon: BarChart3,
              title: '快問快答、提問牆與泡泡',
              desc: '即時發起 A/B/C/D 或是非題投票、投影觀眾問題，課後一鍵開放下載簡報 PDF。',
              color: 'bg-emerald-50 text-emerald-600',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <div className={`mb-3 inline-flex rounded-xl p-2.5 ${feat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{feat.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
