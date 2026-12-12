import React, { useRef } from 'react';
import { db } from '../../services/db';
import { HydratedProduct, HydratedProductVariant } from '../../types/database';
import { ProductCard } from '../../components/customer/ProductCard';
import { useRouter } from '../../context/RouterContext';
import { CinematicScrollVideoExperience } from '../../components/customer/cinematic/CinematicScrollVideoExperience';

interface HomePageProps {
  onOpenDetails: (product: HydratedProduct, variant: HydratedProductVariant) => void;
}

const CATEGORY_ROUTES: Record<string, string> = {
  'rice-grains': '/rice',
  'dals-pulses': '/pulses',
  'edible-oils-ghee': '/oils',
  'atta-flours': '/flours',
  'sugar-spices': '/spices',
};

const SectionHeader: React.FC<{ title: string; note?: string; action?: string; onAction?: () => void }> = ({
  title,
  note,
  action,
  onAction,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-stone-300 pb-4">
    <div>
      <h2 className="text-2xl sm:text-4xl font-semibold font-display text-stone-950">{title}</h2>
      {note && <p className="text-sm text-stone-600 mt-1.5">{note}</p>}
    </div>
    {action && (
      <button
        type="button"
        onClick={onAction}
        className="self-start sm:self-auto text-sm font-medium text-amber-900 underline underline-offset-4 decoration-amber-900/30 hover:decoration-amber-900 cursor-pointer"
      >
        {action}
      </button>
    )}
  </div>
);

export const HomePage: React.FC<HomePageProps> = ({ onOpenDetails }) => {
  const { navigate } = useRouter();
  const storeRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLElement>(null);

  const visibleProducts = db.getHydratedProducts().filter((p) => p.availability !== 'HIDDEN');
  const snsRice = visibleProducts.filter((p) => p.brand.is_in_house && p.category.slug === 'rice-grains').slice(0, 4);
  const staples = visibleProducts.filter((p) => p.category.slug !== 'rice-grains').slice(0, 4);
  const categories = db
    .getCategories()
    .map((c) => ({ ...c, count: visibleProducts.filter((p) => p.category_id === c.id).length }))
    .filter((c) => c.count > 0);

  return (
    <div className="relative w-full">
      <CinematicScrollVideoExperience
        onExploreStore={() => storeRef.current?.scrollIntoView({ behavior: 'smooth' })}
        onDiscoverStory={() => storyRef.current?.scrollIntoView({ behavior: 'smooth' })}
      />

      <div
        id="store"
        ref={storeRef}
        className="relative z-20 scroll-mt-24 bg-[#fcf9f2] text-stone-900 px-4 sm:px-8 lg:px-12 pt-14 sm:pt-20 pb-20 space-y-16 sm:space-y-24"
      >
        {/* Categories */}
        <section className="max-w-7xl mx-auto space-y-6">
          <SectionHeader title="Shop by category" action="See everything" onAction={() => navigate('/groceries')} />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(CATEGORY_ROUTES[cat.slug] ?? '/groceries')}
                className="group text-left p-4 sm:p-5 rounded-xl bg-white border border-stone-200 hover:border-stone-400 transition-colors cursor-pointer"
              >
                <span className="block font-semibold text-stone-900 text-sm sm:text-base">{cat.name}</span>
                <span className="block text-xs text-stone-500 mt-1">
                  {cat.count} {cat.count === 1 ? 'product' : 'products'}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* SNS rice */}
        {snsRice.length > 0 && (
          <section className="max-w-7xl mx-auto space-y-6">
            <SectionHeader
              title="SNS aged rice"
              note="Our own rice, aged 12 to 24 months before milling."
              action="All rice"
              onAction={() => navigate('/rice')}
            />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {snsRice.map((p) => (
                <ProductCard key={p.id} product={p} onOpenDetails={onOpenDetails} />
              ))}
            </div>
          </section>
        )}

        {/* Story */}
        <section
          id="story"
          ref={storyRef}
          className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_1fr] gap-10 lg:gap-16 items-start scroll-mt-24"
        >
          <div className="space-y-4">
            <h2 className="text-3xl sm:text-5xl font-semibold font-display text-stone-950 leading-tight">
              A rice mill in Nizamabad, selling direct.
            </h2>
            <p className="text-stone-700 leading-relaxed max-w-xl">
              We buy paddy from farmers around Nizamabad and the Godavari basin, mill it ourselves and store it until
              it has aged properly. Selling direct means you get the same rice we supply to caterers and kirana
              shops, without the extra hands in between.
            </p>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-px bg-stone-300 border border-stone-300 rounded-xl overflow-hidden">
            {[
              ['12–24 months', 'How long our rice ages before it is packed. Older rice cooks longer and stays separate.'],
              ['No polishing', 'We skip the chemical polish, so the grain keeps its natural oils and smell.'],
              ['Traceable lots', 'Every bag carries a batch number that maps back to the farm cluster it came from.'],
            ].map(([k, v]) => (
              <div key={k} className="bg-[#fcf9f2] p-5">
                <dt className="font-display text-xl font-semibold text-stone-950">{k}</dt>
                <dd className="text-sm text-stone-600 mt-1 leading-relaxed">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Staples */}
        {staples.length > 0 && (
          <section className="max-w-7xl mx-auto space-y-6">
            <SectionHeader
              title="Dals, oils and atta"
              note="The rest of the kitchen, from mills we buy from directly."
              action="Shop staples"
              onAction={() => navigate('/groceries')}
            />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {staples.map((p) => (
                <ProductCard key={p.id} product={p} onOpenDetails={onOpenDetails} />
              ))}
            </div>
          </section>
        )}

        {/* Delivery */}
        <section className="max-w-7xl mx-auto rounded-2xl bg-stone-900 text-stone-100 px-6 py-8 sm:px-10 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-semibold font-display text-[#fbf5e9]">Delivered across Telangana</h2>
            <p className="text-sm text-stone-400">
              Free delivery above ₹499 · Dispatched in 24–48 hours · UPI, card or cash on delivery
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/groceries')}
            className="self-start lg:self-auto h-11 px-6 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm cursor-pointer"
          >
            Start shopping
          </button>
        </section>
      </div>
    </div>
  );
};
