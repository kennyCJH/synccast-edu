'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Pause, Play, RotateCcw } from 'lucide-react';

function formatSeconds(totalSeconds: number): string {
  const negative = totalSeconds < 0;
  const abs = Math.abs(totalSeconds);
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${negative ? '-' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PresentationTimer() {
  const [mode, setMode] = useState<'elapsed' | 'countdown'>('elapsed');
  const [countdownMinutes, setCountdownMinutes] = useState<number>(15);
  const [running, setRunning] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [showPicker, setShowPicker] = useState<boolean>(false);

  const alertedTwoMinRef = useRef(false);
  const alertedZeroRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const remainingSec = countdownMinutes * 60 - elapsedSec;

  // Vibration alerts for countdown milestones
  useEffect(() => {
    if (mode !== 'countdown' || !running) return;
    if (remainingSec === 120 && !alertedTwoMinRef.current) {
      alertedTwoMinRef.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(150);
      }
    }
    if (remainingSec === 0 && !alertedZeroRef.current) {
      alertedZeroRef.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([220, 100, 220]);
      }
    }
  }, [mode, running, remainingSec]);

  const handleReset = () => {
    setRunning(false);
    setElapsedSec(0);
    alertedTwoMinRef.current = false;
    alertedZeroRef.current = false;
  };

  const isWarning = mode === 'countdown' && remainingSec <= 120 && remainingSec > 0;
  const isOvertime = mode === 'countdown' && remainingSec <= 0;

  return (
    <div className="relative">
      <div
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
          isOvertime
            ? 'animate-pulse border-rose-500/70 bg-rose-500/20 text-rose-200'
            : isWarning
              ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
              : 'border-slate-700/80 bg-slate-800/80 text-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowPicker((v) => !v)}
          className="flex items-center gap-1.5 font-mono text-sm font-bold tracking-wider"
          title="切換正數 / 倒數計時器設定"
        >
          <Clock className="h-3.5 w-3.5 opacity-80" />
          <span>{mode === 'elapsed' ? formatSeconds(elapsedSec) : formatSeconds(remainingSec)}</span>
        </button>

        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="rounded p-1 hover:bg-white/10"
          title={running ? '暫停計時' : '開始計時'}
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="rounded p-1 hover:bg-white/10"
          title="重設計時"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {showPicker && (
        <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-200 shadow-2xl">
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setMode('elapsed')}
              className={`rounded-md py-1.5 font-medium transition ${
                mode === 'elapsed' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              正數計時
            </button>
            <button
              type="button"
              onClick={() => setMode('countdown')}
              className={`rounded-md py-1.5 font-medium transition ${
                mode === 'countdown' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              倒數計時
            </button>
          </div>

          {mode === 'countdown' && (
            <div className="space-y-2">
              <div className="text-[11px] text-slate-400">設定倒數分鐘數（剩 2 分鐘與歸零時提醒）</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 10, 15, 30].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => {
                      setCountdownMinutes(min);
                      handleReset();
                    }}
                    className={`rounded-md py-1.5 font-semibold transition ${
                      countdownMinutes === min
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {min}分
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <label className="text-[11px] text-slate-400">自訂：</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={countdownMinutes}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                    setCountdownMinutes(val);
                  }}
                  className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-center font-mono text-white"
                />
                <span className="text-slate-400">分鐘</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowPicker(false)}
            className="mt-3 w-full rounded-lg bg-slate-800 py-1.5 font-medium text-slate-300 hover:bg-slate-700"
          >
            完成
          </button>
        </div>
      )}
    </div>
  );
}
