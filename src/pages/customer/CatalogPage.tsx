import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../services/db';
import { HydratedProduct, HydratedProductVariant } from '../../types/database';
import { ProductCard } from '../../components/customer/ProductCard';
import { useRouter } from '../../context/RouterContext';
import { Filter, Check, X, Search } from 'lucide-react';

interface CatalogPageProps {
  initialCategorySlug?: string; // e.g. 'rice-grains', 'dals-pulses', etc.
  pageTitle?: string;
  onOpenDetails: (product: HydratedProduct, variant: HydratedProductVariant) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  initialCategorySlug,
  pageTitle = 'Groceries',
  onOpenDetails,
}) => {
  const { navigate, query } = useRouter();
  const products = db.getHydratedProducts();
  const brands = db.getBrands();
  const categories = db.getCategories();

  // Filter States
  const [searchQuery, setSearchQuery] = useState(query.q || '');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>(
    initialCategorySlug || 'ALL'
  );

  React.useEffect(() => {
    setSelectedCategorySlug(initialCategorySlug || 'ALL');
  }, [initialCategorySlug]);

  React.useEffect(() => {
    if (query.q !== undefined) {
      setSearchQuery(query.q);
    }
  }, [query.q]);

  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([]);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [onlySnsInHouse, setOnlySnsInHouse] = useState(false);
  const [priceRange, setPriceRange] = useState<'ALL' | 'UNDER_500' | '500_1500' | 'ABOVE_1500'>('ALL');
  const [sortBy, setSortBy] = useState<'POPULARITY' | 'PRICE_ASC' | 'PRICE_DESC' | 'DISCOUNT_DESC' | 'NAME_ASC'>('POPULARITY');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(Boolean(query.q));

  // Lock body scroll when mobile filter is open
  React.useEffect(() => {
    if (isMobileFilterOpen) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = orig;
      };
    }
  }, [isMobileFilterOpen]);

  // Toggle brand selection
  const toggleBrand = (brandId: string) => {
    setSelectedBrandIds((prev) =>
      prev.includes(brandId) ? prev.filter((id) => id !== brandId) : [...prev, brandId]
    );
  };

  const resetFilters = () => {
    setSelectedBrandIds([]);
    setSelectedCategorySlug(initialCategorySlug || 'ALL');
    setOnlyInStock(false);
    setOnlyOffers(false);
    setOnlySnsInHouse(false);
    setPriceRange('ALL');
    setSearchQuery('');
  };

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Exclude products explicitly hidden by admin
        if (p.availability === 'HIDDEN') return false;

        // Search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = p.name.toLowerCase().includes(q);
          const matchesBrand = p.brand.name.toLowerCase().includes(q);
          const matchesCategory = p.category.name.toLowerCase().includes(q);
          const matchesVariant = p.variants.some((v) => v.variant_name.toLowerCase().includes(q));
          if (!matchesName && !matchesBrand && !matchesCategory && !matchesVariant) return false;
        }

        // Category filter
        if (selectedCategorySlug !== 'ALL' && p.category.slug !== selectedCategorySlug) {
          return false;
        }

        // Brand filter
        if (selectedBrandIds.length > 0 && !selectedBrandIds.includes(p.brand_id)) {
          return false;
        }

        // SNS In-House only
        if (onlySnsInHouse && !p.brand.is_in_house) {
          return false;
        }

        // Offers only (any variant with MRP > selling_price)
        if (onlyOffers) {
          const hasDiscount = p.variants.some((v) => v.mrp > v.selling_price);
          if (!hasDiscount) return false;
        }

        // In Stock filter
        if (onlyInStock) {
          const hasStock = p.variants.some((v) => (v.inventory?.on_hand_qty || 0) > 0);
          if (!hasStock) return false;
        }

        // Price range filter
        if (priceRange !== 'ALL') {
          const minPrice = Math.min(...p.variants.map((v) => v.selling_price));
          if (priceRange === 'UNDER_500' && minPrice >= 500) return false;
          if (priceRange === '500_1500' && (minPrice < 500 || minPrice > 1500)) return false;
          if (priceRange === 'ABOVE_1500' && minPrice <= 1500) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const aMinPrice = Math.min(...a.variants.map((v) => v.selling_price));
        const bMinPrice = Math.min(...b.variants.map((v) => v.selling_price));

        if (sortBy === 'PRICE_ASC') return aMinPrice - bMinPrice;
        if (sortBy === 'PRICE_DESC') return bMinPrice - aMinPrice;
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name);

        if (sortBy === 'DISCOUNT_DESC') {
          const aMaxDiscount = Math.max(...a.variants.map((v) => v.mrp - v.selling_price));
          const bMaxDiscount = Math.max(...b.variants.map((v) => v.mrp - v.selling_price));
          return bMaxDiscount - aMaxDiscount;
        }

        // Popularity: SNS in-house first, then featured
        if (a.brand.is_in_house && !b.brand.is_in_house) return -1;
        if (!a.brand.is_in_house && b.brand.is_in_house) return 1;
        return 0;
      });
  }, [
    products,
    searchQuery,
    selectedCategorySlug,
    selectedBrandIds,
    onlySnsInHouse,
    onlyOffers,
    onlyInStock,
    priceRange,
    sortBy,
  ]);

  const activeFiltersCount =
    selectedBrandIds.length +
    (selectedCategorySlug !== 'ALL' && selectedCategorySlug !== initialCategorySlug ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (onlyOffers ? 1 : 0) +
    (onlySnsInHouse ? 1 : 0) +
    (priceRange !== 'ALL' ? 1 : 0);

  // Render Filter Sidebar / Drawer Content
  const renderFilterControls = () => (
    <div className="space-y-6 text-xs text-slate-800">
      {/* Reset Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
          
          <span>Filters</span>
        </div>
        <button
          onClick={resetFilters}
          className="text-[11px] font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 transition-colors"
        >
           Reset All
        </button>
      </div>

      {/* Quick Toggle: SNS In-House */}
      <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2">
            
            <span className="font-bold text-amber-950 text-xs">
              SNS In-House Brand
            </span>
          </div>
          <input
            type="checkbox"
            checked={onlySnsInHouse}
            onChange={(e) => setOnlySnsInHouse(e.target.checked)}
            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
          />
        </label>
      </div>

      {/* Quick Toggle: Offers & Discounts */}
      <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2">
            
            <span className="font-bold text-emerald-950 text-xs">
              On Offer / Discounted
            </span>
          </div>
          <input
            type="checkbox"
            checked={onlyOffers}
            onChange={(e) => setOnlyOffers(e.target.checked)}
            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
          />
        </label>
      </div>

      {/* Quick Toggle: In Stock Only */}
      <div>
        <label className="flex items-center justify-between cursor-pointer p-2 rounded-xl hover:bg-slate-50">
          <span className="font-semibold text-slate-700">In Stock Items Only</span>
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
          />
        </label>
      </div>

      {/* Categories Filter */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
          Categories
        </h4>
        <div className="space-y-1">
          <button
            onClick={() => setSelectedCategorySlug('ALL')}
            className={`w-full text-left px-3 py-2 rounded-xl font-medium transition-colors ${
 selectedCategorySlug === 'ALL'
 ? 'bg-amber-100 text-amber-900 font-bold'
 : 'text-slate-600 hover:bg-slate-50'
 }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategorySlug(c.slug)}
              className={`w-full text-left px-3 py-2 rounded-xl font-medium transition-colors flex items-center justify-between ${
 selectedCategorySlug === c.slug
 ? 'bg-amber-100 text-amber-900 font-bold'
 : 'text-slate-600 hover:bg-slate-50'
 }`}
            >
              <span>{c.name}</span>
              {selectedCategorySlug === c.slug && <Check className="w-3.5 h-3.5 text-amber-700" />}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range Filter */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
          Price Range
        </h4>
        <div className="space-y-1">
          {[
            { id: 'ALL', label: 'Any Price' },
            { id: 'UNDER_500', label: 'Under ₹500' },
            { id: '500_1500', label: '₹500 – ₹1,500' },
            { id: 'ABOVE_1500', label: '₹1,500 and above' },
          ].map((pr) => (
            <button
              key={pr.id}
              onClick={() => setPriceRange(pr.id as any)}
              className={`w-full text-left px-3 py-2 rounded-xl font-medium transition-colors flex items-center justify-between ${
 priceRange === pr.id
 ? 'bg-amber-100 text-amber-900 font-bold'
 : 'text-slate-600 hover:bg-slate-50'
 }`}
            >
              <span>{pr.label}</span>
              {priceRange === pr.id && <Check className="w-3.5 h-3.5 text-amber-700" />}
            </button>
          ))}
        </div>
      </div>

      {/* Brands Filter */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
          Brands
        </h4>
        <div className="space-y-1">
          {brands.map((b) => {
            const isSelected = selectedBrandIds.includes(b.id);
            return (
              <label
                key={b.id}
                className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleBrand(b.id)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <span className={`text-xs ${isSelected ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
                    {b.name}
                  </span>
                </div>
                {b.is_in_house && (
                  <span className="text-[10px] text-amber-600 font-bold uppercase tracking-wider">
                    In-House
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-20">
      {/* Compact Header & Clean Control Row */}
      <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold text-slate-900 tracking-tight font-heading">
              {pageTitle}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500">
              <strong className="text-slate-800 tabular-nums">{filteredProducts.length}</strong> {filteredProducts.length === 1 ? "product" : "products"}
            </p>
          </div>
          {searchQuery && (
            <span className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 font-semibold truncate max-w-[140px]">
              Query: "{searchQuery}"
            </span>
          )}
        </div>

        {/* Required Mobile Layout Order: [ FILTERS ] [ SEARCH ICON / FIELD ] [ SORT BY ] */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 w-full">
          {/* 1. FILTERS (Far Left) */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className={`px-3 py-2 h-10 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 border ${
 activeFiltersCount > 0
 ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
 : 'bg-slate-100 border-slate-200/80 text-slate-800 hover:bg-slate-200'
 }`}
            aria-label="Open Filters"
          >
            
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span className="w-4.5 h-4.5 rounded-full bg-amber-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* 2. SEARCH (Middle - expands between Filters and Sort By) */}
          {!isSearchExpanded && !searchQuery ? (
            <button
              type="button"
              onClick={() => setIsSearchExpanded(true)}
              className="flex-1 h-10 px-2.5 sm:px-3 bg-slate-100 hover:bg-slate-200 border border-slate-200/80 rounded-xl flex items-center justify-center sm:justify-start gap-1.5 text-slate-400 hover:text-slate-600 text-xs transition-colors cursor-pointer min-w-0"
              aria-label="Expand search"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="hidden xs:inline text-slate-400 text-xs truncate">Search staples...</span>
            </button>
          ) : (
            <div className="flex-1 relative flex items-center h-10 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                autoFocus
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-full bg-slate-50 border border-amber-500 focus:bg-white text-xs rounded-xl pl-8 sm:pl-9 pr-7 text-slate-800 placeholder-slate-400 focus:outline-none transition-all shadow-2xs min-w-0"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSearchExpanded(false)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  aria-label="Collapse search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* 3. SORT BY (Far Right) */}
          <div className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 border border-slate-200/80 rounded-xl px-2 sm:px-2.5 h-10 text-xs shrink-0 cursor-pointer">
            
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer text-xs pr-1"
              aria-label="Sort products by"
            >
              <option value="POPULARITY">Featured</option>
              <option value="PRICE_ASC">Price: Low to High</option>
              <option value="PRICE_DESC">Price: High to Low</option>
              <option value="DISCOUNT_DESC">Savings</option>
              <option value="NAME_ASC">Name A-Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-8 items-start">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden lg:block bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs sticky top-24">
          {renderFilterControls()}
        </aside>

        {/* Product Grid Area: 2 Columns on Mobile, 3 on Desktop */}
        <div className="lg:col-span-3 space-y-6">
          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center text-slate-400 space-y-4">
              <div>
                <h3 className="font-bold text-slate-800 text-sm sm:text-base">{onlyInStock || onlyOffers || onlySnsInHouse ? 'No matches' : 'Nothing here yet'}</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {onlyInStock || onlyOffers || onlySnsInHouse
                    ? 'No products match these filters.'
                    : "We're still stocking this aisle. Have a look at the rest of the store."}
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 transition-colors shadow-2xs cursor-pointer"
              >
                See all products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5">
              {filteredProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onOpenDetails={(prod) => navigate(`/products/${prod.slug}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Bottom Drawer / Sheet */}
      {isMobileFilterOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
            {/* Backdrop */}
            <div
              onClick={() => setIsMobileFilterOpen(false)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
              aria-hidden="true"
            />

            {/* Slide-Up Bottom Sheet */}
            <div className="relative w-full max-h-[85vh] bg-white rounded-t-3xl shadow-sm flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200 z-10">
              {/* Drawer Header */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  
                  <span>Filter Products</span>
                  {activeFiltersCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-semibold tabular-nums">
                      {activeFiltersCount}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer touch-target"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Filters */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {renderFilterControls()}
              </div>

              {/* Apply Button */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0 pb-safe">
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm cursor-pointer transition-colors"
                >
                  Show {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
