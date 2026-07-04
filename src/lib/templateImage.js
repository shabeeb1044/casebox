import { BACKEND_URL } from "./api";

/** Resolve a stored template file_path to a loadable URL. */
export function getTemplateImageUrl(filePath) {
  if (!filePath) return null;
  if (filePath.startsWith("data:") || filePath.startsWith("blob:")) return filePath;
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) return filePath;
  const normalized = filePath.replace(/^\/+/, "");
  if (normalized.startsWith("api/")) return `${BACKEND_URL}/${normalized}`;
  return `${BACKEND_URL}/api/${normalized}`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image file"));
    img.src = src;
  });
}

/**
 * Validate an admin template PNG before upload.
 * Rejects solid mockups / photos; accepts frame overlays with transparency.
 */
export async function validateTemplatePng(file) {
  if (!file) return { ok: false, error: "No file selected." };
  if (file.type !== "image/png") {
    return {
      ok: false,
      error: "PNG only. Export as .png with a transparent background (not JPG or WebP).",
    };
  }
  if (file.size > 12 * 1024 * 1024) {
    return { ok: false, error: "File too large (max 12 MB)." };
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const width = img.naturalWidth;
    const height = img.naturalHeight;

    if (width < 200 || height < 400) {
      return {
        ok: false,
        error: `Image too small (${width}×${height} px). Use at least 360×720 px.`,
      };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);

    let transparentSamples = 0;
    let opaqueSamples = 0;
    let centerOpaque = 0;
    let centerTotal = 0;

    const cx = Math.floor(width / 2);
    const cy = Math.floor(height / 2);
    const innerR = Math.min(width, height) * 0.28;

    const stepX = Math.max(1, Math.floor(width / 40));
    const stepY = Math.max(1, Math.floor(height / 40));

    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const i = (y * width + x) * 4;
        const alpha = data[i + 3];
        if (alpha < 128) transparentSamples += 1;
        else opaqueSamples += 1;

        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= innerR * innerR) {
          centerTotal += 1;
          if (alpha > 128) centerOpaque += 1;
        }
      }
    }

    const totalSamples = transparentSamples + opaqueSamples || 1;
    const transparentRatio = transparentSamples / totalSamples;
    const centerFillRatio = centerTotal ? centerOpaque / centerTotal : 1;

    if (transparentRatio < 0.08) {
      return {
        ok: false,
        error:
          "This PNG has almost no transparency. Use a flat frame overlay on a transparent background — not a studio mockup or photo.",
      };
    }

    if (centerFillRatio > 0.65) {
      return {
        ok: false,
        error:
          "The center of this image is solid. Templates need a hollow center (only the case border/frame visible) so customer artwork shows through.",
      };
    }

    const warnings = [];
    const aspect = width / height;
    if (aspect < 0.42 || aspect > 0.58) {
      warnings.push(`Unusual aspect ratio (${width}×${height}). Phone templates are usually ~9:19 portrait.`);
    }

    return { ok: true, width, height, warnings };
  } catch {
    return { ok: false, error: "Could not read PNG. Try re-exporting from your editor." };
  } finally {
    URL.revokeObjectURL(url);
  }
}
