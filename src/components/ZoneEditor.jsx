import { useCallback, useEffect, useRef, useState } from "react";
import * as fabric from "fabric";
import {
  ZONE_KINDS,
  defaultCornerRadius,
  zoneFromFabricRect,
  zoneKindStyle,
} from "../lib/cameraZone";
import { fitFabricCanvas } from "../lib/fabricFit";
import { LOGO_COLOR } from "../constants/brand";

function makeZoneRect({ zone, interactive = false }) {
  const style = zoneKindStyle(zone.kind);
  const r = zone.rx ?? zone.ry ?? defaultCornerRadius(zone.width, zone.height);
  const rect = new fabric.Rect({
    left: zone.x,
    top: zone.y,
    width: zone.width,
    height: zone.height,
    rx: r,
    ry: r,
    fill: style.fill,
    stroke: style.stroke,
    strokeWidth: 2,
    strokeDashArray: [6, 4],
    strokeUniform: true,
    lockRotation: true,
    cornerColor: LOGO_COLOR,
    cornerSize: 10,
    transparentCorners: false,
    selectable: interactive,
    evented: interactive,
    hasControls: interactive,
    hasBorders: interactive,
    objectCaching: false,
  });
  rect.zoneId = zone.id;
  rect.zoneKind = zone.kind;
  return rect;
}

