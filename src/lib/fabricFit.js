/** Scale a Fabric canvas to fit its container while keeping scene coords at natural size. */
export function fitFabricCanvas(canvas, containerEl, naturalW, naturalH, maxHeight = 480) {
  if (!canvas || !containerEl || !naturalW || !naturalH) return 1;
  const pad = 4;
  const maxW = Math.max(120, containerEl.clientWidth - pad);
  const maxH = maxHeight;
  const scale = Math.min(maxW / naturalW, maxH / naturalH, 1);
  canvas.setDimensions({ width: Math.round(naturalW * scale), height: Math.round(naturalH * scale) });
  canvas.setZoom(scale);
  canvas.calcOffset();
  return scale;
}
