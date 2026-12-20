'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Eraser,
  Eye,
  Loader2,
  Paintbrush,
  RotateCcw,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import {
  canvasToPngFile,
  loadImageElement,
  protectCutoutEdgesOnCanvas,
} from '@/lib/image-editor-utils';

export type RemovalMode = 'canvas' | 'wood' | 'keychain' | 'necklace';

type ToolMode = 'crop' | 'erase' | 'restore';
type AspectPreset = 'free' | '1:1' | '4:5';
type CropHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'new';

interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface HistorySnapshot {
  work: ImageData;
  orig: ImageData;
}

interface ProductImageEditorModalProps {
  isOpen: boolean;
  workingSrc: string;
  originalSrc: string;
  fileNameBase: string;
  locale: 'ar' | 'en';
  removalMode?: RemovalMode;
  onClose: () => void;
  onSave: (editedFile: File) => Promise<void> | void;
}

const MODE_HINTS: Record<RemovalMode, { ar: string; en: string; padding: number }> = {
  canvas: {
    ar: 'وضع لوحات الكانفس: حافظ على اللوحة وإطارها الخارجي — يمكنك استخدام «استرجاع» لإعادة أي حافة مقصوصة أو «إبقاء الإطار فقط».',
    en: 'Canvas mode: keep the artwork and outer frame intact — use Restore Brush for clipped edges or Crop Rectangle.',
    padding: 0.05,
  },
  wood: {
    ar: 'وضع الخشب: حافظ على شكل القطعة الخشبية وألوانها الطبيعية مع قص تلقائي للهوامش الشفافة.',
    en: 'Wood mode: preserve the wood silhouette and natural grain with free crop and soft erase/restore brushes.',
    padding: 0.06,
  },
  keychain: {
    ar: 'تنظيف الحبل/الستاند: استخدم الممحاة الدقيقة لمسح الستاند أو اليد مع إبقاء الميدالية والحلقة/الحبل.',
    en: 'Keychain cleanup: use the fine Erase Brush to remove stands or hands while keeping the charm and ring/cord.',
    padding: 0.06,
  },
  necklace: {
    ar: 'استخدم الممحاة لمسح الرقبة أو الستاند مع إبقاء السنسال والحبل.',
    en: 'Necklace cleanup: use the fine Erase Brush to remove the neck or display bust while keeping the pendant and chain.',
    padding: 0.06,
  },
};

const MAX_CANVAS_EDGE = 1600;
const MAX_HISTORY = 15;
const MIN_CROP_NORM = 0.06;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function getAspectNumber(preset: AspectPreset): number | null {
  if (preset === '1:1') return 1;
  if (preset === '4:5') return 4 / 5;
  return null;
}

