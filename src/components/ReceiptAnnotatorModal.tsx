import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  X,
  Pencil,
  Highlighter,
  Square,
  Circle,
  ArrowUpRight,
  Type,
  Hand,
  Undo2,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import type { Order } from '../types';
import { apiFetch, formatETB, getStoredToken } from '../lib/api';

type ToolType = 'pen' | 'highlighter' | 'rect' | 'ellipse' | 'arrow' | 'text' | 'pan';

interface Point {
  x: number;
  y: number;
}

interface AnnotationStroke {
  tool: Exclude<ToolType, 'pan'>;
  color: string;
  size: number;
  points?: Point[];
  start?: Point;
  end?: Point;
  text?: string;
}

interface ReceiptAnnotatorModalProps {
  order: Order;
  initialReason?: string;
  onClose: () => void;
  onRejected: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const COLORS = [
  { id: 'red', hex: '#DC2626', label: 'Error Red' },
  { id: 'amber', hex: '#D97706', label: 'Warning Amber' },
  { id: 'blue', hex: '#2563EB', label: 'Info Blue' },
  { id: 'black', hex: '#111827', label: 'Dark Ink' },
];

const SIZES = [
  { label: 'Thin', value: 4 },
  { label: 'Medium', value: 8 },
  { label: 'Bold', value: 14 },
];

const ZOOM_PRESETS = [100, 150, 200, 300, 400];

const PRESET_REASONS = [
  'Amount mismatch',
  'Reference not found',
  'Blurry / unreadable receipt',
  'Wrong receiving account',
];

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  headLen: number
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function renderStroke(ctx: CanvasRenderingContext2D, stroke: AnnotationStroke, scaleFactor: number) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  const lineW = Math.max(2, stroke.size * scaleFactor);

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = lineW * 2.6;
  } else {
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = lineW;
  }

  if ((stroke.tool === 'pen' || stroke.tool === 'highlighter') && stroke.points && stroke.points.length > 0) {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    if (stroke.points.length === 1) {
      ctx.lineTo(stroke.points[0].x + 0.5, stroke.points[0].y + 0.5);
    } else {
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
    }
    ctx.stroke();
  } else if (stroke.tool === 'rect' && stroke.start && stroke.end) {
    const x = Math.min(stroke.start.x, stroke.end.x);
    const y = Math.min(stroke.start.y, stroke.end.y);
    const w = Math.abs(stroke.end.x - stroke.start.x);
    const h = Math.abs(stroke.end.y - stroke.start.y);
    ctx.strokeRect(x, y, w, h);
  } else if (stroke.tool === 'ellipse' && stroke.start && stroke.end) {
    const cx = (stroke.start.x + stroke.end.x) / 2;
    const cy = (stroke.start.y + stroke.end.y) / 2;
    const rx = Math.max(4, Math.abs(stroke.end.x - stroke.start.x) / 2);
    const ry = Math.max(4, Math.abs(stroke.end.y - stroke.start.y) / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === 'arrow' && stroke.start && stroke.end) {
    ctx.beginPath();
    ctx.moveTo(stroke.start.x, stroke.start.y);
    ctx.lineTo(stroke.end.x, stroke.end.y);
    ctx.stroke();
    drawArrowHead(ctx, stroke.start, stroke.end, Math.max(16, lineW * 3));
  } else if (stroke.tool === 'text' && stroke.start && stroke.text) {
    const fontSize = Math.max(18, Math.round((stroke.size * 2.5 + 12) * scaleFactor));
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    const metrics = ctx.measureText(stroke.text);
    const padX = Math.round(fontSize * 0.45);
    const padY = Math.round(fontSize * 0.25);
    const boxW = metrics.width + padX * 2;
    const boxH = fontSize + padY * 2;
    const bx = stroke.start.x;
    const by = stroke.start.y - boxH / 2;

    ctx.fillStyle = stroke.color;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 6 * scaleFactor);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(stroke.text, bx + padX, stroke.start.y);
  }

  ctx.restore();
}

