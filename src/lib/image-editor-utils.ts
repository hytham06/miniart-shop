/**
 * Client-side canvas utilities for transparent PNG auto-trimming,
 * safe CORS image loading, and lossless PNG File export.
 */

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    // Enable CORS for external URLs (e.g. Supabase Storage) so canvas reads never taint.
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for editing'));
    img.src = src;
  });
}

/**
 * Automatically trims empty transparent padding around the non-transparent subject,
 * leaving a neat margin (default ~5% of the subject's largest dimension) so artworks
 * and keychains appear centered and large on the 3D gallery rail.
 */
export function trimTransparentCanvas(
  sourceCanvas: HTMLCanvasElement,
  marginRatio = 0.05,
  alphaThreshold = 12
): HTMLCanvasElement {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  if (width <= 0 || height <= 0) return sourceCanvas;

  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    // Tainted canvas fallback: return original canvas untouched.
    return sourceCanvas;
  }

  const data = imageData.data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let hasTransparency = false;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const alpha = data[rowOffset + x * 4 + 3];
      if (alpha <= alphaThreshold) {
        hasTransparency = true;
      } else {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // If no transparent border exists or image is completely transparent, keep as-is.
  if (!hasTransparency || maxX < minX || maxY < minY) {
    return sourceCanvas;
  }

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const safeRatio = Math.max(0.05, marginRatio);
  const pad = Math.max(16, Math.round(Math.max(contentW, contentH) * safeRatio));

  const outW = contentW + pad * 2;
  const outH = contentH + pad * 2;

  const trimmed = document.createElement('canvas');
  trimmed.width = outW;
  trimmed.height = outH;

  const outCtx = trimmed.getContext('2d');
  if (!outCtx) return sourceCanvas;

  outCtx.clearRect(0, 0, outW, outH);
  outCtx.drawImage(sourceCanvas, minX, minY, contentW, contentH, pad, pad, contentW, contentH);
  return trimmed;
}

/**
 * Loads a PNG Blob (e.g. from @imgly/background-removal), auto-trims transparent
 * margins with ~5% padding, and returns a clean lossless PNG Blob.
 */
export async function trimTransparentBlob(blob: Blob, marginRatio = 0.05): Promise<Blob> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0);

    const trimmed = trimTransparentCanvas(canvas, marginRatio);
    const outBlob = await new Promise<Blob | null>((resolve) =>
      trimmed.toBlob((b) => resolve(b), 'image/png', 1)
    );
    return outBlob ?? blob;
  } catch {
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export type EdgeProtectMode = 'canvas' | 'wood' | 'keychain' | 'necklace';

/**
 * Gently recovers clipped high-contrast edges, corners, wood contours, and thin
 * chains/cords adjacent to the cutout boundary by comparing against the original
 * image while keeping the outer background transparent.
 */
export function protectCutoutEdgesOnCanvas(
  workCanvas: HTMLCanvasElement,
  origCanvas: HTMLCanvasElement,
  mode: EdgeProtectMode = 'canvas'
): boolean {
  const width = workCanvas.width;
  const height = workCanvas.height;
  if (width <= 0 || height <= 0 || origCanvas.width !== width || origCanvas.height !== height) {
    return false;
  }

  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  const oCtx = origCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx || !oCtx) return false;

  let workImg: ImageData;
  let origImg: ImageData;
  try {
    workImg = wCtx.getImageData(0, 0, width, height);
    origImg = oCtx.getImageData(0, 0, width, height);
  } catch {
    return false;
  }

  const wData = workImg.data;
  const oData = origImg.data;

  // 1. Estimate background RGB from transparent outer border pixels
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCount = 0;
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 64));

  for (let x = 0; x < width; x += stepX) {
    for (const y of [0, 1, height - 2, height - 1]) {
      const idx = (Math.max(0, Math.min(height - 1, y)) * width + x) * 4;
      if (wData[idx + 3] < 20) {
        bgR += oData[idx];
        bgG += oData[idx + 1];
        bgB += oData[idx + 2];
        bgCount++;
      }
    }
  }
  for (let y = 0; y < height; y += stepY) {
    for (const x of [0, 1, width - 2, width - 1]) {
      const idx = (y * width + Math.max(0, Math.min(width - 1, x))) * 4;
      if (wData[idx + 3] < 20) {
        bgR += oData[idx];
        bgG += oData[idx + 1];
        bgB += oData[idx + 2];
        bgCount++;
      }
    }
  }

  if (bgCount === 0) return false;
  bgR /= bgCount;
  bgG /= bgCount;
  bgB /= bgCount;

  // Mode-tuned boundary passes & color-distance thresholds
  const passes = mode === 'keychain' || mode === 'necklace' ? 4 : 2;
  const bgDistThreshold = mode === 'wood' ? 32 : mode === 'canvas' ? 36 : 34;
  const hardenThreshold = mode === 'canvas' || mode === 'wood' ? 135 : 155;

  // 2. Harden soft feathered foreground edges so canvas borders & wood tones stay crisp
  for (let i = 0; i < wData.length; i += 4) {
    const a = wData[i + 3];
    if (a >= hardenThreshold && a < 255) {
      wData[i] = oData[i];
      wData[i + 1] = oData[i + 1];
      wData[i + 2] = oData[i + 2];
      wData[i + 3] = 255;
    }
  }

  // 3. Connected boundary dilation that ONLY restores pixels clearly distinct from background
  const totalPixels = width * height;
  const nextAlpha = new Uint8Array(totalPixels);

  for (let pass = 0; pass < passes; pass++) {
    for (let p = 0; p < totalPixels; p++) {
      nextAlpha[p] = wData[p * 4 + 3];
    }

    let recovered = 0;
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = row + x;
        if (wData[p * 4 + 3] >= 180) continue;

        // Check 8-connected neighbors for solid foreground
        const hasFgNeighbor =
          wData[(p - 1) * 4 + 3] >= 180 ||
          wData[(p + 1) * 4 + 3] >= 180 ||
          wData[(p - width) * 4 + 3] >= 180 ||
          wData[(p + width) * 4 + 3] >= 180 ||
          wData[(p - width - 1) * 4 + 3] >= 180 ||
          wData[(p - width + 1) * 4 + 3] >= 180 ||
          wData[(p + width - 1) * 4 + 3] >= 180 ||
          wData[(p + width + 1) * 4 + 3] >= 180;

        if (!hasFgNeighbor) continue;

        const idx = p * 4;
        const dr = oData[idx] - bgR;
        const dg = oData[idx + 1] - bgG;
        const db = oData[idx + 2] - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);

        if (dist >= bgDistThreshold) {
          wData[idx] = oData[idx];
          wData[idx + 1] = oData[idx + 1];
          wData[idx + 2] = oData[idx + 2];
          nextAlpha[p] = dist >= bgDistThreshold + 18 ? 255 : Math.max(wData[idx + 3], 220);
          recovered++;
        }
      }
    }

    for (let p = 0; p < totalPixels; p++) {
      wData[p * 4 + 3] = nextAlpha[p];
    }
    if (recovered === 0) break;
  }

  wCtx.putImageData(workImg, 0, 0);
  return true;
}

