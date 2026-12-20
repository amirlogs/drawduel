import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import type { StoredStroke, StrokePoint, StrokeTool } from '@drawduel/shared';

interface DrawingCanvasProps {
  strokes: StoredStroke[];
  interactive?: boolean;
  tool?: StrokeTool;
  color?: string;
  brushSize?: number;
  onStrokeComplete?: (stroke: StoredStroke) => void;
  className?: string;
}

function renderStrokesToCanvas(
  canvas: HTMLCanvasElement,
  strokes: StoredStroke[],
  activeStroke: StoredStroke | null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  if (width <= 0 || height <= 0) return;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
  const scaleFactor = Math.max(0.5, width / 800);

  for (const stroke of allStrokes) {
    if (stroke.points.length === 0) continue;

    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
    ctx.lineWidth = stroke.brushSize * scaleFactor;

    const first = stroke.points[0]!;
    ctx.moveTo(first.x * width, first.y * height);

    if (stroke.points.length === 1) {
      ctx.lineTo(first.x * width + 0.01, first.y * height + 0.01);
    } else {
      for (let i = 1; i < stroke.points.length; i += 1) {
        const pt = stroke.points[i]!;
        ctx.lineTo(pt.x * width, pt.y * height);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function DrawingCanvas({
  strokes,
  interactive = false,
  tool = 'pencil',
  color = '#111827',
  brushSize = 8,
  onStrokeComplete,
  className = '',
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<StoredStroke | null>(null);
  const isDrawingRef = useRef(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderStrokesToCanvas(canvas, strokes, activeStrokeRef.current);
  }, [strokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const targetWidth = Math.max(1, Math.floor(rect.width * dpr));
      const targetHeight = Math.max(1, Math.floor(rect.height * dpr));

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
      redraw();
    };

    syncCanvasSize();
    const observer = new ResizeObserver(syncCanvasSize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  function getNormalizedPoint(event: PointerEvent<HTMLCanvasElement>): StrokePoint {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    return { x, y };
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getNormalizedPoint(event);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      strokeId:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      tool,
      color,
      brushSize,
      points: [point],
    };
    redraw();
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!interactive || !isDrawingRef.current || !activeStrokeRef.current) return;
    const point = getNormalizedPoint(event);
    activeStrokeRef.current.points.push(point);
    redraw();
  }

  function finishStroke() {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    onStrokeComplete?.(completed);
    redraw();
  }

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      className={`block h-full w-full touch-none rounded-xl bg-white ${
        interactive ? 'cursor-crosshair' : 'cursor-default'
      } ${className}`}
    />
  );
}
