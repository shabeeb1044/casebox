import ProductTypeShowcase from "./ProductTypeShowcase";

/** Home page: two auto-scrolling product rows only. */
export default function FeaturedTemplatesSlider() {
  return (
    <section className="py-16 lg:py-20 overflow-hidden" data-testid="featured-templates">
      <ProductTypeShowcase layout="slider" limit={12} className="max-w-7xl mx-auto px-6 lg:px-10" />
    </section>
  );
}
