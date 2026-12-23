import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { StoredStroke, StrokePoint, StrokeTool } from '@drawduel/shared';

interface DrawingCanvasProps {
  strokes: StoredStroke[];
  interactive?: boolean;
  tool?: StrokeTool;
  color?: string;
  brushSize?: number;
  opacity?: number;
  onStrokeComplete?: (stroke: StoredStroke) => void;
  className?: string;
}

const SHAPE_TOOLS = new Set<StrokeTool>(['line', 'rectangle', 'circle', 'arrow']);

function drawFreehand(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  width: number,
  height: number,
): void {
  const first = points[0]!;
  ctx.moveTo(first.x * width, first.y * height);

  if (points.length === 1) {
    ctx.lineTo(first.x * width + 0.01, first.y * height + 0.01);
    return;
  }

  if (points.length === 2) {
    const second = points[1]!;
    ctx.lineTo(second.x * width, second.y * height);
    return;
  }

  // Smooth quadratic curves through midpoints
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i]!;
    const next = points[i + 1]!;
    const midX = ((curr.x + next.x) / 2) * width;
    const midY = ((curr.y + next.y) / 2) * height;
    ctx.quadraticCurveTo(curr.x * width, curr.y * height, midX, midY);
  }
  const last = points[points.length - 1]!;
  ctx.lineTo(last.x * width, last.y * height);
}

function drawSingleStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StoredStroke,
  width: number,
  height: number,
  scaleFactor: number,
): void {
  if (stroke.points.length === 0) return;

  const isEraser = stroke.tool === 'eraser';
  const lineWidth = Math.max(1, stroke.brushSize * scaleFactor);
  const alpha = isEraser ? 1 : Math.min(1, Math.max(0.05, stroke.opacity ?? 1));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = isEraser ? '#FFFFFF' : stroke.color;
  ctx.lineWidth = lineWidth;

  if (stroke.tool === 'brush') {
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = Math.max(2, lineWidth * 0.4);
  }

  const p0 = stroke.points[0]!;
  const pLast = stroke.points[stroke.points.length - 1]!;
  const x0 = p0.x * width;
  const y0 = p0.y * height;
  const x1 = pLast.x * width;
  const y1 = pLast.y * height;

  ctx.beginPath();

  if (stroke.tool === 'line') {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  } else if (stroke.tool === 'rectangle') {
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  } else if (stroke.tool === 'circle') {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.abs(x1 - x0) / 2;
    const ry = Math.abs(y1 - y0) / 2;
    ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === 'arrow') {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const headLen = Math.max(10 * scaleFactor, lineWidth * 2.8);
    ctx.moveTo(x1, y1);
    ctx.lineTo(
      x1 - headLen * Math.cos(angle - Math.PI / 6),
      y1 - headLen * Math.sin(angle - Math.PI / 6),
    );
    ctx.moveTo(x1, y1);
    ctx.lineTo(
      x1 - headLen * Math.cos(angle + Math.PI / 6),
      y1 - headLen * Math.sin(angle + Math.PI / 6),
    );
    ctx.stroke();
  } else {
    drawFreehand(ctx, stroke.points, width, height);
    ctx.stroke();
  }

  ctx.restore();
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

  const scaleFactor = Math.max(0.5, width / 800);
  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  for (const stroke of allStrokes) {
    drawSingleStroke(ctx, stroke, width, height, scaleFactor);
  }

  ctx.restore();
}

export function DrawingCanvas({
  strokes,
  interactive = false,
  tool = 'pen',
  color = '#111827',
  brushSize = 8,
  opacity = 1,
  onStrokeComplete,
  className = '',
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<StoredStroke | null>(null);
  const isDrawingRef = useRef(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [canvasScale, setCanvasScale] = useState(1);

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

      setCanvasScale(Math.max(0.5, rect.width / 800));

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

  function constrainShapePoint(
    start: StrokePoint,
    end: StrokePoint,
    shiftKey: boolean,
  ): StrokePoint {
    if (!shiftKey) return end;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x: Math.min(1, Math.max(0, start.x + (dx >= 0 ? size : -size))),
      y: Math.min(1, Math.max(0, start.y + (dy >= 0 ? size : -size))),
    };
  }

  function updateCursorOverlay(event: PointerEvent<HTMLCanvasElement>) {
    if (!interactive || event.pointerType === 'touch') {
      setCursorPos(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setCursorPos({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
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
      opacity,
      points: SHAPE_TOOLS.has(tool) ? [point, point] : [point],
    };
    updateCursorOverlay(event);
    redraw();
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    updateCursorOverlay(event);
    if (!interactive || !isDrawingRef.current || !activeStrokeRef.current) return;
    const point = getNormalizedPoint(event);

    if (SHAPE_TOOLS.has(activeStrokeRef.current.tool)) {
      const start = activeStrokeRef.current.points[0]!;
      const nextEnd = constrainShapePoint(start, point, event.shiftKey);
      activeStrokeRef.current.points = [start, nextEnd];
    } else {
      activeStrokeRef.current.points.push(point);
    }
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

  const isShape = SHAPE_TOOLS.has(tool);
  const previewDiameter = Math.max(6, Math.round(brushSize * canvasScale));

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-white">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={() => setCursorPos(null)}
        className={`block h-full w-full touch-none rounded-xl bg-white ${
          interactive ? (isShape ? 'cursor-crosshair' : 'cursor-none') : 'cursor-default'
        } ${className}`}
      />

      {interactive && cursorPos && !isShape && (
        <div
          aria-hidden="true"
          style={{
            width: `${previewDiameter}px`,
            height: `${previewDiameter}px`,
            left: `${cursorPos.x - previewDiameter / 2}px`,
            top: `${cursorPos.y - previewDiameter / 2}px`,
            backgroundColor: tool === 'eraser' ? '#FFFFFF' : color,
            opacity: tool === 'eraser' ? 0.9 : Math.max(0.25, opacity * 0.65),
          }}
          className="pointer-events-none absolute rounded-full border border-slate-900 shadow-[0_0_0_1px_rgba(255,255,255,0.8)]"
        />
      )}
    </div>
  );
}