export function ProductImageEditorModal({
  isOpen,
  workingSrc,
  originalSrc,
  fileNameBase,
  locale,
  removalMode = 'canvas',
  onClose,
  onSave,
}: ProductImageEditorModalProps) {
  const [tool, setTool] = useState<ToolMode>('crop');
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('free');
  const [brushSize, setBrushSize] = useState(36);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [canvasDims, setCanvasDims] = useState({ width: 1, height: 1 });
  const [cropRect, setCropRect] = useState<NormalizedRect>({ x: 0, y: 0, w: 1, h: 1 });
  const [cropDirty, setCropDirty] = useState(false);
  const [historyLen, setHistoryLen] = useState(0);
  const [ghostOriginal, setGhostOriginal] = useState(false);
  const [edgesProtected, setEdgesProtected] = useState(false);

  // Brush cursor indicator (relative to displayed canvas box in CSS px)
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; radiusPx: number } | null>(
    null
  );

  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stampCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialSnapshotRef = useRef<HistorySnapshot | null>(null);
  const historyRef = useRef<HistorySnapshot[]>([]);

  // Active pointer interaction refs
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const cropDragRef = useRef<{
    handle: CropHandle;
    startNormX: number;
    startNormY: number;
    startRect: NormalizedRect;
  } | null>(null);

  const renderDisplay = useCallback(
    (showGhost: boolean = ghostOriginal) => {
      const display = displayCanvasRef.current;
      const work = workCanvasRef.current;
      const orig = origCanvasRef.current;
      if (!display || !work) return;
      if (display.width !== work.width || display.height !== work.height) {
        display.width = work.width;
        display.height = work.height;
      }
      const ctx = display.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, display.width, display.height);
      // Optional ~30% Ghost Original guide behind the cutout (visual only, never exported)
      if (showGhost && orig && orig.width === work.width && orig.height === work.height) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.drawImage(orig, 0, 0);
        ctx.restore();
      }
      ctx.drawImage(work, 0, 0);
    },
    [ghostOriginal]
  );

  useEffect(() => {
    renderDisplay(ghostOriginal);
  }, [ghostOriginal, renderDisplay]);

  const captureSnapshot = useCallback((): HistorySnapshot | null => {
    const work = workCanvasRef.current;
    const orig = origCanvasRef.current;
    if (!work || !orig) return null;
    const wCtx = work.getContext('2d', { willReadFrequently: true });
    const oCtx = orig.getContext('2d', { willReadFrequently: true });
    if (!wCtx || !oCtx) return null;
    return {
      work: wCtx.getImageData(0, 0, work.width, work.height),
      orig: oCtx.getImageData(0, 0, orig.width, orig.height),
    };
  }, []);

  const pushHistory = useCallback(() => {
    const snap = captureSnapshot();
    if (!snap) return;
    historyRef.current = [...historyRef.current.slice(-(MAX_HISTORY - 1)), snap];
    setHistoryLen(historyRef.current.length);
  }, [captureSnapshot]);

  const restoreSnapshot = useCallback(
    (snap: HistorySnapshot) => {
      const work = workCanvasRef.current;
      const orig = origCanvasRef.current;
      if (!work || !orig) return;

      work.width = snap.work.width;
      work.height = snap.work.height;
      orig.width = snap.orig.width;
      orig.height = snap.orig.height;

      const wCtx = work.getContext('2d', { willReadFrequently: true });
      const oCtx = orig.getContext('2d', { willReadFrequently: true });
      wCtx?.putImageData(snap.work, 0, 0);
      oCtx?.putImageData(snap.orig, 0, 0);

      setCanvasDims({ width: work.width, height: work.height });
      setCropRect({ x: 0, y: 0, w: 1, h: 1 });
      setCropDirty(false);
      renderDisplay();
    },
    [renderDisplay]
  );

  // Initialize canvases whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      setLoadError(null);
      setSaveError(null);
      if (removalMode === 'keychain' || removalMode === 'necklace') {
        setTool('erase');
        setAspectPreset('free');
        setBrushSize(removalMode === 'necklace' ? 18 : 22);
      } else if (removalMode === 'canvas') {
        setTool('crop');
        setAspectPreset('1:1');
        setBrushSize(32);
      } else {
        setTool('crop');
        setAspectPreset('free');
        setBrushSize(30);
      }
      setCropRect({ x: 0, y: 0, w: 1, h: 1 });
      setCropDirty(false);
      setGhostOriginal(false);
      setEdgesProtected(false);
      historyRef.current = [];
      setHistoryLen(0);

      try {
        const [workImg, origImg] = await Promise.all([
          loadImageElement(workingSrc),
          loadImageElement(originalSrc || workingSrc).catch(() => loadImageElement(workingSrc)),
        ]);
        if (cancelled) return;

        // Normalize dimensions to original image aspect ratio, capped at MAX_CANVAS_EDGE
        const baseW = origImg.naturalWidth || workImg.naturalWidth || 800;
        const baseH = origImg.naturalHeight || workImg.naturalHeight || 800;
        const scale = Math.min(1, MAX_CANVAS_EDGE / Math.max(baseW, baseH));
        const targetW = Math.max(1, Math.round(baseW * scale));
        const targetH = Math.max(1, Math.round(baseH * scale));

        const origCanvas = document.createElement('canvas');
        origCanvas.width = targetW;
        origCanvas.height = targetH;
        const oCtx = origCanvas.getContext('2d', { willReadFrequently: true });
        if (!oCtx) throw new Error('Canvas unavailable');
        oCtx.drawImage(origImg, 0, 0, targetW, targetH);

        const workCanvas = document.createElement('canvas');
        workCanvas.width = targetW;
        workCanvas.height = targetH;
        const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (!wCtx) throw new Error('Canvas unavailable');

        // Draw working image aligned cleanly into canvas
        // If workingSrc was previously auto-trimmed with different aspect ratio, fit centered;
        // otherwise draw 1:1 matching originalSrc so Restore brush aligns pixel-for-pixel.
        const workRatio = (workImg.naturalWidth || 1) / (workImg.naturalHeight || 1);
        const origRatio = baseW / baseH;
        if (Math.abs(workRatio - origRatio) < 0.03) {
          wCtx.drawImage(workImg, 0, 0, targetW, targetH);
        } else {
          // Working image was already cropped/trimmed relative to original; fit to working image dimensions
          const wScale = Math.min(
            1,
            MAX_CANVAS_EDGE / Math.max(workImg.naturalWidth || 1, workImg.naturalHeight || 1)
          );
          const fitW = Math.max(1, Math.round((workImg.naturalWidth || targetW) * wScale));
          const fitH = Math.max(1, Math.round((workImg.naturalHeight || targetH) * wScale));
          workCanvas.width = fitW;
          workCanvas.height = fitH;
          origCanvas.width = fitW;
          origCanvas.height = fitH;
          wCtx.clearRect(0, 0, fitW, fitH);
          wCtx.drawImage(workImg, 0, 0, fitW, fitH);
          oCtx.clearRect(0, 0, fitW, fitH);
          oCtx.drawImage(origImg, 0, 0, fitW, fitH);
        }

        workCanvasRef.current = workCanvas;
        origCanvasRef.current = origCanvas;
        if (!stampCanvasRef.current) {
          stampCanvasRef.current = document.createElement('canvas');
        }

        setCanvasDims({ width: workCanvas.width, height: workCanvas.height });

        const initialSnap: HistorySnapshot = {
          work: wCtx.getImageData(0, 0, workCanvas.width, workCanvas.height),
          orig: oCtx.getImageData(0, 0, origCanvas.width, origCanvas.height),
        };
        initialSnapshotRef.current = initialSnap;
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : locale === 'ar'
                ? 'تعذر تحميل الصورة للتعديل.'
                : 'Could not load image for editing.'
          );
          setLoading(false);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [isOpen, workingSrc, originalSrc, locale]);

  // Draw display canvas once loading finishes or dimensions change
  useEffect(() => {
    if (!loading && !loadError && isOpen) {
      renderDisplay();
    }
  }, [loading, loadError, isOpen, canvasDims, renderDisplay]);

  // Adjust crop rect immediately when user selects an aspect ratio preset
  const handleSelectAspect = (nextPreset: AspectPreset) => {
    setAspectPreset(nextPreset);
    const ratio = getAspectNumber(nextPreset);
    if (!ratio) return;

    const imgRatio = canvasDims.width / Math.max(1, canvasDims.height);
    // Desired normalized w / h must satisfy (w * imgW) / (h * imgH) = ratio => w / h = ratio / imgRatio
    const normRatio = ratio / imgRatio;
    let newW = 0.86;
    let newH = newW / normRatio;
    if (newH > 0.86) {
      newH = 0.86;
      newW = newH * normRatio;
    }
    setCropRect({
      x: (1 - newW) / 2,
      y: (1 - newH) / 2,
      w: newW,
      h: newH,
    });
    setCropDirty(true);
  };

  // Apply crop rectangle to BOTH workCanvas and origCanvas
  const applyCropRect = useCallback(
    (rect: NormalizedRect, saveToHistory = true) => {
      const work = workCanvasRef.current;
      const orig = origCanvasRef.current;
      if (!work || !orig) return;

      const sx = Math.round(clamp(rect.x, 0, 1) * work.width);
      const sy = Math.round(clamp(rect.y, 0, 1) * work.height);
      const sw = Math.max(8, Math.round(clamp(rect.w, MIN_CROP_NORM, 1) * work.width));
      const sh = Math.max(8, Math.round(clamp(rect.h, MIN_CROP_NORM, 1) * work.height));
      const clampedW = Math.min(sw, work.width - sx);
      const clampedH = Math.min(sh, work.height - sy);
      if (clampedW < 8 || clampedH < 8) return;

      if (saveToHistory) {
        pushHistory();
      }

      const nextWork = document.createElement('canvas');
      nextWork.width = clampedW;
      nextWork.height = clampedH;
      nextWork.getContext('2d')?.drawImage(work, sx, sy, clampedW, clampedH, 0, 0, clampedW, clampedH);

      const nextOrig = document.createElement('canvas');
      nextOrig.width = clampedW;
      nextOrig.height = clampedH;
      nextOrig.getContext('2d')?.drawImage(orig, sx, sy, clampedW, clampedH, 0, 0, clampedW, clampedH);

      workCanvasRef.current = nextWork;
      origCanvasRef.current = nextOrig;
      setCanvasDims({ width: clampedW, height: clampedH });
      setCropRect({ x: 0, y: 0, w: 1, h: 1 });
      setCropDirty(false);
      renderDisplay();
    },
    [pushHistory, renderDisplay]
  );

  // Brush stroke stamp at a canvas coordinate (cx, cy)
  const applyBrushAt = useCallback(
    (cx: number, cy: number, mode: 'erase' | 'restore') => {
      const work = workCanvasRef.current;
      const orig = origCanvasRef.current;
      if (!work || !orig) return;
      const wCtx = work.getContext('2d');
      if (!wCtx) return;

      // Scale brush radius cleanly relative to canvas longest edge (reference 1000px)
      const scaleFactor = Math.max(work.width, work.height) / 1000;
      const radius = Math.max(3, (brushSize / 2) * scaleFactor);

      if (mode === 'erase') {
        wCtx.save();
        wCtx.globalCompositeOperation = 'destination-out';
        const grad = wCtx.createRadialGradient(cx, cy, radius * 0.78, cx, cy, radius);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        wCtx.fillStyle = grad;
        wCtx.beginPath();
        wCtx.arc(cx, cy, radius, 0, Math.PI * 2);
        wCtx.fill();
        wCtx.restore();
      } else {
        // Restore pixels from originalCanvas inside circular soft brush mask
        const size = Math.ceil(radius * 2) + 2;
        const stamp = stampCanvasRef.current || document.createElement('canvas');
        stampCanvasRef.current = stamp;
        if (stamp.width !== size || stamp.height !== size) {
          stamp.width = size;
          stamp.height = size;
        }
        const sCtx = stamp.getContext('2d');
        if (!sCtx) return;

        const half = size / 2;
        const srcX = cx - half;
        const srcY = cy - half;

        sCtx.clearRect(0, 0, size, size);
        sCtx.globalCompositeOperation = 'source-over';
        const grad = sCtx.createRadialGradient(half, half, radius * 0.78, half, half, radius);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        sCtx.fillStyle = grad;
        sCtx.beginPath();
        sCtx.arc(half, half, radius, 0, Math.PI * 2);
        sCtx.fill();

        sCtx.globalCompositeOperation = 'source-in';
        sCtx.drawImage(orig, srcX, srcY, size, size, 0, 0, size, size);

        wCtx.save();
        wCtx.globalCompositeOperation = 'source-over';
        wCtx.drawImage(stamp, srcX, srcY);
        wCtx.restore();
      }
    },
    [brushSize]
  );

  const drawInterpolatedStroke = useCallback(
    (from: { x: number; y: number }, to: { x: number; y: number }, mode: 'erase' | 'restore') => {
      const work = workCanvasRef.current;
      if (!work) return;
      const scaleFactor = Math.max(work.width, work.height) / 1000;
      const radius = Math.max(3, (brushSize / 2) * scaleFactor);
      const step = Math.max(2, radius * 0.3);

      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / step));

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        applyBrushAt(from.x + dx * t, from.y + dy * t, mode);
      }
      renderDisplay();
    },
    [applyBrushAt, brushSize, renderDisplay]
  );

  const getPointerMetrics = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cssX = e.clientX - rect.left;
    const cssY = e.clientY - rect.top;
    const normX = clamp(cssX / rect.width, 0, 1);
    const normY = clamp(cssY / rect.height, 0, 1);
    const canvasX = normX * canvas.width;
    const canvasY = normY * canvas.height;

    const scaleFactor = Math.max(canvas.width, canvas.height) / 1000;
    const brushRadiusCanvas = Math.max(3, (brushSize / 2) * scaleFactor);
    const radiusPx = brushRadiusCanvas * (rect.width / canvas.width);

    return { cssX, cssY, normX, normY, canvasX, canvasY, radiusPx };
  };

  // Detect whether pointer grabbed a crop corner handle or inside box
  const detectCropHandle = (normX: number, normY: number, rect: NormalizedRect): CropHandle => {
    const hitTol = 0.055;
    const nearLeft = Math.abs(normX - rect.x) <= hitTol;
    const nearRight = Math.abs(normX - (rect.x + rect.w)) <= hitTol;
    const nearTop = Math.abs(normY - rect.y) <= hitTol;
    const nearBottom = Math.abs(normY - (rect.y + rect.h)) <= hitTol;

    if (nearLeft && nearTop) return 'nw';
    if (nearRight && nearTop) return 'ne';
    if (nearLeft && nearBottom) return 'sw';
    if (nearRight && nearBottom) return 'se';
    if (
      normX >= rect.x &&
      normX <= rect.x + rect.w &&
      normY >= rect.y &&
      normY <= rect.y + rect.h
    ) {
      return 'move';
    }
    return 'new';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || loadError || saving) return;
    const m = getPointerMetrics(e);
    if (!m) return;

    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'crop') {
      const handle = detectCropHandle(m.normX, m.normY, cropRect);
      cropDragRef.current = {
        handle,
        startNormX: m.normX,
        startNormY: m.normY,
        startRect: { ...cropRect },
      };
      if (handle === 'new') {
        setCropRect({ x: m.normX, y: m.normY, w: 0.01, h: 0.01 });
        setCropDirty(true);
      }
      return;
    }

    // Erase or Restore brush
    pushHistory();
    isDrawingRef.current = true;
    lastPointRef.current = { x: m.canvasX, y: m.canvasY };
    applyBrushAt(m.canvasX, m.canvasY, tool);
    renderDisplay();
    setCursorPos({ x: m.cssX, y: m.cssY, radiusPx: m.radiusPx });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || loadError) return;
    const m = getPointerMetrics(e);
    if (!m) return;

    if (tool !== 'crop') {
      setCursorPos({ x: m.cssX, y: m.cssY, radiusPx: m.radiusPx });
    } else {
      setCursorPos(null);
    }

    if (tool === 'crop' && cropDragRef.current) {
      const drag = cropDragRef.current;
      const ratio = getAspectNumber(aspectPreset);
      const imgRatio = canvasDims.width / Math.max(1, canvasDims.height);
      const normRatio = ratio ? ratio / imgRatio : null;

      if (drag.handle === 'move') {
        const dx = m.normX - drag.startNormX;
        const dy = m.normY - drag.startNormY;
        const nx = clamp(drag.startRect.x + dx, 0, 1 - drag.startRect.w);
        const ny = clamp(drag.startRect.y + dy, 0, 1 - drag.startRect.h);
        setCropRect({ ...drag.startRect, x: nx, y: ny });
        setCropDirty(true);
        return;
      }

      if (drag.handle === 'new') {
        const x1 = drag.startNormX;
        const y1 = drag.startNormY;
        let x2 = m.normX;
        let y2 = m.normY;

        if (normRatio) {
          const rawW = Math.abs(x2 - x1);
          const targetH = rawW / normRatio;
          y2 = y1 + (y2 >= y1 ? targetH : -targetH);
          y2 = clamp(y2, 0, 1);
          const actualH = Math.abs(y2 - y1);
          const actualW = actualH * normRatio;
          x2 = clamp(x1 + (x2 >= x1 ? actualW : -actualW), 0, 1);
        }

        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.max(MIN_CROP_NORM, Math.abs(x2 - x1));
        const rh = Math.max(MIN_CROP_NORM, Math.abs(y2 - y1));
        setCropRect({
          x: clamp(rx, 0, 1 - MIN_CROP_NORM),
          y: clamp(ry, 0, 1 - MIN_CROP_NORM),
          w: Math.min(rw, 1 - clamp(rx, 0, 1 - MIN_CROP_NORM)),
          h: Math.min(rh, 1 - clamp(ry, 0, 1 - MIN_CROP_NORM)),
        });
        setCropDirty(true);
        return;
      }

      // Corner handle resize
      const sr = drag.startRect;
      const anchorX = drag.handle === 'nw' || drag.handle === 'sw' ? sr.x + sr.w : sr.x;
      const anchorY = drag.handle === 'nw' || drag.handle === 'ne' ? sr.y + sr.h : sr.y;
      const dirX = drag.handle === 'nw' || drag.handle === 'sw' ? -1 : 1;
      const dirY = drag.handle === 'nw' || drag.handle === 'ne' ? -1 : 1;

      let w = Math.max(MIN_CROP_NORM, (m.normX - anchorX) * dirX);
      let h = Math.max(MIN_CROP_NORM, (m.normY - anchorY) * dirY);

      const maxW = dirX === 1 ? 1 - anchorX : anchorX;
      const maxH = dirY === 1 ? 1 - anchorY : anchorY;

      w = Math.min(w, maxW);
      h = Math.min(h, maxH);

      if (normRatio) {
        h = w / normRatio;
        if (h > maxH) {
          h = maxH;
          w = h * normRatio;
        }
        if (w > maxW) {
          w = maxW;
          h = w / normRatio;
        }
      }

      const nx = dirX === 1 ? anchorX : anchorX - w;
      const ny = dirY === 1 ? anchorY : anchorY - h;
      setCropRect({ x: clamp(nx, 0, 1), y: clamp(ny, 0, 1), w, h });
      setCropDirty(true);
      return;
    }

    if (isDrawingRef.current && lastPointRef.current && (tool === 'erase' || tool === 'restore')) {
      const nextPt = { x: m.canvasX, y: m.canvasY };
      drawInterpolatedStroke(lastPointRef.current, nextPt, tool);
      lastPointRef.current = nextPt;
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
    cropDragRef.current = null;
  };

  const handleUndo = () => {
    if (historyRef.current.length === 0) return;
    const prev = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    setHistoryLen(historyRef.current.length);
    restoreSnapshot(prev);
  };

  const handleReset = () => {
    if (!initialSnapshotRef.current) return;
    historyRef.current = [];
    setHistoryLen(0);
    setAspectPreset('free');
    setEdgesProtected(false);
    restoreSnapshot(initialSnapshotRef.current);
  };

  const handleProtectEdges = () => {
    const work = workCanvasRef.current;
    const orig = origCanvasRef.current;
    if (!work || !orig) return;
    pushHistory();
    const ok = protectCutoutEdgesOnCanvas(work, orig, removalMode);
    if (ok) {
      setEdgesProtected(true);
      renderDisplay(ghostOriginal);
    }
  };

  const handleCommitSave = async () => {
    const work = workCanvasRef.current;
    if (!work) return;
    setSaving(true);
    setSaveError(null);

    try {
      // If user adjusted a crop rectangle in Crop mode and clicked Save directly, apply it cleanly first.
      if (
        tool === 'crop' &&
        cropDirty &&
        (cropRect.x > 0.005 || cropRect.y > 0.005 || cropRect.w < 0.995 || cropRect.h < 0.995)
      ) {
        applyCropRect(cropRect, false);
      }

      const finalCanvas = workCanvasRef.current;
      if (!finalCanvas) throw new Error('Canvas unavailable');

      // Export trimmed lossless transparent PNG with mode-tuned padding
      const padRatio = MODE_HINTS[removalMode]?.padding ?? 0.05;
      const editedFile = await canvasToPngFile(finalCanvas, fileNameBase, true, padRatio);
      await onSave(editedFile);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : locale === 'ar'
            ? 'تعذر حفظ التعديلات، يرجى المحاولة مرة أخرى.'
            : 'Could not save edits, please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const hasSubCrop =
    cropRect.x > 0.005 || cropRect.y > 0.005 || cropRect.w < 0.995 || cropRect.h < 0.995;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={() => !saving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-black/15 bg-[#f7f7f5] shadow-2xl dark:border-white/15 dark:bg-[#121215]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#686E4E]/15 px-4 py-3 dark:border-white/10 sm:px-5">
          <div>
            <h3 className="text-sm font-black text-[#686E4E] dark:text-[#F5F1EB]">
              {locale === 'ar' ? 'تعديل وقص صورة المنتج' : 'Edit & Crop Product Image'}
            </h3>
            <p className="mt-1 rounded-sm border border-[#D9A7B0]/50 bg-[#D9A7B0]/15 px-2.5 py-1 text-[11px] font-semibold text-[#3B402B] dark:border-[#D9A7B0]/30 dark:bg-[#D9A7B0]/10 dark:text-[#F5F1EB]">
              {locale === 'ar' ? MODE_HINTS[removalMode].ar : MODE_HINTS[removalMode].en}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/15 hover:border-[#121214] disabled:opacity-50 dark:border-white/15 dark:hover:border-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-black/10 bg-white px-4 py-2.5 dark:border-white/10 dark:bg-[#18181c] sm:px-5">
          {/* Primary Tool Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('crop')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-xs font-bold transition-colors ${
                tool === 'crop'
                  ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                  : 'border-black/15 text-neutral-700 hover:border-[#121214] dark:border-white/15 dark:text-neutral-200'
              }`}
            >
              <Crop className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'قص (Crop)' : 'Crop'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('erase')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-xs font-bold transition-colors ${
                tool === 'erase'
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-black/15 text-neutral-700 hover:border-red-500 dark:border-white/15 dark:text-neutral-200'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'ممحاة (Erase)' : 'Erase Brush'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('restore')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-xs font-bold transition-colors ${
                tool === 'restore'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : removalMode === 'canvas'
                    ? 'border-emerald-600/60 bg-emerald-600/10 text-emerald-800 hover:border-emerald-600 dark:text-emerald-300'
                    : 'border-black/15 text-neutral-700 hover:border-emerald-500 dark:border-white/15 dark:text-neutral-200'
              }`}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'استرجاع (Restore)' : 'Restore Brush'}</span>
            </button>
          </div>

          {/* Smart Assist & History Controls (Universal across all 4 categories) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => setGhostOriginal((prev) => !prev)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                ghostOriginal
                  ? 'border-[#686E4E] bg-[#686E4E] text-[#F5F1EB] dark:border-[#D9A7B0] dark:bg-[#D9A7B0] dark:text-[#161813]'
                  : 'border-[#686E4E]/30 bg-[#FBF9F5] text-[#686E4E] hover:border-[#686E4E] dark:border-white/15 dark:bg-[#18181c] dark:text-[#F5F1EB]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>
                {locale === 'ar' ? 'إظهار الأصل بشفافية' : 'Ghost Original'}
              </span>
            </button>

            <button
              type="button"
              disabled={saving || loading}
              onClick={handleProtectEdges}
              className={`inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                edgesProtected
                  ? 'border-emerald-600 bg-emerald-600/15 text-emerald-800 dark:text-emerald-300'
                  : 'border-[#D9A7B0] bg-[#D9A7B0]/20 text-[#686E4E] hover:bg-[#D9A7B0]/35 dark:text-[#F5F1EB]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {locale === 'ar' ? 'حماية الحواف والتفاصيل' : 'Protect Edges'}
              </span>
            </button>

            <button
              type="button"
              disabled={historyLen === 0 || saving}
              onClick={handleUndo}
              className="inline-flex h-8 items-center gap-1 rounded-sm border border-black/15 px-2.5 text-[11px] font-bold hover:border-[#121214] disabled:opacity-40 dark:border-white/15 dark:hover:border-white"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'تراجع' : 'Undo'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="inline-flex h-8 items-center gap-1 rounded-sm border border-black/15 px-2.5 text-[11px] font-bold hover:border-[#121214] disabled:opacity-40 dark:border-white/15 dark:hover:border-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'إعادة تعيين' : 'Reset'}</span>
            </button>
          </div>
        </div>

        {/* Contextual Sub-Bar (Aspect Presets OR Brush Size) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-[#f7f7f5] px-4 py-2 text-xs dark:border-white/10 dark:bg-[#141417] sm:px-5">
          {tool === 'crop' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-neutral-500">
                  {locale === 'ar' ? 'نسبة القص:' : 'Aspect:'}
                </span>
                {(
                  [
                    { id: 'free', ar: 'حر', en: 'Free' },
                    { id: '1:1', ar: 'مربع 1:1', en: 'Square 1:1' },
                    { id: '4:5', ar: 'عمودي 4:5', en: 'Portrait 4:5' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectAspect(preset.id)}
                    className={`rounded-sm border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      aspectPreset === preset.id
                        ? 'border-[#686E4E] bg-[#686E4E] text-[#F5F1EB] dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/15 bg-white text-neutral-700 hover:border-[#686E4E] dark:border-white/15 dark:bg-[#18181c] dark:text-neutral-200'
                    }`}
                  >
                    {locale === 'ar' ? preset.ar : preset.en}
                  </button>
                ))}
                {removalMode === 'canvas' && (
                  <button
                    type="button"
                    onClick={() => {
                      setAspectPreset('free');
                      setCropRect({ x: 0.06, y: 0.06, w: 0.88, h: 0.88 });
                      setCropDirty(true);
                    }}
                    className="rounded-sm border border-[#D9A7B0] bg-[#D9A7B0]/20 px-2.5 py-1 text-[11px] font-bold text-[#686E4E] transition-colors hover:bg-[#D9A7B0]/35 dark:text-[#F5F1EB]"
                  >
                    {locale === 'ar' ? 'إبقاء الإطار فقط (Crop Rectangle)' : 'Keep Frame Only (Crop Rectangle)'}
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!hasSubCrop || saving}
                onClick={() => applyCropRect(cropRect, true)}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#121214] px-3 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#121214]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'تطبيق القص الآن' : 'Apply Crop'}</span>
              </button>
            </>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label htmlFor="editor-brush-size" className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300">
                  {locale === 'ar' ? 'حجم الفرشاة:' : 'Brush size:'}
                </label>
                <input
                  id="editor-brush-size"
                  type="range"
                  min={4}
                  max={120}
                  step={2}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="h-1.5 w-36 cursor-pointer accent-[#686E4E] dark:accent-[#D9A7B0] sm:w-48"
                />
                <span className="w-10 text-[11px] font-bold tabular-nums text-neutral-600 dark:text-neutral-300">
                  {brushSize}px
                </span>
              </div>

              <span className="text-[11px] text-neutral-500">
                {tool === 'erase'
                  ? locale === 'ar'
                    ? 'مرر الفرشاة لمسح الرقبة أو اليد أو أي بقايا خلفية'
                    : 'Paint over unwanted neck, hand, or background spots to erase'
                  : locale === 'ar'
                    ? 'مرر الفرشاة لاسترجاع أجزاء الإطار أو اللوحة من الصورة الأصلية'
                    : 'Paint back missing painting or frame areas from the original photo'}
              </span>
            </div>
          )}
        </div>

        {/* Interactive Canvas Workspace */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#e8e8e4] p-4 dark:bg-[#09090b] sm:p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-neutral-500">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="mt-2 text-xs font-bold">
                {locale === 'ar' ? 'جاري تجهيز المحرر...' : 'Loading image editor...'}
              </span>
            </div>
          ) : loadError ? (
            <div className="max-w-sm border border-red-500/30 bg-red-500/10 p-4 text-center text-xs font-semibold text-red-700 dark:text-red-300">
              {loadError}
            </div>
          ) : (
            <div
              className="checkerboard-bg relative inline-block select-none overflow-hidden border border-black/20 shadow-lg dark:border-white/20"
              style={{ touchAction: 'none' }}
            >
              <canvas
                ref={displayCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() => {
                  setCursorPos(null);
                  handlePointerUp();
                }}
                className={`block max-h-[52vh] max-w-full object-contain ${
                  tool === 'crop' ? 'cursor-crosshair' : 'cursor-none'
                }`}
                style={{ width: 'auto', height: 'auto', maxWidth: 'min(82vw, 760px)' }}
              />

              {/* Crop Selection Overlay */}
              {tool === 'crop' && (
                <div className="pointer-events-none absolute inset-0">
                  {/* Dimmed Outside Mask via 4-edge strips */}
                  <div
                    className="absolute inset-x-0 top-0 bg-black/50"
                    style={{ height: `${cropRect.y * 100}%` }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 bg-black/50"
                    style={{ height: `${Math.max(0, (1 - (cropRect.y + cropRect.h)) * 100)}%` }}
                  />
                  <div
                    className="absolute bg-black/50"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.h * 100}%`,
                      left: 0,
                      width: `${cropRect.x * 100}%`,
                    }}
                  />
                  <div
                    className="absolute bg-black/50"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.h * 100}%`,
                      left: `${(cropRect.x + cropRect.w) * 100}%`,
                      right: 0,
                    }}
                  />

                  {/* Active Crop Frame + Rule-of-Thirds + 4 Corner Handles */}
                  <div
                    className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
                    style={{
                      left: `${cropRect.x * 100}%`,
                      top: `${cropRect.y * 100}%`,
                      width: `${cropRect.w * 100}%`,
                      height: `${cropRect.h * 100}%`,
                    }}
                  >
                    {/* Rule of thirds */}
                    <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
                    <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
                    <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
                    <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />

                    {/* 4 Corner Handles */}
                    <span className="absolute -left-1.5 -top-1.5 h-3.5 w-3.5 border border-black bg-white" />
                    <span className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 border border-black bg-white" />
                    <span className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 border border-black bg-white" />
                    <span className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 border border-black bg-white" />
                  </div>
                </div>
              )}

              {/* Live Brush Cursor Ring */}
              {cursorPos && tool !== 'crop' && (
                <div
                  className={`pointer-events-none absolute rounded-full border-2 ${
                    tool === 'erase'
                      ? 'border-red-500 bg-red-500/15'
                      : 'border-emerald-500 bg-emerald-500/15'
                  }`}
                  style={{
                    left: `${cursorPos.x - cursorPos.radiusPx}px`,
                    top: `${cursorPos.y - cursorPos.radiusPx}px`,
                    width: `${cursorPos.radiusPx * 2}px`,
                    height: `${cursorPos.radiusPx * 2}px`,
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 bg-white px-4 py-3 dark:border-white/10 dark:bg-[#18181c] sm:px-5">
          <div className="text-[11px] text-neutral-500">
            {saveError ? (
              <span className="font-bold text-red-600 dark:text-red-400">{saveError}</span>
            ) : (
              <span>
                {locale === 'ar'
                  ? 'يتم قص الهوامش الشفافة الزائدة تلقائياً (~5%) وتصدير PNG شفاف جاهز للسكة.'
                  : 'Empty transparent margins are auto-trimmed (~5% padding) on save as a crisp PNG.'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-sm border border-black/15 px-4 py-2 text-xs font-bold hover:border-[#121214] disabled:opacity-50 dark:border-white/15 dark:hover:border-white"
            >
              {locale === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={loading || !!loadError || saving}
              onClick={handleCommitSave}
              className="inline-flex items-center gap-2 rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#121214]"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {locale === 'ar' ? 'جاري الحفظ والرفع...' : 'Saving & uploading...'}
                  </span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{locale === 'ar' ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
