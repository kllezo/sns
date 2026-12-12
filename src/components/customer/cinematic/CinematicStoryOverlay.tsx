import React from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';

interface CinematicStoryOverlayProps {
  scrollProgress: number; // 0.0 to 1.0
  onExploreHarvest: () => void;
  onDiscoverStory: () => void;
  onExploreRice: () => void;
}

export const CinematicStoryOverlay: React.FC<CinematicStoryOverlayProps> = ({
  scrollProgress,
  onExploreHarvest,
  onDiscoverStory,
  onExploreRice,
}) => {
  // Helper to compute smooth opacity and transform for each story chapter
  const getChapterState = (center: number, width: number = 0.16) => {
    const dist = Math.abs(scrollProgress - center);
    if (dist > width) return { opacity: 0, pointerEvents: 'none' as const, transform: 'translateY(24px)' };
    const factor = Math.max(0, 1 - dist / width);
    const ease = Math.sin(factor * (Math.PI / 2));
    return {
      opacity: ease,
      pointerEvents: (ease > 0.4 ? 'auto' : 'none') as 'auto' | 'none',
      transform: `translateY(${(1 - ease) * 20}px)`,
    };
  };

  const heroState = getChapterState(0.06, 0.08);
  const harvestState = getChapterState(0.24, 0.08);
  const grainState = getChapterState(0.44, 0.08);
  const craftState = getChapterState(0.64, 0.08);
  const tableState = getChapterState(0.82, 0.08);

  return (
    <div className="relative z-10 w-full min-h-[480vh] pointer-events-none">
      {/* CHAPTER 01: HERO (0 - 18%) */}
      <div
        className="fixed inset-0 flex items-center justify-start p-6 sm:p-16 lg:p-24 transition-all duration-300"
        style={heroState}
      >
        <div className="max-w-xl text-left space-y-6 bg-stone-950/40 p-8 sm:p-10 rounded-3xl backdrop-blur-md border border-amber-900/30">
          <p className="text-xs uppercase tracking-widest text-amber-300 font-semibold">
            Single Variety Telangana Paddy
          </p>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold font-display text-[#fbf5e9] tracking-tight leading-[1.08] text-balance">
            From the soil.<br />
            To something extraordinary.
          </h1>

          <p className="text-sm sm:text-base text-stone-200/90 max-w-lg leading-relaxed font-normal">
            Naturally aged grains. Carefully selected harvests. Authentic Telangana taste, delivered to your kitchen.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onExploreHarvest}
              className="w-full sm:w-auto h-12 px-7 rounded-full bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer shadow-lg shadow-amber-900/30 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <span>Explore Our Harvest</span>
              <ArrowDown className="w-4 h-4 text-stone-950" />
            </button>

            <button
              type="button"
              onClick={onDiscoverStory}
              className="w-full sm:w-auto h-12 px-7 rounded-full bg-stone-900/60 hover:bg-stone-800/80 backdrop-blur-md text-[#fbf5e9] font-medium text-sm border border-stone-600/60 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              Discover Our Story
            </button>
          </div>
        </div>
      </div>

      {/* CHAPTER 02: THE HARVEST (18 - 36%) */}
      <div
        className="fixed inset-0 flex items-center justify-start p-6 sm:p-16 lg:p-24 transition-all duration-300"
        style={harvestState}
      >
        <div className="max-w-xl space-y-4 bg-stone-950/40 p-8 rounded-3xl backdrop-blur-md border border-amber-900/30">
          <span className="text-xs font-bold text-amber-300 tracking-wider">
            01 — THE HARVEST
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-[#fbf5e9] leading-tight">
            Every grain begins somewhere.
          </h2>
          <p className="text-sm sm:text-base text-stone-200/90 leading-relaxed font-normal">
            Nurtured by monsoon waters and the fertile Godavari basin soils, our single-variety paddy ripens slowly under the golden Telangana sun.
          </p>
        </div>
      </div>

      {/* CHAPTER 03: THE GRAIN (36 - 54%) */}
      <div
        className="fixed inset-0 flex items-center justify-end p-6 sm:p-16 lg:p-24 transition-all duration-300"
        style={grainState}
      >
        <div className="max-w-xl space-y-4 bg-stone-950/40 p-8 rounded-3xl backdrop-blur-md border border-amber-900/30 text-right sm:text-left">
          <span className="text-xs font-bold text-amber-300 tracking-wider">
            02 — THE GRAIN
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-[#fbf5e9] leading-tight">
            Selected with care. Prepared with patience.
          </h2>
          <p className="text-sm sm:text-base text-stone-200/90 leading-relaxed font-normal">
            Naturally cured for 12 to 24 months in humidity-controlled warehouses. Moisture stabilizes, starches mature, and each grain prepares to expand up to 2.5 times without stickiness.
          </p>
        </div>
      </div>

      {/* CHAPTER 04: THE CRAFT (54 - 72%) */}
      <div
        className="fixed inset-0 flex items-center justify-start p-6 sm:p-16 lg:p-24 transition-all duration-300"
        style={craftState}
      >
        <div className="max-w-xl space-y-4 bg-stone-950/40 p-8 rounded-3xl backdrop-blur-md border border-amber-900/30">
          <span className="text-xs font-bold text-amber-300 tracking-wider">
            03 — THE CRAFT
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-[#fbf5e9] leading-tight">
            Authenticity isn't manufactured. It's preserved.
          </h2>
          <p className="text-sm sm:text-base text-stone-200/90 leading-relaxed font-normal">
            Dual-pass Japanese sortex optical cleansing isolates damaged seeds and pebbles, while leaving wholesome bran nutrients untouched. Zero chemical gloss or synthetic wax.
          </p>
        </div>
      </div>

      {/* CHAPTER 05: THE TABLE (72 - 90%) */}
      <div
        className="fixed inset-0 flex items-center justify-center p-6 sm:p-12 transition-all duration-300"
        style={tableState}
      >
        <div className="max-w-2xl text-center space-y-5 bg-stone-950/40 p-8 rounded-3xl backdrop-blur-md border border-amber-900/30">
          <span className="text-xs font-bold text-amber-300 tracking-wider">
            04 — THE TABLE
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-[#fbf5e9] leading-tight">
            From our harvest to your home.
          </h2>
          <p className="text-sm sm:text-base text-stone-200/90 leading-relaxed font-normal max-w-lg mx-auto">
            Aromatic, fluffy, separated grains that transform everyday dinners into celebratory feasts.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={onExploreRice}
              className="h-12 px-8 rounded-full bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-sm inline-flex items-center gap-2 transition-transform active:scale-95 cursor-pointer shadow-lg shadow-amber-900/30 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <span>Explore SNS Rice</span>
              <ArrowRight className="w-4 h-4 text-stone-950" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

