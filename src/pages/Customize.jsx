import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { fabric } from "fabric";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { setDraft, getDraft } from "../lib/draft";
import { normalizeMaskZones, fabricClipPathForMaskZones } from "../lib/cameraZone";
import { fitFabricCanvas } from "../lib/fabricFit";
import { getTemplateImageUrl } from "../lib/templateImage";
import CatalogImage from "../components/CatalogImage";
import {
  ArrowLeft,
  ArrowRight,
  Upload,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Trash2,
  Check,
  ShoppingBag,
} from "lucide-react";

import { useCart } from "../lib/cart";
import { SHIPPING_FEE } from "../constants/shipping";

const STEPS = ["Brand", "Model", "Case Type", "Design"];

export default function Customize() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const [step, setStep] = useState(0);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [products, setProducts] = useState([]);
  const [brand, setBrand] = useState(null);
  const [model, setModel] = useState(null);
  const [product, setProduct] = useState(null);

  useEffect(() => {
    api.get("/brands").then((r) => setBrands(r.data));
    api.get("/products").then((r) => setProducts(r.data));
    const d = getDraft();
    if (d.brand) setBrand(d.brand);
    if (d.model) setModel(d.model);
    if (d.product) setProduct(d.product);
  }, []);

  useEffect(() => {
    if (brand) api.get(`/models?brand_id=${brand.id}`).then((r) => setModels(r.data));
  }, [brand]);

  const next = () => setStep((s) => Math.min(3, s + 1));
  const prev = () => setStep((s) => Math.max(0, s - 1));

  const selectBrand = (b) => {
    setBrand(b);
    setModel(null);
    setDraft({ brand: b, model: null });
    next();
  };
  const selectModel = (m) => {
    setModel(m);
    setDraft({ model: m });
    next();
  };
  const selectProduct = (p) => {
    setProduct(p);
    setDraft({ product: p });
    next();
  };

  return (
    <div data-testid="customize-page" className="max-w-7xl mx-auto px-6 lg:px-10 py-10">
      {/* Stepper */}
      <div className="flex items-center justify-between mb-10">
        <button
          onClick={() => (step === 0 ? navigate("/") : prev())}
          className="text-sm text-white/60 hover:text-white flex items-center gap-2"
          data-testid="back-btn"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-3">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-3">
              <div className={`step-dot ${i <= step ? "active" : ""}`} />
              <span
                className={`font-mono text-xs uppercase tracking-widest ${i === step ? "text-white" : "text-white/30"}`}
              >
                {s}
              </span>
              {i < STEPS.length - 1 && <div className="w-6 h-px bg-white/10" />}
            </div>
          ))}
        </div>
        <div className="w-16" />
      </div>

      {step === 0 && (
        <BrandStep brands={brands} onSelect={selectBrand} selected={brand} />
      )}
      {step === 1 && (
        <ModelStep
          models={models}
          brand={brand}
          onSelect={selectModel}
          selected={model}
        />
      )}
      {step === 2 && (
        <ProductStep
          products={products}
          onSelect={selectProduct}
          selected={product}
        />
      )}
      {step === 3 && brand && model && product && (
        <DesignStep
          brand={brand}
          model={model}
          product={product}
          onDone={() => {
            if (!user) {
              navigate("/login?next=/checkout");
              return;
            }
            navigate("/checkout");
          }}
        />
      )}
    </div>
  );
}

