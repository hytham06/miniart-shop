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
  const pad = Math.max(4, Math.round(Math.max(contentW, contentH) * marginRatio));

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
