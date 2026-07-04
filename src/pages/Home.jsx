import { Link } from "react-router-dom";
import { useState } from "react";
import { ArrowRight, Upload, Zap, Truck, Shield, Star, ChevronDown } from "lucide-react";
import VideoHero from "../components/VideoHero";
import OfferPopup from "../components/OfferPopup";
import FeaturedTemplatesSlider from "../components/FeaturedTemplatesSlider";
import CustomerGalleryStrip from "../components/gallery/CustomerGalleryStrip";
import CollectionCard from "../components/CollectionCard";
import { TEMPLATE_COLLECTIONS } from "../constants/templateProducts";
import { BrandLogoMarquee } from "../components/BrandLogos";

const STEPS = [
  { n: "01", t: "Choose your phone", d: "Pick brand and exact model." },
  { n: "02", t: "Upload your art", d: "JPG/PNG/WEBP. Drag, zoom, rotate." },
  { n: "03", t: "Preview & order", d: "Live 3D preview, pay via UPI." },
  { n: "04", t: "We print & ship", d: "Studio-grade UV printing." },
];

const TESTIMONIALS = [
  {
    n: "Aanya R.",
    h: "Made my late grandfather's painting into a case. Got teary-eyed.",
    r: 5,
  },
  { n: "Karan M.", h: "Print quality is genuinely insane. Sharp, vivid.", r: 5 },
  { n: "Ishita J.", h: "Ordered 6 for the squad. Everyone obsessed.", r: 5 },
];

const FAQ = [
  { q: "Can I buy a pre-designed case without uploading art?", a: "Yes — browse our Shop for ready-made templates. Pick your phone model and checkout in minutes." },
  { q: "How long does shipping take?", a: "Most orders ship within 24–48 hours and arrive in 3–5 business days across India. Flat ₹80 shipping on all orders." },
  { q: "What phones do you support?", a: "Apple, Samsung, Xiaomi, OnePlus, Vivo, Oppo, Google Pixel, Motorola, Nokia, Sony, Huawei, Honor, ASUS, Lenovo, Realme, Nothing, iQOO, and more flagship models." },
  { q: "Can I still design my own case?", a: "Absolutely. The custom designer works alongside our template shop — use whichever fits your style." },
];

export default function Home() {
  const [openFaq, setOpenFaq] = useState(null);

  return (
    <div data-testid="home-page">
      <OfferPopup />
      <VideoHero />

      <BrandLogoMarquee />

      <FeaturedTemplatesSlider />

      {/* Collections */}
      <section id="collections" className="max-w-7xl mx-auto px-6 lg:px-10 py-24">
        <div className="label-eyebrow">Collections</div>
        <h2 className="font-display text-4xl lg:text-5xl mt-3 mb-12">Curated drops.</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {TEMPLATE_COLLECTIONS.map((col) => (
            <CollectionCard key={col} collection={col} />
          ))}
        </div>
      </section>

      {/* About */}
      <section id="about-us" className="max-w-7xl mx-auto px-6 lg:px-10 py-16">
        <div className="glass rounded-3xl p-10 lg:p-16 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="label-eyebrow">Custom Designer</div>
            <h3 className="font-display text-3xl lg:text-4xl mt-3">
              Or create your own masterpiece.
            </h3>
            <p className="text-white/60 mt-4 max-w-md">
              Upload your art, position it perfectly on our live canvas, and preview on your exact phone model.
            </p>
            <Link
              to="/customize"
              data-testid="compat-cta"
              className="btn-primary inline-flex items-center gap-2 mt-8"
            >
              Start designing <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="w-full flex justify-center lg:justify-end">
            <img
              src="/images/phone_brands_casebox.webp"
              alt="Supported phone brands including Apple, Samsung, Xiaomi, and more"
              className="w-full max-w-sm sm:max-w-md lg:max-w-full h-auto object-contain"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="max-w-7xl mx-auto px-6 lg:px-10 py-24"
      >
        <div className="label-eyebrow">The Process</div>
        <h2 className="font-display text-4xl lg:text-5xl mt-3 mb-12">
          Four steps. Zero compromise.
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((s) => (
            <div
              key={s.n}
              data-testid={`step-${s.n}`}
              className="glass glass-hover rounded-2xl p-6"
            >
              <div className="font-mono text-xs text-brand">{s.n}</div>
              <div className="mt-6 font-display text-2xl">{s.t}</div>
              <p className="mt-2 text-sm text-white/60">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <CustomerGalleryStrip />

      {/* Testimonials */}
      <section
        id="testimonials"
        className="max-w-7xl mx-auto px-6 lg:px-10 py-24"
      >
        <div className="label-eyebrow">Customer Stories</div>
        <h2 className="font-display text-4xl lg:text-5xl mt-3 mb-12">
          Loved by 12,000+ creators.
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <div
              key={i}
              className="glass rounded-2xl p-8"
              data-testid={`testimonial-${i}`}
            >
              <div className="flex gap-1 mb-4">
                {Array.from({ length: t.r }).map((_, k) => (
                  <Star
                    key={k}
                    className="w-4 h-4 fill-brand text-brand"
                  />
                ))}
              </div>
              <p className="text-white/80 leading-relaxed">"{t.h}"</p>
              <div className="mt-6 font-mono text-xs uppercase tracking-widest text-white/40">
                {t.n}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-6 lg:px-10 py-24">
        <div className="label-eyebrow text-center">FAQ</div>
        <h2 className="font-display text-4xl lg:text-5xl mt-3 mb-12 text-center">
          Questions? Answered.
        </h2>
        <div className="space-y-3">
          {FAQ.map((item, i) => (
            <div key={i} className="glass rounded-xl overflow-hidden" data-testid={`faq-${i}`}>
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] transition-colors"
              >
                <span className="font-medium pr-4">{item.q}</span>
                <ChevronDown className={`w-5 h-5 flex-shrink-0 text-white/40 transition-transform ${openFaq === i ? "rotate-180" : ""}`} />
              </button>
              {openFaq === i && (
                <div className="px-5 pb-5 text-sm text-white/60 leading-relaxed border-t border-white/[0.06] pt-4">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Features strip */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid md:grid-cols-3 gap-6">
        {[
          { i: Zap, t: "Studio-grade UV print", d: "1200dpi vibrant output" },
          { i: Shield, t: "Drop-tested shell", d: "Military-grade protection" },
          { i: Truck, t: "Pan-India shipping", d: "Flat ₹80 · delivered in 3–5 days" },
        ].map(({ i: Icon, t, d }, k) => (
          <div key={k} className="glass-2 rounded-2xl p-6 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-brand/15 border border-brand/30 grid place-items-center">
              <Icon className="w-5 h-5 text-brand-light" />
            </div>
            <div>
              <div className="font-medium">{t}</div>
              <div className="text-sm text-white/50">{d}</div>
            </div>
          </div>
        ))}
      </section>

      {/* Final CTA */}
      <section className="max-w-5xl mx-auto px-6 lg:px-10 py-24 text-center">
        <Upload className="w-10 h-10 text-brand-light mx-auto" />
        <h2 className="font-display text-4xl lg:text-6xl mt-6 tracking-tighter">
          Your art. Your case.
          <br />
          Forever.
        </h2>
        <div className="flex flex-wrap justify-center gap-4 mt-10">
          <Link
            to="/shop"
            data-testid="footer-shop-cta"
            className="btn-primary inline-flex items-center gap-2"
          >
            Browse templates <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/customize"
            data-testid="footer-cta"
            className="btn-secondary inline-flex items-center gap-2"
          >
            Design your own
          </Link>
        </div>
      </section>
    </div>
  );
}
