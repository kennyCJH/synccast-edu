'use client';

import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  ExternalLink,
  Monitor,
  Smartphone,
  Users,
  X,
  ShieldAlert,
} from 'lucide-react';

interface ShareQrModalProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  pin?: string;
}

export function ShareQrModal({ open, onClose, roomId, pin }: ShareQrModalProps) {
  const [origin, setOrigin] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  if (!open) return null;

  const audienceUrl = `${origin}/?room=${encodeURIComponent(roomId)}&role=audience`;
  const smartboardUrl = `${origin}/?room=${encodeURIComponent(roomId)}&role=smartboard`;
  const presenterUrl = `${origin}/?room=${encodeURIComponent(roomId)}&role=presenter${
    pin ? `&pin=${encodeURIComponent(pin)}` : ''
  }`;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-white shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">分享簡報房間與 QR Code</h2>
            <p className="mt-1 text-sm text-slate-400">
              房間代碼：<span className="font-mono text-base font-bold tracking-widest text-blue-400">{roomId}</span>
              {pin ? (
                <span className="ml-3 rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-amber-300">
                  講者密碼 PIN：{pin}
                </span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="關閉"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Audience QR Card */}
          <div className="flex flex-col items-center rounded-xl border border-blue-500/30 bg-slate-950/60 p-5 text-center">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3 py-1 text-xs font-semibold text-blue-300">
              <Users className="h-3.5 w-3.5" />
              觀眾／學生端加入
            </div>
            <p className="mb-4 text-xs text-slate-400">掃描後直接同步觀看簡報、參與投票與提問</p>

            <div className="rounded-2xl bg-white p-3.5 shadow-lg">
              <QRCodeSVG value={audienceUrl} size={176} level="M" />
            </div>

            <div className="mt-4 w-full space-y-2">
              <div className="truncate rounded-lg bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-300 ring-1 ring-slate-800">
                {audienceUrl}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyText('audience', audienceUrl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                >
                  {copiedKey === 'audience' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'audience' ? '已複製' : '複製觀眾連結'}
                </button>
                <a
                  href={audienceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  新分頁測試
                </a>
              </div>
            </div>
          </div>

          {/* Presenter Remote QR Card */}
          <div className="flex flex-col items-center rounded-xl border border-amber-500/30 bg-slate-950/60 p-5 text-center">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
              <Smartphone className="h-3.5 w-3.5" />
              講者手機遙控端
            </div>
            <p className="mb-4 text-xs text-slate-400">
              講者用手機掃描，即刻變身無線簡報遙控器與備忘錄
            </p>

            <div className="rounded-2xl bg-white p-3.5 shadow-lg">
              <QRCodeSVG value={presenterUrl} size={176} level="M" />
            </div>

            <div className="mt-4 w-full space-y-2">
              <div className="truncate rounded-lg bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-300 ring-1 ring-slate-800">
                {presenterUrl}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyText('presenter', presenterUrl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
                >
                  {copiedKey === 'presenter' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'presenter' ? '已複製' : '複製遙控連結'}
                </button>
                <a
                  href={smartboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  開啟大螢幕投影
                </a>
              </div>
              <p className="flex items-center justify-center gap-1 pt-1 text-[11px] text-amber-300/80">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                請勿將右側講者遙控 QR Code 投影給觀眾掃描
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
