'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, KeyRound, Loader2, ArrowLeft } from 'lucide-react';
import { useRoomSync } from '@/lib/sync/useRoomSync';
import { PresenterView } from '@/components/PresenterView';
import { AudienceView } from '@/components/AudienceView';
import type { RoomRole } from '@/types/room';

interface RoomWorkspaceProps {
  roomId: string;
  initialRole: RoomRole;
  initialPin?: string;
}

export function RoomWorkspace({ roomId, initialRole, initialPin = '' }: RoomWorkspaceProps) {
  const { room, status, mode, connectedCount, errorMessage, clientId, dispatch } =
    useRoomSync(roomId);

  const [role, setRole] = useState<RoomRole>(initialRole);
  const [enteredPin, setEnteredPin] = useState(initialPin);
  const [pinError, setPinError] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);

  // Check if this browser created the room or supplied a valid PIN in URL
  useEffect(() => {
    if (!room) return;
    if (!room.pin) {
      setPinUnlocked(true);
      return;
    }
    if (initialPin && initialPin === room.pin) {
      setPinUnlocked(true);
      return;
    }
    try {
      const savedPin = window.sessionStorage.getItem(`synccast_pin_${room.roomId}`);
      if (savedPin && savedPin === room.pin) {
        setPinUnlocked(true);
      }
    } catch {
      // ignore
    }
  }, [room, initialPin]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    if (enteredPin.trim() === room.pin) {
      setPinError('');
      setPinUnlocked(true);
      try {
        window.sessionStorage.setItem(`synccast_pin_${room.roomId}`, enteredPin.trim());
      } catch {
        // ignore
      }
    } else {
      setPinError('講者密碼 (PIN) 不正確，請重新確認或切換以觀眾端加入。');
    }
  };

  if (status === 'connecting' && !room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1120] p-6 text-slate-200">
        <Loader2 className="mb-4 h-10 w-10 animate-spin text-blue-500" />
        <h1 className="text-lg font-bold">正在連線至簡報房間 {roomId.toUpperCase()}...</h1>
        <p className="mt-1 text-sm text-slate-400">
          同步引擎：{mode === 'firebase' ? 'Firebase Realtime Database' : '本機即時串流模式'}
        </p>
      </div>
    );
  }

  if (status === 'not_found' || (status === 'error' && !room)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1120] p-6 text-center text-slate-200">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-white">
            找不到簡報房間「{roomId.toUpperCase()}」
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            {errorMessage ||
              '請確認 6 碼房間代碼是否輸入正確，或確認講者是否已建立房間並開啟簡報。'}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500"
          >
            <ArrowLeft className="h-4 w-4" />
            返回首頁重新輸入
          </Link>
        </div>
      </div>
    );
  }

  if (!room) return null;

  // Presenter PIN verification gate
  if (role === 'presenter' && room.pin && !pinUnlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1120] p-6 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-white">請輸入講者密碼 (PIN)</h1>
          <p className="mt-1 text-sm text-slate-400">
            房間 <span className="font-mono font-bold text-blue-400">{room.roomId}</span>{' '}
            已啟用講者端保護，請輸入 PIN 碼以取得簡報控制權。
          </p>

          <form onSubmit={handlePinSubmit} className="mt-5 space-y-4">
            <input
              type="password"
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value)}
              placeholder="輸入講者密碼 PIN"
              autoFocus
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center font-mono text-lg tracking-widest text-white focus:border-amber-400 focus:outline-none"
            />
            {pinError && <p className="text-xs font-medium text-rose-400">{pinError}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
            >
              驗證並進入講者控制台
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-4 text-xs">
            <Link href="/" className="text-slate-400 hover:text-white">
              ← 返回首頁
            </Link>
            <button
              type="button"
              onClick={() => setRole('audience')}
              className="font-semibold text-blue-400 hover:text-blue-300"
            >
              改以觀眾端觀看 →
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (role === 'presenter') {
    return (
      <PresenterView
        room={room}
        status={status}
        mode={mode}
        connectedCount={connectedCount}
        dispatch={dispatch}
      />
    );
  }

  return (
    <AudienceView
      room={room}
      role={role}
      status={status}
      mode={mode}
      connectedCount={connectedCount}
      clientId={clientId}
      dispatch={dispatch}
    />
  );
}