export function ReceiptAnnotatorModal({
  order,
  initialReason = '',
  onClose,
  onRejected,
  onToast,
}: ReceiptAnnotatorModalProps) {
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  const [imgLoading, setImgLoading] = useState(true);
  const [imgError, setImgError] = useState<string | null>(null);
  const [canvasDims, setCanvasDims] = useState({ width: 900, height: 600 });
  const [fitDims, setFitDims] = useState({ width: 640, height: 400 });

  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState('#DC2626');
  const [brushSize, setBrushSize] = useState(8);
  const [labelText, setLabelText] = useState('Wrong amount');
  const [zoomPct, setZoomPct] = useState(100);

  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const activeStrokeRef = useRef<AnnotationStroke | null>(null);
  const panOriginRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const [reason, setReason] = useState(initialReason);
  const [submitting, setSubmitting] = useState(false);

  // Load authenticated image onto memory Image object
  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;

    if (!order.proof_image) {
      setImgLoading(false);
      setImgError('No screenshot uploaded for this order.');
      return;
    }

    const load = async () => {
      setImgLoading(true);
      setImgError(null);
      try {
        let imgSrc = order.proof_image!;
        if (imgSrc.startsWith('/api/')) {
          const token = getStoredToken();
          if (!token) throw new Error('Authentication required');
          const res = await fetch(imgSrc, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          if (!res.ok) throw new Error(`Unable to load receipt (${res.status})`);
          const blob = await res.blob();
          objUrl = URL.createObjectURL(blob);
          imgSrc = objUrl;
        }

        const img = new Image();
        img.onload = () => {
          if (!active) return;
          const natW = img.naturalWidth || 800;
          const natH = img.naturalHeight || 600;
          const maxDim = 1400;
          const ratio = Math.min(1, maxDim / Math.max(natW, natH));
          const w = Math.max(320, Math.round(natW * ratio));
          const h = Math.max(240, Math.round(natH * ratio));

          // Fit-to-paper 1x baseline inside modal workspace
          const wsW = Math.max(320, (workspaceRef.current?.clientWidth || 760) - 48);
          const wsH = Math.max(260, (workspaceRef.current?.clientHeight || 400) - 32);
          const fitScale = Math.min(wsW / w, wsH / h, 1.4);

          loadedImgRef.current = img;
          setCanvasDims({ width: w, height: h });
          setFitDims({
            width: Math.max(240, Math.round(w * fitScale)),
            height: Math.max(180, Math.round(h * fitScale)),
          });
          setZoomPct(100);
          setImgLoading(false);
        };
        img.onerror = () => {
          if (!active) return;
          setImgError('Failed to decode screenshot image.');
          setImgLoading(false);
        };
        img.src = imgSrc;
      } catch (err) {
        if (active) {
          setImgError((err as Error).message || 'Failed to load screenshot.');
          setImgLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [order.proof_image]);

  // Redraw canvas whenever base image, dimensions, or strokes change
  const redrawCanvas = (previewStroke?: AnnotationStroke | null) => {
    const canvas = canvasRef.current;
    const img = loadedImgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const scaleFactor = Math.max(0.75, canvas.width / 800);
    for (const s of strokes) {
      renderStroke(ctx, s, scaleFactor);
    }
    if (previewStroke) {
      renderStroke(ctx, previewStroke, scaleFactor);
    }
  };

  useEffect(() => {
    if (!imgLoading && !imgError) {
      redrawCanvas(activeStrokeRef.current);
    }
  });

  const adjustZoom = (nextZoom: number) => {
    const clamped = Math.min(400, Math.max(100, nextZoom));
    setZoomPct(clamped);
    if (clamped === 100 && tool === 'pan') {
      setTool('pen');
    }
  };

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImgRef.current) return;

    if (tool === 'pan') {
      const ws = workspaceRef.current;
      if (!ws) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      panOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: ws.scrollLeft,
        scrollTop: ws.scrollTop,
      };
      setIsPanning(true);
      return;
    }

    const pt = getCanvasPoint(e);

    if (tool === 'text') {
      const clean = labelText.trim();
      if (!clean) {
        onToast('Enter label text in the toolbar first', 'err');
        return;
      }
      setStrokes((prev) => [
        ...prev,
        { tool: 'text', color, size: brushSize, start: pt, text: clean },
      ]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    if (tool === 'pen' || tool === 'highlighter') {
      activeStrokeRef.current = { tool, color, size: brushSize, points: [pt] };
    } else {
      activeStrokeRef.current = { tool, color, size: brushSize, start: pt, end: pt };
    }
    redrawCanvas(activeStrokeRef.current);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'pan' && isPanning && panOriginRef.current && workspaceRef.current) {
      const dx = e.clientX - panOriginRef.current.x;
      const dy = e.clientY - panOriginRef.current.y;
      workspaceRef.current.scrollLeft = panOriginRef.current.scrollLeft - dx;
      workspaceRef.current.scrollTop = panOriginRef.current.scrollTop - dy;
      return;
    }

    if (!isDrawing || !activeStrokeRef.current) return;
    const pt = getCanvasPoint(e);
    if (activeStrokeRef.current.tool === 'pen' || activeStrokeRef.current.tool === 'highlighter') {
      activeStrokeRef.current.points = [...(activeStrokeRef.current.points || []), pt];
    } else {
      activeStrokeRef.current.end = pt;
    }
    redrawCanvas(activeStrokeRef.current);
  };

  const finishStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    if (isPanning) {
      panOriginRef.current = null;
      setIsPanning(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      return;
    }

    if (!isDrawing || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setIsDrawing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setStrokes((prev) => [...prev, finished]);
  };

  const handleSubmitReject = async () => {
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      onToast('Enter a rejection reason (at least 5 characters)', 'err');
      return;
    }

    setSubmitting(true);
    try {
      let annotatedBlob: Blob | null = null;
      if (canvasRef.current && loadedImgRef.current && strokes.length > 0) {
        redrawCanvas(null);
        annotatedBlob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current!.toBlob((b) => resolve(b), 'image/png')
        );
      }

      if (annotatedBlob) {
        const fd = new FormData();
        fd.append('action', 'reject');
        fd.append('reason', cleanReason);
        fd.append('rejection_proof', annotatedBlob, `order-${order.id}-rejected-error.png`);
        await apiFetch(`/api/admin/orders/${order.id}/verify`, {
          method: 'PATCH',
          body: fd,
        });
      } else {
        await apiFetch(`/api/admin/orders/${order.id}/verify`, {
          method: 'PATCH',
          body: JSON.stringify({ action: 'reject', reason: cleanReason }),
        });
      }

      onToast(
        annotatedBlob
          ? `Order #${order.id} rejected with marked receipt screenshot`
          : `Order #${order.id} rejected & stock restored`
      );
      await onRejected();
      onClose();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const displayWidth = Math.round((fitDims.width * zoomPct) / 100);
  const displayHeight = Math.round((fitDims.height * zoomPct) / 100);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 max-h-[94vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-neutral-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              Mark Receipt Error &amp; Reject · Order #{order.id}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-2">
              <span>{order.payment_method}</span>
              <span>·</span>
              <span className="font-mono font-semibold text-neutral-700">
                Ref {order.payment_reference || '—'}
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums text-[#0A6640] font-semibold">
                Expected {formatETB(order.total_amount)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Painting + Paper Zoom Toolbar */}
        <div className="px-4 py-2.5 bg-neutral-900 text-neutral-200 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          {/* Paint & Pan Tools */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'pen', label: 'Pen', Icon: Pencil },
                { id: 'highlighter', label: 'Highlight', Icon: Highlighter },
                { id: 'ellipse', label: 'Circle', Icon: Circle },
                { id: 'rect', label: 'Box', Icon: Square },
                { id: 'arrow', label: 'Arrow', Icon: ArrowUpRight },
                { id: 'text', label: 'Label', Icon: Type },
                { id: 'pan', label: 'Move Paper', Icon: Hand },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  tool === id
                    ? id === 'pan'
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#0A6640] text-white'
                    : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Colors, Brush Size, Paper Zoom & History */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-neutral-800 px-2 py-1 rounded-lg">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() => {
                    setColor(c.hex);
                    if (tool === 'pan') setTool('pen');
                  }}
                  style={{ backgroundColor: c.hex }}
                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                    color === c.hex ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1 bg-neutral-800 p-0.5 rounded-lg">
              {SIZES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setBrushSize(s.value)}
                  className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    brushSize === s.value
                      ? 'bg-neutral-600 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Paper Zoom Controls */}
            <div className="flex items-center gap-1 bg-neutral-800 px-1.5 py-0.5 rounded-lg">
              <button
                type="button"
                disabled={zoomPct <= 100}
                onClick={() => adjustZoom(zoomPct - 50)}
                className="p-1 rounded hover:bg-neutral-700 disabled:opacity-40 cursor-pointer"
                title="Zoom out paper"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] tabular-nums w-10 text-center text-white font-semibold">
                {zoomPct}%
              </span>
              <button
                type="button"
                disabled={zoomPct >= 400}
                onClick={() => adjustZoom(zoomPct + 50)}
                className="p-1 rounded hover:bg-neutral-700 disabled:opacity-40 cursor-pointer"
                title="Zoom in paper"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <div className="hidden sm:flex items-center gap-0.5 ml-0.5 border-l border-neutral-700 pl-1.5">
                {ZOOM_PRESETS.filter((p) => p !== 150).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => adjustZoom(preset)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums cursor-pointer ${
                      zoomPct === preset
                        ? 'bg-[#0A6640] text-white font-semibold'
                        : 'text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    {preset / 100}x
                  </button>
                ))}
              </div>
              {zoomPct > 100 && (
                <button
                  type="button"
                  onClick={() => adjustZoom(100)}
                  className="p-1 rounded text-neutral-300 hover:bg-neutral-700 cursor-pointer"
                  title="Fit paper to screen (1x)"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => setStrokes([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-red-900/60 disabled:opacity-40 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* Inline text input bar when Label tool is active */}
        {tool === 'text' && (
          <div className="px-4 py-2 bg-neutral-800 border-b border-neutral-700 flex flex-wrap items-center gap-2 text-xs text-neutral-200">
            <span className="font-semibold">Label Text:</span>
            <input
              type="text"
              maxLength={40}
              value={labelText}
              onChange={(e) => setLabelText(e.target.value)}
              placeholder="Type note, then click on the screenshot"
              className="px-2.5 py-1 rounded bg-neutral-900 border border-neutral-600 text-white text-xs w-56 focus:outline-none focus:border-emerald-400"
            />
            <span className="text-[11px] text-neutral-400">
              Click anywhere on the zoomed paper to stamp this label.
            </span>
          </div>
        )}

        {/* Scrollable Zoomable Paper Workspace */}
        <div
          ref={workspaceRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              adjustZoom(zoomPct + (e.deltaY < 0 ? 50 : -50));
            }
          }}
          className="flex-1 overflow-auto bg-neutral-950 p-4 sm:p-6 flex min-h-[280px] max-h-[54vh]"
        >
          {imgLoading ? (
            <div className="m-auto flex flex-col items-center gap-2 text-neutral-400 text-xs py-12">
              <Lock className="w-5 h-5 animate-pulse" />
              <span>Loading encrypted receipt onto paper canvas...</span>
            </div>
          ) : imgError ? (
            <div className="m-auto text-red-400 text-xs py-12 text-center">{imgError}</div>
          ) : (
            <div className="m-auto shrink-0">
              <canvas
                ref={canvasRef}
                width={canvasDims.width}
                height={canvasDims.height}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                style={{
                  width: `${displayWidth}px`,
                  height: `${displayHeight}px`,
                  touchAction: 'none',
                }}
                className={`rounded-lg shadow-2xl ring-1 ring-white/15 bg-white block ${
                  tool === 'pan'
                    ? isPanning
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-crosshair'
                }`}
              />
            </div>
          )}
        </div>

        {/* Footer Rejection Reason & Submit */}
        <div className="p-4 sm:p-5 bg-white border-t border-neutral-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="px-2.5 py-1 rounded border border-neutral-200 bg-neutral-50 text-[11px] font-medium text-neutral-700 hover:border-neutral-400 cursor-pointer whitespace-nowrap"
                >
                  {preset}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
              {strokes.length > 0
                ? `${strokes.length} mark${strokes.length === 1 ? '' : 's'} will be saved (${zoomPct}% view)`
                : `Zoom paper up to 4x and paint marks to highlight errors`}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why the payment screenshot is rejected (min 5 chars) *"
              className="flex-1 px-3.5 py-2.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-red-600"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitReject}
                className="px-5 py-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {submitting
                  ? 'Saving Rejection...'
                  : strokes.length > 0
                  ? 'Reject & Send Marked Error'
                  : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