function newZoneId() {
  return `zone-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Multi-zone editor: draw camera, flash, sensor, and other mask areas.
 */
export default function ZoneEditor({ imageFile, imageUrl, zones, onZonesChange, onDimensions }) {
  const containerRef = useRef(null);
  const canvasElRef = useRef(null);
  const fabricRef = useRef(null);
  const imageRef = useRef(null);
  const rectMapRef = useRef(new Map());
  const draftRectRef = useRef(null);
  const drawingRef = useRef(null);
  const imageSizeRef = useRef({ w: 0, h: 0 });
  const zonesRef = useRef(zones);
  const [ready, setReady] = useState(false);
  const [activeKind, setActiveKind] = useState("camera");
  const activeKindRef = useRef(activeKind);
  activeKindRef.current = activeKind;
  const [activeZoneId, setActiveZoneId] = useState(null);
  const [cornerRadius, setCornerRadius] = useState(24);
  const [loadError, setLoadError] = useState(null);

  zonesRef.current = zones;

  const fitCanvas = useCallback(() => {
    const c = fabricRef.current;
    const el = containerRef.current;
    const { w, h } = imageSizeRef.current;
    if (!c || !el || !w || !h) return;
    // Dialog may still be measuring; skip zero-width until layout settles.
    if (el.clientWidth < 40) return;
    fitFabricCanvas(c, el, w, h, 460);
  }, []);

  const emitZones = useCallback(
    (next) => {
      onZonesChange(next);
    },
    [onZonesChange]
  );

  const syncRect = useCallback(
    (rect) => {
      if (!rect?.zoneId) return;
      const updated = zoneFromFabricRect(rect);
      const next = zonesRef.current.map((z) =>
        z.id === rect.zoneId ? { ...z, ...updated, id: z.id, kind: z.kind, label: z.label } : z
      );
      if (updated?.rx) setCornerRadius(updated.rx);
      emitZones(next);
    },
    [emitZones]
  );

  const bindRect = useCallback(
    (rect) => {
      const handler = () => syncRect(rect);
      rect.on("modified", handler);
      rect.on("moving", handler);
      rect.on("scaling", handler);
      rect.on("selected", () => {
        setActiveZoneId(rect.zoneId);
        const z = zonesRef.current.find((x) => x.id === rect.zoneId);
        if (z?.rx) setCornerRadius(z.rx);
      });
    },
    [syncRect]
  );

  const removeZone = useCallback(
    (id) => {
      const c = fabricRef.current;
      const rect = rectMapRef.current.get(id);
      if (c && rect) {
        c.remove(rect);
        rectMapRef.current.delete(id);
      }
      emitZones(zonesRef.current.filter((z) => z.id !== id));
      if (activeZoneId === id) setActiveZoneId(null);
      c?.renderAll();
    },
    [activeZoneId, emitZones]
  );

  const applyCornerRadius = useCallback(
    (value) => {
      const c = fabricRef.current;
      const id = activeZoneId;
      if (!c || !id) return;
      const rect = rectMapRef.current.get(id);
      if (!rect) return;
      const r = Math.max(0, Number(value) || 0);
      rect.set({ rx: r, ry: r });
      c.renderAll();
      syncRect(rect);
    },
    [activeZoneId, syncRect]
  );

  const renderAllZones = useCallback(
    (c, list) => {
      rectMapRef.current.forEach((rect) => c.remove(rect));
      rectMapRef.current.clear();
      for (const z of list) {
        if (z.type !== "rect" || z.width <= 0 || z.height <= 0) continue;
        const rect = makeZoneRect({ zone: z, interactive: true });
        bindRect(rect);
        c.add(rect);
        rectMapRef.current.set(z.id, rect);
      }
      c.renderAll();
    },
    [bindRect]
  );

  useEffect(() => {
    const src = imageFile ? URL.createObjectURL(imageFile) : imageUrl;
    if (!src || !canvasElRef.current) return;

    let cancelled = false;
    setLoadError(null);

    const isBlob = src.startsWith("blob:");
    const loadOpts = isBlob ? {} : { crossOrigin: "anonymous" };

    fabric.Image.fromURL(src, loadOpts)
      .then((img) => {
        if (imageFile) URL.revokeObjectURL(src);
        if (cancelled) return;
        if (!img) {
          setLoadError("Could not load template image. Check the file is a valid PNG.");
          return;
        }

        const w = img.width;
        const h = img.height;
        imageSizeRef.current = { w, h };
        onDimensions({ canvas_width: w, canvas_height: h });

        const c = new fabric.Canvas(canvasElRef.current, {
          width: w,
          height: h,
          selection: false,
          backgroundColor: "#18181b",
        });
        fabricRef.current = c;
        imageRef.current = img;

        img.set({
          selectable: false,
          evented: false,
          hasControls: false,
          hasBorders: false,
          lockMovementX: true,
          lockMovementY: true,
          originX: "left",
          originY: "top",
        });
        c.add(img);
        c.sendObjectToBack(img);

        renderAllZones(c, zonesRef.current);

        c.on("mouse:down", (opt) => {
          const imgObj = imageRef.current;
          if (opt.target && opt.target !== imgObj) {
            if (opt.target.zoneId) setActiveZoneId(opt.target.zoneId);
            return;
          }
          const p = c.getScenePoint(opt.e);
          drawingRef.current = { x: p.x, y: p.y };
          if (draftRectRef.current) {
            c.remove(draftRectRef.current);
            draftRectRef.current = null;
          }
        });

        c.on("mouse:move", (opt) => {
          if (!drawingRef.current) return;
          const p = c.getScenePoint(opt.e);
          const x = Math.min(drawingRef.current.x, p.x);
          const y = Math.min(drawingRef.current.y, p.y);
          const w2 = Math.abs(p.x - drawingRef.current.x);
          const h2 = Math.abs(p.y - drawingRef.current.y);
          if (draftRectRef.current) c.remove(draftRectRef.current);
          const style = zoneKindStyle(activeKindRef.current);
          const draft = new fabric.Rect({
            left: x,
            top: y,
            width: w2,
            height: h2,
            rx: defaultCornerRadius(w2, h2),
            ry: defaultCornerRadius(w2, h2),
            fill: style.fill,
            stroke: style.stroke,
            strokeWidth: 2,
            strokeDashArray: [6, 4],
            strokeUniform: true,
            selectable: false,
            evented: false,
            objectCaching: false,
          });
          c.add(draft);
          draftRectRef.current = draft;
          c.renderAll();
        });

        c.on("mouse:up", () => {
          if (!drawingRef.current || !draftRectRef.current) {
            drawingRef.current = null;
            return;
          }
          const draft = draftRectRef.current;
          drawingRef.current = null;
          draftRectRef.current = null;
          const rw = draft.width * (draft.scaleX || 1);
          const rh = draft.height * (draft.scaleY || 1);
          if (rw < 8 || rh < 8) {
            c.remove(draft);
            return;
          }
          c.remove(draft);
          const style = zoneKindStyle(activeKindRef.current);
          const id = newZoneId();
          const zone = {
            id,
            kind: activeKindRef.current,
            label: style.label,
            type: "rect",
            x: Math.round(draft.left),
            y: Math.round(draft.top),
            width: Math.round(rw),
            height: Math.round(rh),
            rx: defaultCornerRadius(rw, rh),
            ry: defaultCornerRadius(rw, rh),
          };
          const rect = makeZoneRect({ zone, interactive: true });
          bindRect(rect);
          c.add(rect);
          rectMapRef.current.set(id, rect);
          setActiveZoneId(id);
          setCornerRadius(zone.rx);
          emitZones([...zonesRef.current, zone]);
          c.setActiveObject(rect);
          c.renderAll();
        });

        // Fit after layout: dialog width is often 0 on the first paint.
        const scheduleFit = () => {
          fitCanvas();
          c.renderAll();
        };
        requestAnimationFrame(() => {
          scheduleFit();
          requestAnimationFrame(scheduleFit);
        });
        setTimeout(scheduleFit, 50);
        setTimeout(scheduleFit, 200);
        setReady(true);
      })
      .catch(() => {
        if (imageFile) URL.revokeObjectURL(src);
        if (!cancelled) {
          setLoadError("Could not load template image. Check the file is a valid PNG.");
        }
      });

    const currentRectMap = rectMapRef.current;
    return () => {
      cancelled = true;
      if (fabricRef.current) {
        fabricRef.current.dispose();
        fabricRef.current = null;
      }
      imageRef.current = null;
      currentRectMap.clear();
      draftRectRef.current = null;
      drawingRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- canvas init once per image
  }, [imageFile, imageUrl, onDimensions, fitCanvas]);

  useEffect(() => {
    if (!ready) return;
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fitCanvas());
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready, fitCanvas]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c || !ready) return;
    const ids = new Set(zones.map((z) => z.id));
    let changed = false;
    rectMapRef.current.forEach((_, id) => {
      if (!ids.has(id)) changed = true;
    });
    if (zones.length !== rectMapRef.current.size) changed = true;
    if (!changed) return;
    renderAllZones(c, zones);
  }, [zones, ready, renderAllZones]);

  const activeZone = zones.find((z) => z.id === activeZoneId);

  return (
    <div className="space-y-3">
      <p className="text-xs text-white/50">
        Pick a zone type, then <strong className="text-white/70">drag</strong> on the phone image.
        Add as many areas as needed (camera, flash, sensors). Each blocks customer artwork.
      </p>

      <div className="flex flex-wrap gap-2">
        {ZONE_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            data-testid={`zone-kind-${k.id}`}
            onClick={() => setActiveKind(k.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              activeKind === k.id
                ? "border-brand text-white bg-brand/15"
                : "border-white/15 text-white/60 hover:border-white/30"
            }`}
            style={activeKind === k.id ? { boxShadow: `inset 0 0 0 1px ${k.stroke}` } : undefined}
          >
            <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ background: k.stroke }} />
            {k.label}
          </button>
        ))}
      </div>

      {loadError && (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
          {loadError}
        </div>
      )}

      <div
        ref={containerRef}
        className="zone-editor-stage w-full flex justify-center items-center rounded-lg border border-white/10 p-2 min-h-[200px] h-[460px] max-h-[460px] overflow-hidden"
        style={{
          backgroundColor: "#18181b",
          backgroundImage:
            "linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)",
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
        }}
      >
        <canvas ref={canvasElRef} data-testid="zone-editor-canvas" className="block" />
      </div>

      {zones.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-white/50">Placed zones ({zones.length})</div>
          <ul className="space-y-1 max-h-32 overflow-y-auto">
            {zones.map((z) => {
              const style = zoneKindStyle(z.kind);
              const active = z.id === activeZoneId;
              return (
                <li
                  key={z.id}
                  className={`flex items-center justify-between gap-2 text-xs rounded-lg px-2 py-1.5 border ${
                    active ? "border-brand/50 bg-white/[0.04]" : "border-white/10"
                  }`}
                >
                  <button
                    type="button"
                    className="flex items-center gap-2 text-left flex-1 min-w-0"
                    onClick={() => {
                      setActiveZoneId(z.id);
                      setCornerRadius(z.rx ?? defaultCornerRadius(z.width, z.height));
                      const rect = rectMapRef.current.get(z.id);
                      if (rect && fabricRef.current) {
                        fabricRef.current.setActiveObject(rect);
                        fabricRef.current.renderAll();
                      }
                    }}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: style.stroke }} />
                    <span className="text-white/80 truncate">{z.label}</span>
                    <span className="font-mono text-white/35 truncate">
                      {z.width}×{z.height}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid={`zone-delete-${z.id}`}
                    className="text-red-400 hover:text-red-300 shrink-0 px-1"
                    onClick={() => removeZone(z.id)}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {activeZone && ready && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="text-white/50 shrink-0">
            Corner radius · <span className="text-white/70">{activeZone.label}</span>
          </label>
          <input
            type="range"
            min={0}
            max={Math.max(8, Math.round(Math.min(activeZone.width, activeZone.height) * 0.5))}
            value={cornerRadius}
            onChange={(e) => {
              const v = Number(e.target.value);
              setCornerRadius(v);
              applyCornerRadius(v);
            }}
            data-testid="zone-corner-radius"
            className="flex-1 min-w-[120px] accent-brand"
          />
          <span className="font-mono text-white/40 w-10 text-right">{cornerRadius}px</span>
        </div>
      )}

      {zones.length > 0 && (
        <pre
          data-testid="mask-zones-json"
          className="text-[10px] font-mono text-white/40 bg-black/30 rounded p-2 overflow-x-auto max-h-36"
        >
          {JSON.stringify(zones, null, 2)}
        </pre>
      )}
    </div>
  );
}
