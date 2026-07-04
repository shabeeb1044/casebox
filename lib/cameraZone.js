function defaultCornerRadius(width, height) {
  return Math.max(4, Math.round(Math.min(width, height) * 0.22));
}

function normalizeRectZone(raw, defaults = {}) {
  if (!raw || raw.type !== "rect") return null;
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!width || !height) return null;
  const rxRaw = raw.rx != null ? Number(raw.rx) : raw.ry != null ? Number(raw.ry) : null;
  const rx = rxRaw != null && !Number.isNaN(rxRaw) ? Math.max(0, rxRaw) : defaultCornerRadius(width, height);
  const kind = raw.kind || defaults.kind || "camera";
  const labels = { camera: "Camera", flash: "Flash", sensor: "Sensor", other: "Other" };
  return {
    id: raw.id || defaults.id || `zone-${kind}`,
    kind,
    label: raw.label || labels[kind] || "Mask",
    type: "rect",
    x: Number(raw.x) || 0,
    y: Number(raw.y) || 0,
    width,
    height,
    rx,
    ry: rx,
  };
}

function normalizeMaskZones(template) {
  if (!template) return [];
  if (Array.isArray(template.mask_zones) && template.mask_zones.length) {
    return template.mask_zones.map((z) => normalizeRectZone(z)).filter(Boolean);
  }
  if (template.camera_zone?.type) {
    const z = normalizeRectZone(template.camera_zone, { kind: "camera" });
    return z ? [z] : [];
  }
  if (
    template.cutout_width != null &&
    template.cutout_height != null &&
    Number(template.cutout_width) > 0 &&
    Number(template.cutout_height) > 0
  ) {
    const z = normalizeRectZone({
      type: "rect",
      x: template.cutout_x,
      y: template.cutout_y,
      width: template.cutout_width,
      height: template.cutout_height,
    }, { kind: "camera" });
    return z ? [z] : [];
  }
  return [];
}

function normalizeCameraZone(template) {
  const zones = normalizeMaskZones(template);
  return zones[0] || null;
}

function parseSingleZone(raw) {
  if (!raw || typeof raw !== "object") return { error: "Invalid zone" };
  if (raw.type === "rect") {
    const z = normalizeRectZone(raw);
    if (!z) return { error: "Invalid rect zone" };
    return { zone: z };
  }
  if (raw.type === "polygon" && Array.isArray(raw.points) && raw.points.length >= 3) {
    const points = raw.points.map((p) => {
      const x = Number(p.x ?? p[0]);
      const y = Number(p.y ?? p[1]);
      if (Number.isNaN(x) || Number.isNaN(y)) return null;
      return { x, y };
    });
    if (points.some((p) => !p)) return { error: "Invalid polygon points" };
    return { zone: { type: "polygon", points, id: raw.id, kind: raw.kind || "other", label: raw.label || "Mask" } };
  }
  return { error: "Unsupported zone type" };
}

function parseMaskZonesInput(body) {
  let raw = body.mask_zones;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { error: "Invalid mask_zones JSON" };
    }
  }

  if (Array.isArray(raw)) {
    if (!raw.length) return { error: "At least one mask zone required" };
    const zones = [];
    for (const item of raw) {
      const r = parseSingleZone(item);
      if (r.error) return r;
      zones.push(r.zone);
    }
    return { zones };
  }

  // Legacy single camera_zone field
  let legacy = body.camera_zone;
  if (typeof legacy === "string") {
    try {
      legacy = JSON.parse(legacy);
    } catch {
      return { error: "Invalid camera_zone JSON" };
    }
  }
  if (legacy) {
    const r = parseSingleZone({ ...legacy, kind: legacy.kind || "camera" });
    if (r.error) return r;
    return { zones: [r.zone] };
  }

  return { error: "mask_zones required" };
}

function enrichTemplate(template) {
  if (!template) return template;
  const mask_zones = normalizeMaskZones(template);
  return {
    ...template,
    mask_zones,
    camera_zone: mask_zones[0] || null,
    canvas_width: Number(template.canvas_width) || 0,
    canvas_height: Number(template.canvas_height) || 0,
  };
}

module.exports = {
  defaultCornerRadius,
  normalizeCameraZone,
  normalizeMaskZones,
  parseMaskZonesInput,
  enrichTemplate,
};
