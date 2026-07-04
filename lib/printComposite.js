const path = require("path");
const fs = require("fs");
const sharp = require("sharp");
const { normalizeMaskZones } = require("./cameraZone");

const PRINT_DPI = 300;
const SCREEN_DPI = 96;

function urlToLocalPath(urlOrPath, uploadDir) {
  if (!urlOrPath) return null;
  const s = String(urlOrPath);
  const marker = "/api/uploads/";
  const idx = s.indexOf(marker);
  const rel = idx >= 0 ? s.slice(idx + marker.length) : s.replace(/^\/+/, "");
  const full = path.join(uploadDir, rel);
  return fs.existsSync(full) ? full : null;
}

function scaleForPrint(canvasWidth, canvasHeight) {
  const factor = PRINT_DPI / SCREEN_DPI;
  return {
    width: Math.round(canvasWidth * factor),
    height: Math.round(canvasHeight * factor),
    factor,
  };
}

async function renderDesignLayer(designPath, transform, outW, outH, screenW, screenH) {
  const scale = outW / screenW;
  const meta = await sharp(designPath).metadata();
  const imgW = meta.width || 1;
  const imgH = meta.height || 1;

  const t = transform || {};
  const scaleX = Number(t.scaleX) || 1;
  const scaleY = Number(t.scaleY) || 1;
  const angle = Number(t.angle) || 0;
  const left = Number(t.left) ?? screenW / 2;
  const top = Number(t.top) ?? screenH / 2;
  const originX = t.originX || "center";
  const originY = t.originY || "center";

  const dispW = imgW * scaleX * scale;
  const dispH = imgH * scaleY * scale;

  let ox = dispW / 2;
  let oy = dispH / 2;
  if (originX === "left") ox = 0;
  if (originX === "right") ox = dispW;
  if (originY === "top") oy = 0;
  if (originY === "bottom") oy = dispH;

  const cx = left * scale;
  const cy = top * scale;

  let resized = await sharp(designPath)
    .resize(Math.round(imgW * scaleX * scale), Math.round(imgH * scaleY * scale), {
      fit: "fill",
    })
    .png()
    .toBuffer();

  if (angle) {
    resized = await sharp(resized).rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const rMeta = await sharp(resized).metadata();
    ox = (rMeta.width || dispW) / 2;
    oy = (rMeta.height || dispH) / 2;
    if (originX === "left") ox = 0;
    if (originX === "right") ox = rMeta.width || dispW;
    if (originY === "top") oy = 0;
    if (originY === "bottom") oy = rMeta.height || dispH;
  }

  const rMeta = await sharp(resized).metadata();
  const rw = rMeta.width || Math.round(dispW);
  const rh = rMeta.height || Math.round(dispH);
  const pasteLeft = Math.round(cx - ox);
  const pasteTop = Math.round(cy - oy);

  const base = await sharp({
    create: {
      width: outW,
      height: outH,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  return sharp(base)
    .composite([{ input: resized, left: pasteLeft, top: pasteTop }])
    .png()
    .toBuffer();
}

function roundedRectSvg(x, y, w, h, corner) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${corner}" ry="${corner}" fill="white"/>`;
}

async function applyMaskZonesWhiteMask(imageBuffer, zones, scale) {
  const meta = await sharp(imageBuffer).metadata();
  const w = meta.width;
  const h = meta.height;
  const list = (zones || []).filter((z) => z.type === "rect" && z.width > 0);
  if (!list.length) return imageBuffer;

  const rects = list
    .map((zone) => {
      const rx = Math.round(zone.x * scale);
      const ry = Math.round(zone.y * scale);
      const rw = Math.round(zone.width * scale);
      const rh = Math.round(zone.height * scale);
      const corner = Math.round((zone.rx ?? zone.ry ?? Math.min(zone.width, zone.height) * 0.22) * scale);
      return roundedRectSvg(rx, ry, rw, rh, corner);
    })
    .join("\n");

  const maskSvg = Buffer.from(`<svg width="${w}" height="${h}">${rects}</svg>`);

  return sharp(imageBuffer)
    .composite([{ input: maskSvg, blend: "over" }])
    .png()
    .toBuffer();
}

/**
 * Build 300 DPI print PNG: user design composited, camera zone masked white.
 */
async function compositePrintFile({
  uploadDir,
  designUrl,
  template,
  designTransform,
  outputPath,
}) {
  const designPath = urlToLocalPath(designUrl, uploadDir);
  if (!designPath) throw new Error("Design file not found");

  const maskZones = normalizeMaskZones(template);
  const screenW = Number(template.canvas_width) || 800;
  const screenH = Number(template.canvas_height) || 900;
  const { width: outW, height: outH, factor } = scaleForPrint(screenW, screenH);

  let composed = await renderDesignLayer(
    designPath,
    designTransform,
    outW,
    outH,
    screenW,
    screenH
  );

  if (maskZones.length) {
    composed = await applyMaskZonesWhiteMask(composed, maskZones, factor);
  }

  await sharp(composed)
    .withMetadata({ density: PRINT_DPI })
    .png()
    .toFile(outputPath);

  return { width: outW, height: outH, dpi: PRINT_DPI };
}

module.exports = {
  compositePrintFile,
  urlToLocalPath,
  PRINT_DPI,
};