/**
 * Applies protectCutoutEdgesOnCanvas to a cutout PNG Blob using its original source File/Blob.
 */
export async function protectCutoutBlob(
  cutoutBlob: Blob,
  originalBlob: Blob,
  mode: EdgeProtectMode = 'canvas'
): Promise<Blob> {
  const cutUrl = URL.createObjectURL(cutoutBlob);
  const origUrl = URL.createObjectURL(originalBlob);
  try {
    const [cutImg, origImg] = await Promise.all([
      loadImageElement(cutUrl),
      loadImageElement(origUrl),
    ]);
    const w = cutImg.naturalWidth || cutImg.width;
    const h = cutImg.naturalHeight || cutImg.height;
    if (w <= 0 || h <= 0) return cutoutBlob;

    const workCanvas = document.createElement('canvas');
    workCanvas.width = w;
    workCanvas.height = h;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) return cutoutBlob;
    wCtx.drawImage(cutImg, 0, 0, w, h);

    const origCanvas = document.createElement('canvas');
    origCanvas.width = w;
    origCanvas.height = h;
    const oCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    if (!oCtx) return cutoutBlob;
    oCtx.drawImage(origImg, 0, 0, w, h);

    protectCutoutEdgesOnCanvas(workCanvas, origCanvas, mode);

    const outBlob = await new Promise<Blob | null>((resolve) =>
      workCanvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    return outBlob ?? cutoutBlob;
  } catch {
    return cutoutBlob;
  } finally {
    URL.revokeObjectURL(cutUrl);
    URL.revokeObjectURL(origUrl);
  }
}

/**
 * Exports a canvas to a clean PNG File (optionally auto-trimming transparent margins).
 */
export async function canvasToPngFile(
  sourceCanvas: HTMLCanvasElement,
  fileNameBase: string,
  autoTrim = true,
  marginRatio = 0.05
): Promise<File> {
  const finalCanvas = autoTrim ? trimTransparentCanvas(sourceCanvas, marginRatio) : sourceCanvas;
  const blob = await new Promise<Blob | null>((resolve) =>
    finalCanvas.toBlob((b) => resolve(b), 'image/png', 1)
  );
  if (!blob) {
    throw new Error('Failed to export edited PNG image');
  }
  const safeBase = fileNameBase.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-') || 'product';
  return new File([blob], `${safeBase}-edited.png`, { type: 'image/png' });
}
