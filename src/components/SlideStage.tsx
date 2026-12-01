'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { loadPdfDocument } from '@/lib/pdf-client';
import { createId } from '@/lib/room-utils';
import {
  ANNOTATION_COLOR_STYLE,
  type AnnotationColor,
  type AnnotationStroke,
  type LaserState,
  type NormalizedPoint,
} from '@/types/room';

export type StageToolMode = 'view' | 'swipe' | 'laser' | 'draw';

interface SlideStageProps {
  pdfUrl: string;
  pageNumber: number;
  strokes: AnnotationStroke[];
  laser?: LaserState;
  showLaser?: boolean;
  toolMode?: StageToolMode;
  drawColor?: AnnotationColor;
  onLaserChange?: (laser: LaserState) => void;
  onStrokeComplete?: (stroke: AnnotationStroke) => void;
  onSwipeNext?: () => void;
  onSwipePrev?: () => void;
  onPdfLoaded?: (numPages: number) => void;
  className?: string;
}

function drawStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  stroke: AnnotationStroke,
  width: number,
  height: number,
) {
  if (!stroke.points || stroke.points.length === 0) return;
  const style = ANNOTATION_COLOR_STYLE[stroke.color] ?? ANNOTATION_COLOR_STYLE.red;
  ctx.save();
  ctx.strokeStyle = style.stroke;
  ctx.fillStyle = style.stroke;
  ctx.globalAlpha = style.alpha;
  ctx.lineWidth = Math.max(2, stroke.width * width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    ctx.beginPath();
    ctx.arc(pt.x * width, pt.y * height, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
  for (let i = 1; i < stroke.points.length; i++) {
    const prev = stroke.points[i - 1];
    const curr = stroke.points[i];
    const midX = ((prev.x + curr.x) / 2) * width;
    const midY = ((prev.y + curr.y) / 2) * height;
    ctx.quadraticCurveTo(prev.x * width, prev.y * height, midX, midY);
  }
  const last = stroke.points[stroke.points.length - 1];
  ctx.lineTo(last.x * width, last.y * height);
  ctx.stroke();
  ctx.restore();
}

export function SlideStage({
  pdfUrl,
  pageNumber,
  strokes,
  laser,
  showLaser = true,
  toolMode = 'view',
  drawColor = 'red',
  onLaserChange,
  onStrokeComplete,
  onSwipeNext,
  onSwipePrev,
  onPdfLoaded,
  className = '',
}: SlideStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [pageRatio, setPageRatio] = useState<number>(16 / 9);
  const [renderTick, setRenderTick] = useState(0);

  // Active in-progress drawing state
  const activeStrokeRef = useRef<AnnotationStroke | null>(null);
  const isPointerDownRef = useRef<boolean>(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Measure outer container so slide always fits cleanly with zero distortion
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Compute exact fitted slide rectangle inside wrapper
  const fittedSize = (() => {
    if (boxSize.width <= 0 || boxSize.height <= 0) {
      return { width: 0, height: 0 };
    }
    const containerRatio = boxSize.width / boxSize.height;
    if (containerRatio > pageRatio) {
      const height = Math.floor(boxSize.height);
      const width = Math.floor(height * pageRatio);
      return { width, height };
    }
    const width = Math.floor(boxSize.width);
    const height = Math.floor(width / pageRatio);
    return { width, height };
  })();

  // Render PDF page onto pdfCanvasRef
  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    async function render() {
      if (!pdfUrl) return;
      try {
        setError(null);
        const doc = await loadPdfDocument(pdfUrl);
        if (cancelled) return;

        onPdfLoaded?.(doc.numPages);
        const safePage = Math.max(1, Math.min(doc.numPages, pageNumber));
        const page = await doc.getPage(safePage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.width / baseViewport.height;
        if (Math.abs(ratio - pageRatio) > 0.01) {
          setPageRatio(ratio);
        }

        const canvas = pdfCanvasRef.current;
        if (!canvas || fittedSize.width <= 0 || fittedSize.height <= 0) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const scale = (fittedSize.width * dpr) / baseViewport.width;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled) {
          setLoading(false);
          setRenderTick((t) => t + 1);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Rendering cancelled')) return;
        setLoading(false);
        setError('無法載入或渲染此投影片頁面，請確認簡報檔案是否正常。');
      }
    }

    render();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancel error
      }
    };
  }, [pdfUrl, pageNumber, fittedSize.width, fittedSize.height, pageRatio, onPdfLoaded]);

  // Redraw annotation strokes onto inkCanvasRef whenever strokes or dimensions change
  const redrawInk = useCallback(() => {
    const canvas = inkCanvasRef.current;
    if (!canvas || fittedSize.width <= 0 || fittedSize.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(fittedSize.width * dpr);
    const targetH = Math.floor(fittedSize.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const stroke of strokes) {
      drawStrokeOnContext(ctx, stroke, canvas.width, canvas.height);
    }

    if (activeStrokeRef.current) {
      drawStrokeOnContext(ctx, activeStrokeRef.current, canvas.width, canvas.height);
    }
  }, [strokes, fittedSize.width, fittedSize.height]);

  useEffect(() => {
    redrawInk();
  }, [redrawInk, renderTick]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>): NormalizedPoint | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (toolMode === 'view') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isPointerDownRef.current = true;

    if (toolMode === 'swipe') {
      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (toolMode === 'laser') {
      onLaserChange?.({
        active: true,
        x: pt.x,
        y: pt.y,
        page: pageNumber,
        updatedAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'draw') {
      const style = ANNOTATION_COLOR_STYLE[drawColor];
      activeStrokeRef.current = {
        id: createId('stroke'),
        page: pageNumber,
        color: drawColor,
        width: style.lineWidth,
        points: [pt],
        createdAt: Date.now(),
      };
      redrawInk();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    if (toolMode === 'view' || toolMode === 'swipe') return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (toolMode === 'laser') {
      onLaserChange?.({
        active: true,
        x: pt.x,
        y: pt.y,
        page: pageNumber,
        updatedAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'draw' && activeStrokeRef.current) {
      const pts = activeStrokeRef.current.points;
      const prev = pts[pts.length - 1];
      const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      if (dist > 0.0025) {
        pts.push(pt);
        redrawInk();
      }
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (toolMode === 'swipe' && swipeStartRef.current) {
      const dx = e.clientX - swipeStartRef.current.x;
      const dy = e.clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) {
          onSwipeNext?.();
        } else {
          onSwipePrev?.();
        }
      }
      return;
    }

    if (toolMode === 'laser') {
      const pt = getNormalizedPoint(e) ?? { x: 0.5, y: 0.5 };
      onLaserChange?.({
        active: false,
        x: pt.x,
        y: pt.y,
        page: pageNumber,
        updatedAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'draw' && activeStrokeRef.current) {
      const completed = activeStrokeRef.current;
      activeStrokeRef.current = null;
      onStrokeComplete?.(completed);
      redrawInk();
    }
  };

  const isLaserVisible = Boolean(
    showLaser && laser && laser.active && laser.page === pageNumber,
  );

  const cursorClass =
    toolMode === 'laser'
      ? 'cursor-none'
      : toolMode === 'draw'
        ? 'cursor-crosshair'
        : toolMode === 'swipe'
          ? 'cursor-grab active:cursor-grabbing'
          : 'cursor-default';

  return (
    <div
      ref={wrapperRef}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden select-none ${className}`}
    >
      {fittedSize.width > 0 && fittedSize.height > 0 && (
        <div
          style={{ width: fittedSize.width, height: fittedSize.height }}
          className={`relative overflow-hidden rounded-lg bg-white shadow-2xl ring-1 ring-white/10 touch-none ${cursorClass}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={finishPointer}
        >
          {/* Crisp PDF Layer */}
          <canvas
            ref={pdfCanvasRef}
            className="block h-full w-full"
          />

          {/* Transparent Synced Annotation Canvas */}
          <canvas
            ref={inkCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Synced Glowing Laser Pointer */}
          {isLaserVisible && laser && (
            <div
              style={{
                left: `${laser.x * 100}%`,
                top: `${laser.y * 100}%`,
              }}
              className="animate-laser-dot pointer-events-none absolute z-30 h-4 w-4 rounded-full bg-red-500 ring-2 ring-white/90"
            />
          )}

          {/* Subtle Mode Hint Pill for Presenter */}
          {toolMode === 'laser' && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 rounded-full bg-red-600/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
              雷射筆已啟用・按住拖曳同步紅點
            </div>
          )}
          {toolMode === 'draw' && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
              畫筆標註中・{ANNOTATION_COLOR_STYLE[drawColor].label}
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/60 text-slate-200 backdrop-blur-[2px]">
          <Loader2 className="h-7 w-7 animate-spin text-blue-400" />
          <span className="text-xs font-medium">正在高畫質渲染投影片...</span>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 p-6 text-center text-rose-300">
          <AlertCircle className="h-8 w-8" />
          <p className="max-w-sm text-sm">{error}</p>
        </div>
      )}
    </div>
  );
}