function BrandStep({ brands, onSelect, selected }) {
  return (
    <div>
      <div className="label-eyebrow">Step 01</div>
      <h1 className="font-display text-4xl lg:text-5xl mt-3 mb-10">
        Pick your phone brand.
      </h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {brands.map((b) => (
          <button
            key={b.id}
            data-testid={`brand-${b.slug}`}
            onClick={() => onSelect(b)}
            className={`glass glass-hover rounded-2xl p-8 text-left transition-transform hover:scale-[1.02] flex flex-col gap-4 ${selected?.id === b.id ? "ring-2 ring-brand" : ""}`}
          >
            <CatalogImage
              type="brand"
              url={b.logo_url}
              name={b.name}
              className="h-16 w-16"
            />
            <div>
              <div className="font-display text-2xl">{b.name}</div>
              <div className="font-mono text-xs text-white/40 mt-1">Tap to select</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ModelStep({ models, brand, onSelect, selected }) {
  return (
    <div>
      <div className="label-eyebrow">Step 02 · {brand?.name}</div>
      <h1 className="font-display text-4xl lg:text-5xl mt-3 mb-10">
        Which model do you have?
      </h1>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {models.map((m) => (
          <button
            key={m.id}
            data-testid={`model-${m.id}`}
            onClick={() => onSelect(m)}
            className={`glass glass-hover rounded-2xl p-4 text-left flex flex-col gap-3 ${selected?.id === m.id ? "ring-2 ring-brand" : ""}`}
          >
            <CatalogImage
              type="model"
              url={m.image_url}
              name={m.name}
              className="w-full aspect-square rounded-xl"
            />
            <div>
              <div className="font-medium">{m.name}</div>
              <div className="font-mono text-xs text-white/40 mt-1">{brand?.name}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductStep({ products, onSelect, selected }) {
  return (
    <div>
      <div className="label-eyebrow">Step 03 · Case material</div>
      <h1 className="font-display text-4xl lg:text-5xl mt-3 mb-10">
        Choose your finish.
      </h1>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {products.map((p) => (
          <button
            key={p.id}
            data-testid={`product-${p.slug}`}
            onClick={() => onSelect(p)}
            className={`glass glass-hover rounded-2xl p-6 text-left flex flex-col gap-4 ${selected?.id === p.id ? "ring-2 ring-brand" : ""}`}
          >
            <div className="aspect-square rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-950 border border-white/5 grid place-items-center overflow-hidden p-4">
              <CatalogImage type="product" url={p.image_url} name={p.name} slug={p.slug} className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-display text-xl">{p.name}</div>
              <p className="text-xs text-white/50 mt-1 line-clamp-2">
                {p.description}
              </p>
              <div className="mt-3 font-mono text-sm text-brand">₹{p.price}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function DesignStep({ brand, model, product, onDone }) {
  const canvasContainerRef = useRef(null);
  const canvasElRef = useRef(null);
  const canvasRef = useRef(null);
  const imgObjRef = useRef(null);
  const frameRef = useRef(null);
  const sceneSizeRef = useRef({ w: 360, h: 720 });
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState(null);
  const [template, setTemplate] = useState(null);
  const [templateReady, setTemplateReady] = useState(false);
  const useTemplate = Boolean(template);
  const maskZones = normalizeMaskZones(template);

  const fitCanvas = useCallback(() => {
    const c = canvasRef.current;
    const el = canvasContainerRef.current;
    const { w, h } = sceneSizeRef.current;
    if (c && el) fitFabricCanvas(c, el, w, h, 520);
  }, []);

  const sceneSize = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return sceneSizeRef.current;
    const zoom = c.getZoom() || 1;
    return {
      w: c.getWidth() / zoom,
      h: c.getHeight() / zoom,
    };
  }, []);

  const applyMaskClip = (obj) => {
    const { w, h } = sceneSizeRef.current;
    const clip = fabricClipPathForMaskZones(maskZones, w, h);
    if (clip) obj.clipPath = clip;
  };

  const loadFrameOverlay = (c, tpl) => {
    const url = getTemplateImageUrl(tpl.file_path);
    if (!url) return;
    fabric.Image.fromURL(url, (img) => {
      if (!canvasRef.current || !img) return;
      if (frameRef.current) c.remove(frameRef.current);
      const cw = tpl.canvas_width || img.width;
      const ch = tpl.canvas_height || img.height;
      img.set({
        selectable: false,
        evented: false,
        hasControls: false,
        hasBorders: false,
        left: 0,
        top: 0,
        scaleX: cw / img.width,
        scaleY: ch / img.height,
      });
      c.add(img);
      frameRef.current = img;
      c.bringToFront(img);
      c.renderAll();
    }, { crossOrigin: "anonymous" });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api.get("/templates", {
          params: { model_id: model.id, case_type_slug: product.slug },
        });
        if (!cancelled) setTemplate(r.data);
      } catch (e) {
        if (!cancelled && e.response?.status !== 404) console.error(e);
      } finally {
        if (!cancelled) setTemplateReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [model.id, product.slug]);

  useEffect(() => {
    if (!templateReady) return;
    const w = template?.canvas_width ?? 360;
    const h = template?.canvas_height ?? 720;
    sceneSizeRef.current = { w, h };
    const c = new fabric.Canvas(canvasElRef.current, {
      width: w,
      height: h,
      backgroundColor: "#0c0c0e",
      preserveObjectStacking: true,
    });
    canvasRef.current = c;
    if (template) loadFrameOverlay(c, template);
    requestAnimationFrame(() => {
      fitCanvas();
      c.renderAll();
    });
    return () => {
      c.dispose();
      canvasRef.current = null;
      frameRef.current = null;
    };
  }, [templateReady, template, fitCanvas]);

  useEffect(() => {
    if (!templateReady) return;
    const el = canvasContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fitCanvas());
    ro.observe(el);
    return () => ro.disconnect();
  }, [templateReady, fitCanvas]);

  const placeUserImage = (c, img) => {
    if (imgObjRef.current) c.remove(imgObjRef.current);
    const { w: sceneW, h: sceneH } = sceneSize();
    const scale = Math.min((sceneW * 0.9) / img.width, (sceneH * 0.9) / img.height);
    img.scale(scale);
    img.set({
      left: sceneW / 2,
      top: sceneH / 2,
      originX: "center",
      originY: "center",
    });
    if (maskZones.length) applyMaskClip(img);
    c.add(img);
    c.sendToBack(img);
    imgObjRef.current = img;
    if (frameRef.current) c.bringToFront(frameRef.current);
    c.setActiveObject(img);
    c.renderAll();
  };
  const onDrop = async (files) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      fabric.Image.fromURL(reader.result, (img) => {
        const c = canvasRef.current;
        if (!c) return;
        placeUserImage(c, img);
      });
    };
    reader.readAsDataURL(file);

    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await api.post("/upload/design", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUploadedUrl(r.data.url);
      setDraft({ design_url: r.data.url });
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    multiple: false,
  });

  const rotate = () => {
    const o = imgObjRef.current;
    if (o) {
      o.rotate((o.angle || 0) + 15);
      canvasRef.current.renderAll();
    }
  };
  const zoom = (factor) => {
    const o = imgObjRef.current;
    if (o) {
      o.scale(o.scaleX * factor);
      canvasRef.current.renderAll();
    }
  };
  const clearImg = () => {
    const c = canvasRef.current;
    if (!c) return;
    if (imgObjRef.current) {
      c.remove(imgObjRef.current);
      imgObjRef.current = null;
    }
    if (!template) c.remove(...c.getObjects());
    else if (frameRef.current) c.bringToFront(frameRef.current);
    c.renderAll();
    setUploadedUrl(null);
  };

  const captureTransform = () => {
    const img = imgObjRef.current;
    if (!img) return null;
    return {
      left: img.left,
      top: img.top,
      scaleX: img.scaleX,
      scaleY: img.scaleY,
      angle: img.angle || 0,
      originX: img.originX,
      originY: img.originY,
    };
  };

  const handleAddToCart = async () => {
    if (!draft.brand || !draft.model || !draft.product || !uploadedUrl) return;

    try {
      let draftUpdate = {
        design_url: uploadedUrl,
        preview_url: uploadedUrl,
        design_transform: null,
        template_id: template?.id || null,
      };

      if (canvasRef.current && designObjRef.current) {
        const c = canvasRef.current;
        draftUpdate.preview_url = await getCanvasPreview(c);
        draftUpdate.design_transform = {
          left: designObjRef.current.left,
          top: designObjRef.current.top,
          scaleX: designObjRef.current.scaleX,
          scaleY: designObjRef.current.scaleY,
          angle: designObjRef.current.angle,
          zoom: c.getZoom() || 1,
        };
      }

      addToCart({
        template_product_id: null,
        brand: draft.brand,
        model: draft.model,
        product: draft.product,
        design_url: draftUpdate.design_url,
        preview_url: draftUpdate.preview_url,
        design_transform: draftUpdate.design_transform,
        template_id: draftUpdate.template_id,
        quantity: 1,
      });
      
      toast.success("Design added to cart");
    } catch (e) {
      toast.error("Failed to add to cart");
    }
  };

  const handleContinue = async () => {
    if (!uploadedUrl) return;
    const c = canvasRef.current;
    c.renderAll();
    const dataUrl = c.toDataURL({ format: "png", quality: 0.9 });
    const blob = await (await fetch(dataUrl)).blob();
    const form = new FormData();
    form.append("file", new File([blob], "preview.png", { type: "image/png" }));
    const r = await api.post("/upload/preview", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setDraft({
      preview_url: r.data.url,
      design_url: uploadedUrl,
      design_transform: captureTransform(),
      template_id: template?.id || null,
      brand,
      model,
      product,
    });
    onDone();
  };

  return (
    <div data-testid="design-step">
      <div className="label-eyebrow">Step 04 · Live customizer</div>
      <h1 className="font-display text-4xl lg:text-5xl mt-3 mb-8">
        Make it yours.
      </h1>
      {!templateReady ? (
        <div className="text-white/50 text-sm py-20 text-center">Loading canvas…</div>
      ) : (
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 glass rounded-2xl overflow-hidden min-h-[400px] lg:min-h-[600px] relative flex flex-col items-center justify-center p-4">
          <div
            ref={canvasContainerRef}
            className="w-full max-w-full flex justify-center items-center"
          >
            <div className="relative inline-block max-w-full">
              {!useTemplate && (
                <div className="absolute inset-0 pointer-events-none z-10 rounded-[44px] border-[6px] border-zinc-900 shadow-[inset_0_0_40px_rgba(0,0,0,0.6)]" />
              )}
              <canvas ref={canvasElRef} className={`block max-w-full ${useTemplate ? "rounded-lg" : "rounded-[40px]"}`} />
            </div>
          </div>
          <div className="absolute bottom-4 left-4 font-mono text-[10px] uppercase tracking-widest text-white/40">
            {brand.name} · {model.name} · {product.name}
          </div>
        </div>

        <div className="lg:col-span-4 glass rounded-2xl p-6 flex flex-col gap-5">
          <div>
            <div className="label-eyebrow mb-3">Upload artwork</div>
            <div
              {...getRootProps()}
              data-testid="dropzone"
              className={`glass-2 rounded-xl p-6 text-center cursor-pointer border border-dashed ${isDragActive ? "border-brand bg-brand/5" : "border-white/15"}`}
            >
              <input {...getInputProps()} />
              <Upload className="w-6 h-6 mx-auto text-brand" />
              <div className="mt-3 text-sm">
                Drop image here or <span className="text-brand">browse</span>
              </div>
              <div className="text-xs text-white/40 mt-1">JPG · PNG · WEBP</div>
            </div>
            {uploading && (
              <div className="text-xs text-white/50 mt-2">Uploading…</div>
            )}
          </div>

          <div>
            <div className="label-eyebrow mb-3">Adjust</div>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => zoom(1.1)}
                data-testid="zoom-in"
                className="glass-2 rounded-lg p-3 grid place-items-center hover:bg-white/10"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => zoom(0.9)}
                data-testid="zoom-out"
                className="glass-2 rounded-lg p-3 grid place-items-center hover:bg-white/10"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={rotate}
                data-testid="rotate"
                className="glass-2 rounded-lg p-3 grid place-items-center hover:bg-white/10"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onClick={clearImg}
                data-testid="clear-img"
                className="glass-2 rounded-lg p-3 grid place-items-center hover:bg-white/10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-white/40 mt-2">
              Drag image inside canvas to reposition. Artwork is clipped away from all mask zones.
            </div>
          </div>

          <div className="glass-2 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-sm text-white/60">
              <span>Product</span>
              <span className="font-mono">₹{product.price}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-white/60">
              <span>Shipping</span>
              <span className="font-mono">₹{SHIPPING_FEE}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div className="font-mono text-xs text-white/40">Total</div>
              <div className="font-display text-2xl">₹{product.price + SHIPPING_FEE}</div>
            </div>
            <div className="text-xs text-white/40 text-right">
              Pan-India delivery · 3–5 days
            </div>
          </div>

          <div className="flex gap-3">
            <button
              data-testid="add-to-cart-btn"
              onClick={handleAddToCart}
              disabled={!uploadedUrl}
              className={`flex-1 py-4 bg-white/10 hover:bg-white/20 text-white font-medium rounded-xl flex items-center justify-center gap-2 transition-colors ${!uploadedUrl ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              <ShoppingBag className="w-5 h-5" />
              Add to Cart
            </button>
            <button
              data-testid="continue-checkout"
              onClick={handleContinue}
              disabled={!uploadedUrl}
              className={`flex-1 py-4 btn-primary rounded-xl flex items-center justify-center gap-2 ${!uploadedUrl ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              Buy Now <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
