import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StrokeTool } from '@drawduel/shared';

interface DrawingToolbarProps {
  tool: StrokeTool;
  color: string;
  size: number;
  eraserSize: number;
  opacity: number;
  canDraw: boolean;
  canUndo: boolean;
  canRedo: boolean;
  recentColors: string[];
  onSelectTool: (tool: StrokeTool) => void;
  onSelectColor: (color: string) => void;
  onChangeSize: (size: number) => void;
  onChangeEraserSize: (size: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

const CURATED_COLORS = [
  { hex: '#111827', name: 'Black' },
  { hex: '#FFFFFF', name: 'White' },
  { hex: '#EF4444', name: 'Red' },
  { hex: '#F97316', name: 'Orange' },
  { hex: '#FACC15', name: 'Yellow' },
  { hex: '#22C55E', name: 'Green' },
  { hex: '#7C3AED', name: 'Violet' },
  { hex: '#EC4899', name: 'Pink' },
  { hex: '#FF6B4A', name: 'Coral' },
  { hex: '#78350F', name: 'Brown' },
] as const;

const SIZE_PRESETS = [3, 8, 16, 28] as const;

interface ToolButtonDef {
  id: StrokeTool;
  label: string;
  tooltip: string;
  icon: ReactNode;
}

const TOOL_BUTTONS: ToolButtonDef[] = [
  {
    id: 'pen',
    label: 'Pen',
    tooltip: 'Pen — sharp, consistent sketching lines',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      </svg>
    ),
  },
  {
    id: 'brush',
    label: 'Brush',
    tooltip: 'Brush — soft, natural strokes with opacity',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08" />
        <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z" />
      </svg>
    ),
  },
  {
    id: 'eraser',
    label: 'Eraser',
    tooltip: 'Eraser — erase strokes with adjustable size',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
        <path d="M22 21H7" />
        <path d="m5 11 9 9" />
      </svg>
    ),
  },
  {
    id: 'line',
    label: 'Line',
    tooltip: 'Line — draw straight lines',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        className="h-4 w-4"
      >
        <line x1="5" y1="19" x2="19" y2="5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'rectangle',
    label: 'Rect',
    tooltip: 'Rectangle — drag to draw (hold Shift for square)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <rect x="4" y="5" width="16" height="14" rx="2" />
      </svg>
    ),
  },
  {
    id: 'circle',
    label: 'Circle',
    tooltip: 'Circle — drag to draw (hold Shift for circle)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <circle cx="12" cy="12" r="8" />
      </svg>
    ),
  },
  {
    id: 'arrow',
    label: 'Arrow',
    tooltip: 'Arrow — drag to draw directional arrow',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        className="h-4 w-4"
      >
        <line x1="5" y1="19" x2="19" y2="5" strokeLinecap="round" />
        <polyline points="10 5 19 5 19 14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export function DrawingToolbar({
  tool,
  color,
  size,
  eraserSize,
  opacity,
  canDraw,
  canUndo,
  canRedo,
  recentColors,
  onSelectTool,
  onSelectColor,
  onChangeSize,
  onChangeEraserSize,
  onChangeOpacity,
  onUndo,
  onRedo,
  onClear,
}: DrawingToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setShowSettings(false);
        setShowColors(false);
        setConfirmClear(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowSettings(false);
        setShowColors(false);
        setConfirmClear(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const isEraser = tool === 'eraser';
  const activeSize = isEraser ? eraserSize : size;
  const setActiveSize = isEraser ? onChangeEraserSize : onChangeSize;
  const opacityPct = Math.round(opacity * 100);

  return (
    <div
      ref={toolbarRef}
      className="relative flex flex-wrap items-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-3 py-2 shadow-[3px_3px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[3px_3px_0px_#000000]"
    >
      {/* Drawing Tools */}
      <div className="flex flex-wrap items-center gap-1">
        {TOOL_BUTTONS.map((btn) => {
          const active = tool === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              title={btn.tooltip}
              aria-label={btn.label}
              aria-pressed={active}
              disabled={!canDraw}
              onClick={() => onSelectTool(btn.id)}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                active
                  ? 'border-2 border-slate-900 bg-violet-200 text-slate-900 shadow-[2px_2px_0px_#111827]'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-200 dark:hover:bg-[#312E3B]'
              } disabled:opacity-45`}
            >
              {btn.icon}
              <span className="hidden xl:inline">{btn.label}</span>
            </button>
          );
        })}
      </div>

      <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />

      {/* Contextual Size & Opacity Trigger */}
      <div className="relative">
        <button
          type="button"
          title="Adjust stroke size and opacity"
          disabled={!canDraw}
          onClick={() => {
            setShowSettings((s) => !s);
            setShowColors(false);
            setConfirmClear(false);
          }}
          className="flex items-center gap-2 rounded-xl border border-slate-300 bg-[#FAF7F2] px-3 py-2 text-xs font-bold text-slate-900 transition hover:bg-amber-100 disabled:opacity-45 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100"
        >
          <span
            className="inline-block rounded-full border border-slate-900"
            style={{
              width: `${Math.max(6, Math.min(16, activeSize * 0.5))}px`,
              height: `${Math.max(6, Math.min(16, activeSize * 0.5))}px`,
              backgroundColor: isEraser ? '#FFFFFF' : color,
              opacity: isEraser ? 1 : opacity,
            }}
          />
          <span className="font-mono">
            {activeSize}px{!isEraser ? ` · ${opacityPct}%` : ''}
          </span>
        </button>

        {showSettings && (
          <div className="absolute left-0 top-12 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24]">
            <div className="flex items-center justify-between gap-2 pb-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {isEraser ? 'Eraser Size' : 'Stroke Size'}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {activeSize} px
                </span>
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={() => setShowSettings(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-[#26242E]"
                >
                  ✕
                </button>
              </div>
            </div>
            <input
              type="range"
              aria-label="Stroke size slider"
              min={1}
              max={48}
              value={activeSize}
              onChange={(e) => setActiveSize(Number(e.target.value))}
              className="mt-2 w-full accent-violet-600"
            />
            <div className="mt-2 flex items-center gap-1.5">
              {SIZE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setActiveSize(preset)}
                  className={`flex-1 rounded-lg border py-1 font-mono text-xs font-semibold ${
                    activeSize === preset
                      ? 'border-2 border-slate-900 bg-amber-200 text-slate-900'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {!isEraser && (
              <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                  <span>Opacity</span>
                  <span className="font-mono">{opacityPct}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Opacity slider"
                  min={10}
                  max={100}
                  value={opacityPct}
                  onChange={(e) => onChangeOpacity(Number(e.target.value) / 100)}
                  className="mt-2 w-full accent-violet-600"
                />
              </div>
            )}

            {/* Live Stroke Preview */}
            <div className="mt-3 flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
              <span
                className="rounded-full border border-slate-300"
                style={{
                  width: `${Math.min(34, activeSize)}px`,
                  height: `${Math.min(34, activeSize)}px`,
                  backgroundColor: isEraser ? '#FFFFFF' : color,
                  opacity: isEraser ? 1 : opacity,
                  boxShadow:
                    tool === 'brush' && !isEraser
                      ? `0 0 ${Math.max(3, activeSize * 0.35)}px ${color}`
                      : undefined,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Color Picker (Hidden when Eraser is active) */}
      {!isEraser && (
        <div className="relative flex items-center gap-1.5">
          {CURATED_COLORS.slice(0, 6).map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.name}
              aria-label={`Color ${swatch.name}`}
              disabled={!canDraw}
              onClick={() => onSelectColor(swatch.hex)}
              style={{ backgroundColor: swatch.hex }}
              className={`h-6 w-6 rounded-full border-2 transition ${
                color.toUpperCase() === swatch.hex.toUpperCase()
                  ? 'scale-110 border-slate-900 ring-2 ring-amber-300'
                  : 'border-slate-300'
              }`}
            />
          ))}

          <button
            type="button"
            title="More colors & recent palette"
            disabled={!canDraw}
            onClick={() => {
              setShowColors((c) => !c);
              setShowSettings(false);
              setConfirmClear(false);
            }}
            className="flex h-7 items-center gap-1 rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-200"
          >
            <span
              className="h-3.5 w-3.5 rounded-full border border-slate-900"
              style={{ backgroundColor: color }}
            />
            <span>▾</span>
          </button>

          {showColors && (
            <div className="absolute left-0 top-11 z-30 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-slate-900 bg-white p-3.5 shadow-[4px_4px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24]">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Color Palette
                </div>
                <button
                  type="button"
                  aria-label="Close color picker"
                  onClick={() => setShowColors(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-[#26242E]"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {CURATED_COLORS.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    aria-label={`Palette ${swatch.name}`}
                    onClick={() => {
                      onSelectColor(swatch.hex);
                      setShowColors(false);
                    }}
                    style={{ backgroundColor: swatch.hex }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      color.toUpperCase() === swatch.hex.toUpperCase()
                        ? 'border-slate-900 ring-2 ring-amber-300'
                        : 'border-slate-300'
                    }`}
                  />
                ))}
              </div>

              {recentColors.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500">Recently Used</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    {recentColors.map((rc) => (
                      <button
                        key={rc}
                        type="button"
                        aria-label={`Recent color ${rc}`}
                        onClick={() => {
                          onSelectColor(rc);
                          setShowColors(false);
                        }}
                        style={{ backgroundColor: rc }}
                        className="h-6 w-6 rounded-full border border-slate-400"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs dark:border-slate-700">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Custom</span>
                <input
                  type="color"
                  aria-label="Custom color picker"
                  value={color}
                  onChange={(e) => onSelectColor(e.target.value)}
                  className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Undo, Redo & Clear Canvas */}
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          title="Undo last stroke"
          aria-label="Undo"
          disabled={!canDraw || !canUndo}
          onClick={onUndo}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100"
        >
          ↶
        </button>
        <button
          type="button"
          title="Redo stroke"
          aria-label="Redo"
          disabled={!canDraw || !canRedo}
          onClick={onRedo}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100"
        >
          ↷
        </button>

        <div className="relative">
          <button
            type="button"
            title="Clear entire canvas"
            disabled={!canDraw}
            onClick={() => {
              setConfirmClear((v) => !v);
              setShowColors(false);
              setShowSettings(false);
            }}
            className="rounded-xl border-2 border-slate-900 bg-rose-200 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-rose-100 disabled:opacity-40"
          >
            Clear
          </button>

          {confirmClear && (
            <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl border-2 border-slate-900 bg-white p-3.5 shadow-[4px_4px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24]">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Clear your entire drawing?
              </p>
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClear();
                  }}
                  className="rounded-lg border-2 border-slate-900 bg-[#FF6B4A] px-2.5 py-1 text-xs font-bold text-slate-950"
                >
                  Yes, Clear
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
