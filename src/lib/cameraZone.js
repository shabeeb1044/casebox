import { fabric } from "fabric";

/** Mask zone types — areas where customer artwork must not print */

export const ZONE_KINDS = [
  { id: "camera", label: "Camera", stroke: "#ef4444", fill: "rgba(239,68,68,0.3)" },
  { id: "flash", label: "Flash", stroke: "#f59e0b", fill: "rgba(245,158,11,0.3)" },
  { id: "sensor", label: "Sensor", stroke: "#8b5cf6", fill: "rgba(139,92,246,0.3)" },
  { id: "other", label: "Other", stroke: "#22c55e", fill: "rgba(34,197,94,0.3)" },
];

export function zoneKindStyle(kind) {
  return ZONE_KINDS.find((k) => k.id === kind) || ZONE_KINDS[ZONE_KINDS.length - 1];
}

export function defaultCornerRadius(width, height) {
  return Math.max(4, Math.round(Math.min(width, height) * 0.22));
}

function normalizeRectZone(raw, defaults = {}) {
  if (!raw || raw.type !== "rect") return null;
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!width || !height) return null;
  const rx = raw.rx ?? raw.ry ?? defaultCornerRadius(width, height);
  const kind = raw.kind || defaults.kind || "camera";
  const style = zoneKindStyle(kind);
  return {
    id: raw.id || defaults.id || `zone-${kind}`,
    kind,
    label: raw.label || style.label,
    type: "rect",
    x: Number(raw.x) || 0,
    y: Number(raw.y) || 0,
    width,
    height,
    rx,
    ry: raw.ry ?? rx,
  };
}

/** All mask zones for a template (supports legacy single camera_zone). */
export function normalizeMaskZones(template) {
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

/** @deprecated use normalizeMaskZones — returns first zone or null */
export function normalizeCameraZone(template) {
  const zones = normalizeMaskZones(template);
  return zones[0] || null;
}

export function zoneFromFabricRect(rect, meta = {}) {
  if (!rect) return null;
  const width = Math.round(rect.width * (rect.scaleX || 1));
  const height = Math.round(rect.height * (rect.scaleY || 1));
  const scale = rect.scaleX || 1;
  const rx = Math.round((rect.rx || 0) * scale);
  const kind = rect.zoneKind || meta.kind || "camera";
  const style = zoneKindStyle(kind);
  return {
    id: rect.zoneId || meta.id,
    kind,
    label: meta.label || style.label,
    type: "rect",
    x: Math.round(rect.left),
    y: Math.round(rect.top),
    width,
    height,
    rx: rx || defaultCornerRadius(width, height),
    ry: rx || defaultCornerRadius(width, height),
  };
}

export function roundedRectPathD(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  const x2 = x + w;
  const y2 = y + h;
  return [
    `M ${x + rad} ${y}`,
    `H ${x2 - rad}`,
    `Q ${x2} ${y} ${x2} ${y + rad}`,
    `V ${y2 - rad}`,
    `Q ${x2} ${y2} ${x2 - rad} ${y2}`,
    `H ${x + rad}`,
    `Q ${x} ${y2} ${x} ${y2 - rad}`,
    `V ${y + rad}`,
    `Q ${x} ${y} ${x + rad} ${y}`,
    "Z",
  ].join(" ");
}

export function maskZonesEvenOddPath(zones, canvasW, canvasH) {
  let d = `M 0 0 H ${canvasW} V ${canvasH} H 0 Z`;
  for (const z of zones) {
    if (z.type === "rect" && z.width > 0 && z.height > 0) {
      const rx = z.rx ?? z.ry ?? defaultCornerRadius(z.width, z.height);
      d += ` ${roundedRectPathD(z.x, z.y, z.width, z.height, rx)}`;
    }
  }
  return d;
}

export function fabricClipPathForZone(zone, { inverted = false } = {}) {
  if (!zone) return null;
  if (zone.type === "rect") {
    const rx = zone.rx ?? zone.ry ?? defaultCornerRadius(zone.width, zone.height);
    return new fabric.Rect({
      left: zone.x,
      top: zone.y,
      width: zone.width,
      height: zone.height,
      rx,
      ry: zone.ry ?? rx,
      absolutePositioned: true,
      inverted: Boolean(inverted),
    });
  }
  if (zone.type === "polygon" && Array.isArray(zone.points) && zone.points.length >= 3) {
    return new fabric.Polygon(zone.points, {
      absolutePositioned: true,
      inverted: Boolean(inverted),
    });
  }
  return null;
}

/** Clip user artwork away from all mask zones (camera, flash, etc.). */
export function fabricClipPathForMaskZones(zones, canvasW, canvasH) {
  const list = (zones || []).filter((z) => z.type === "rect" && z.width > 0 && z.height > 0);
  if (!list.length) return null;
  if (list.length === 1) {
    return fabricClipPathForZone(list[0], { inverted: true });
  }
  return new fabric.Path(maskZonesEvenOddPath(list, canvasW, canvasH), {
    absolutePositioned: true,
    fillRule: "evenodd",
    originX: "left",
    originY: "top",
    left: 0,
    top: 0,
  });
}
