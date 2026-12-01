'use client';

import React, { useEffect, useRef, useState } from 'react';
import { loadPdfDocument } from '@/lib/pdf-client';

interface SlideThumbnailProps {
  pdfUrl: string;
  pageNumber: number;
  width?: number;
  className?: string;
}

export function SlideThumbnail({
  pdfUrl,
  pageNumber,
  width = 160,
  className = '',
}: SlideThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    async function renderThumb() {
      try {
        const doc = await loadPdfDocument(pdfUrl);
        if (cancelled) return;
        const safePage = Math.max(1, Math.min(doc.numPages, pageNumber));
        const page = await doc.getPage(safePage);
        if (cancelled) return;

        const base = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const scale = (width * dpr) / base.width;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled) setLoaded(true);
      } catch {
        // ignore cancelled thumb render
      }
    }

    renderThumb();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdfUrl, pageNumber, width]);

  return (
    <div className={`relative overflow-hidden bg-slate-800 ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full object-contain" />
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-slate-800/80" />
      )}
    </div>
  );
}
