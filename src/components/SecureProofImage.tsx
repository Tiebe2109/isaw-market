import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  Lock,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
} from 'lucide-react';
import { getStoredToken } from '../lib/api';

interface SecureProofImageProps {
  src: string;
  alt: string;
  className?: string;
  compact?: boolean;
  zoomable?: boolean;
  viewportClassName?: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function SecureProofImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  compact = false,
  zoomable = false,
  viewportClassName = 'h-72',
}: SecureProofImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interactive zoom / pan / rotate state (used when zoomable = true)
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);

  useEffect(() => {
    setScale(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  }, [src]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!src) {
      setObjectUrl(null);
      setLoading(false);
      setError('No receipt attached');
      return;
    }

    if (!src.startsWith('/api/')) {
      setObjectUrl(src);
      setLoading(false);
      setError(null);
      return;
    }

    const loadSecureBlob = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = getStoredToken();
        if (!token) {
          throw new Error('Authentication required');
        }
        const res = await fetch(src, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        });
        if (!res.ok) {
          const errPayload = await res.json().catch(() => ({}));
          throw new Error((errPayload as { error?: string }).error || `Access denied (${res.status})`);
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setObjectUrl(createdUrl);
        } else {
          URL.revokeObjectURL(createdUrl);
        }
      } catch (err) {
        if (active) {
          setObjectUrl(null);
          setError((err as Error).message || 'Receipt unavailable');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSecureBlob();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  const clampZoom = (next: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));

  const applyZoom = (nextScale: number) => {
    const clamped = clampZoom(nextScale);
    setScale(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  const resetView = () => {
    setScale(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!zoomable) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(scale + delta);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!zoomable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    if (scale > 1) {
      setDragging(true);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!zoomable || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragOrigin.current.moved = true;
    }
    if (scale > 1) {
      setPan({
        x: dragOrigin.current.panX + dx,
        y: dragOrigin.current.panY + dy,
      });
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!zoomable || !dragOrigin.current) return;
    const moved = dragOrigin.current.moved;
    dragOrigin.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // Single click toggles 1x <-> 2.5x zoom for quick inspection
    if (!moved) {
      if (scale > 1) {
        applyZoom(1);
      } else {
        applyZoom(2.5);
      }
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-100 text-neutral-400 p-2 text-center">
        <Lock className={compact ? 'w-4 h-4 animate-pulse' : 'w-5 h-5 animate-pulse mb-1.5'} />
        {!compact && <span className="text-[11px] font-medium">Decrypting secure receipt...</span>}
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-red-50 text-red-700 p-2 text-center">
        <ShieldAlert className={compact ? 'w-4 h-4' : 'w-5 h-5 mb-1.5'} />
        {!compact && <span className="text-[11px] font-medium">{error || 'Unable to load receipt'}</span>}
      </div>
    );
  }

  if (!zoomable) {
    return <img src={objectUrl} alt={alt} className={className} />;
  }

  return (
    <div className="flex flex-col bg-neutral-900 select-none">
      {/* Zoom & Inspection Controls */}
      <div className="px-3 py-2 bg-neutral-900 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-200">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={scale <= MIN_ZOOM}
            onClick={() => applyZoom(scale - 0.5)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <span className="font-mono text-[11px] tabular-nums text-neutral-300 w-12 text-center">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            disabled={scale >= MAX_ZOOM}
            onClick={() => applyZoom(scale + 0.5)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <div className="hidden sm:flex items-center gap-1 ml-1">
            {[1, 2, 3].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyZoom(preset)}
                className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer whitespace-nowrap ${
                  Math.abs(scale - preset) < 0.05
                    ? 'bg-[#EA580C] text-white font-semibold'
                    : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                }`}
              >
                {preset}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden md:inline text-[11px] text-neutral-400 mr-1">
            {scale > 1 ? 'Drag to pan · Click to reset' : 'Click or scroll to zoom'}
          </span>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] font-medium text-neutral-200 cursor-pointer whitespace-nowrap shrink-0"
            title="Rotate 90 degrees"
          >
            <RotateCw className="w-3 h-3" />
            Rotate
          </button>
          <button
            type="button"
            disabled={scale === 1 && rotation === 0 && pan.x === 0 && pan.y === 0}
            onClick={resetView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] font-medium text-neutral-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            title="Reset zoom and rotation"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Zoom/Pan Canvas */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ touchAction: scale > 1 ? 'none' : 'pan-y' }}
        className={`relative overflow-hidden bg-neutral-950 flex items-center justify-center ${viewportClassName} ${
          scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        <img
          src={objectUrl}
          alt={alt}
          draggable={false}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale}) rotate(${rotation}deg)`,
          }}
          className={`max-w-full max-h-full object-contain ${
            dragging ? '' : 'transition-transform duration-150 ease-out'
          }`}
        />
      </div>
    </div>
  );
}
