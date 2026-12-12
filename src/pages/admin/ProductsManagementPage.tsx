import React, { useState, useMemo } from 'react';
import { db } from '../../services/db';
import { HydratedProduct, HydratedProductVariant, Brand, Category, ProductAvailability } from '../../types/database';
import { useRouter } from '../../context/RouterContext';
import { ImageUploader } from '../../components/common/ImageUploader';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { QuantityInput } from '../../components/common/QuantityInput';
import { MoneyInput } from '../../components/common/MoneyInput';

const AvailabilityControl: React.FC<{
  currentStatus: ProductAvailability;
  onChange: (status: ProductAvailability) => void;
}> = ({ currentStatus, onChange }) => {
  return (
    <div className="inline-flex items-center rounded-xl bg-slate-100 p-0.5 border border-slate-200/90 shadow-2xs">
      <button
        type="button"
        onClick={() => onChange('AVAILABLE')}
        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
 currentStatus === 'AVAILABLE'
 ? 'bg-emerald-600 text-white shadow-2xs'
 : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
 }`}
        title="Set to Available (visible & purchasable)"
      >
        Available
      </button>
      <button
        type="button"
        onClick={() => onChange('SOLD_OUT')}
        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
 currentStatus === 'SOLD_OUT'
 ? 'bg-rose-600 text-white shadow-2xs'
 : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
 }`}
        title="Mark as Sold Out (visible but unpurchasable)"
      >
        Sold Out
      </button>
      <button
        type="button"
        onClick={() => onChange('HIDDEN')}
        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
 currentStatus === 'HIDDEN'
 ? 'bg-slate-800 text-white shadow-2xs'
 : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
 }`}
        title="Hide from Storefront"
      >
        Hidden
      </button>
    </div>
  );
};
import { Search, Filter, Edit2, Check, X, Trash2, Eye, Tag, Archive, FolderTree, ExternalLink } from 'lucide-react';

export const ProductsManagementPage: React.FC = () => {
  const { navigate } = useRouter();
  const products = db.getHydratedProducts();
  const brands = db.getBrands();
  const categories = db.getCategories();

  // Primary Tab: 'PRODUCTS' | 'VARIANTS' | 'BRANDS_CATEGORIES'
  const [activeCatalogTab, setActiveCatalogTab] = useState<'PRODUCTS' | 'VARIANTS' | 'BRANDS_CATEGORIES'>('PRODUCTS');
  const [brandCategorySubTab, setBrandCategorySubTab] = useState<'BRANDS' | 'CATEGORIES'>('BRANDS');

  // Filters State for Products & Variants
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('ALL');
  const [selectedBrandId, setSelectedBrandId] = useState('ALL');
  const [selectedStockFilter, setSelectedStockFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [selectedVisibility, setSelectedVisibility] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [selectedAvailability, setSelectedAvailability] = useState<'ALL' | 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN'>('ALL');
  const [sortBy, setSortBy] = useState<
    'RECENT' | 'NAME_ASC' | 'NAME_DESC' | 'PRICE_ASC' | 'PRICE_DESC' | 'STOCK_ASC' | 'STOCK_DESC' | 'MARGIN_DESC'
  >('RECENT');

  // Modal States for Contextual Creations
  const [isNewBrandModalOpen, setIsNewBrandModalOpen] = useState(false);
  const [brandName, setBrandName] = useState('');
  const [brandLogo, setBrandLogo] = useState('');
  const [brandDesc, setBrandDesc] = useState('');
  const [brandIsInHouse, setBrandIsInHouse] = useState(false);

  const [isNewCategoryModalOpen, setIsNewCategoryModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [categoryImage, setCategoryImage] = useState('');
  const [categoryDesc, setCategoryDesc] = useState('');

  // Safe Delete / Archive Modal State
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    entityType: 'product' | 'brand' | 'category';
    entityId: string;
    entityName: string;
    hasDependencies: boolean;
    reasons: string[];
  }>({
    isOpen: false,
    entityType: 'product',
    entityId: '',
    entityName: '',
    hasDependencies: false,
    reasons: [],
  });

  // Inline Price & Stock Editing for Variants Tab
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editPriceForm, setEditPriceForm] = useState({
    mrp: 0,
    selling_price: 0,
    wholesale_price: 0,
    purchase_cost: 0,
  });
  const [editStockQty, setEditStockQty] = useState<number>(0);

  const startEditPrice = (v: HydratedProductVariant) => {
    setEditingVariantId(v.id);
    setEditStockQty(v.inventory?.on_hand_qty || 0);
    setEditPriceForm({
      mrp: v.mrp,
      selling_price: v.selling_price,
      wholesale_price: v.wholesale_price,
      purchase_cost: v.purchase_cost,
    });
  };

  const saveEditPrice = (variantId: string) => {
    const v = allVariants.find((x) => x.id === variantId);
    const currentOnHand = v?.inventory?.on_hand_qty || 0;
    db.updateVariantPrice(variantId, editPriceForm);
    if (editStockQty !== currentOnHand) {
      const delta = editStockQty - currentOnHand;
      db.adjustStock(variantId, delta, 'Product variant stock adjustment');
    }
    setEditingVariantId(null);
  };

  // Safe Delete Handlers
  const handleRequestDeleteProduct = (product: HydratedProduct) => {
    const deps = db.checkProductDependencies(product.id);
    setDeleteModalState({
      isOpen: true,
      entityType: 'product',
      entityId: product.id,
      entityName: product.name,
      hasDependencies: deps.hasDependencies,
      reasons: deps.reasons,
    });
  };

  const handleRequestDeleteBrand = (brand: Brand) => {
    const deps = db.checkBrandDependencies(brand.id);
    setDeleteModalState({
      isOpen: true,
      entityType: 'brand',
      entityId: brand.id,
      entityName: brand.name,
      hasDependencies: deps.hasDependencies,
      reasons: deps.reasons,
    });
  };

  const handleRequestDeleteCategory = (category: Category) => {
    const deps = db.checkCategoryDependencies(category.id);
    setDeleteModalState({
      isOpen: true,
      entityType: 'category',
      entityId: category.id,
      entityName: category.name,
      hasDependencies: deps.hasDependencies,
      reasons: deps.reasons,
    });
  };

  const executeArchive = () => {
    if (deleteModalState.entityType === 'product') {
      db.archiveProduct(deleteModalState.entityId);
    } else if (deleteModalState.entityType === 'brand') {
      db.archiveBrand(deleteModalState.entityId);
    } else if (deleteModalState.entityType === 'category') {
      db.archiveCategory(deleteModalState.entityId);
    }
  };

  const executeDelete = () => {
    if (deleteModalState.entityType === 'product') {
      db.deleteProduct(deleteModalState.entityId);
    } else if (deleteModalState.entityType === 'brand') {
      db.deleteBrand(deleteModalState.entityId);
    } else if (deleteModalState.entityType === 'category') {
      db.deleteCategory(deleteModalState.entityId);
    }
  };

  // Create Brand Handler
  const handleCreateBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    db.addBrand({
      name: brandName.trim(),
      slug,
      is_in_house: brandIsInHouse,
      description: brandDesc.trim(),
      logo_url: brandLogo,
      is_active: true,
    });
    setIsNewBrandModalOpen(false);
    setBrandName('');
    setBrandLogo('');
    setBrandDesc('');
    setBrandIsInHouse(false);
  };

  // Create Category Handler
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;
    const slug = categorySlug.trim() || categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    db.addCategory({
      name: categoryName.trim(),
      slug,
      description: categoryDesc.trim(),
      image_url: categoryImage,
      display_order: categories.length + 1,
      is_active: true,
    });
    setIsNewCategoryModalOpen(false);
    setCategoryName('');
    setCategorySlug('');
    setCategoryImage('');
    setCategoryDesc('');
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchName = p.name.toLowerCase().includes(q);
          const matchBrand = p.brand.name.toLowerCase().includes(q);
          const matchCat = p.category.name.toLowerCase().includes(q);
          const matchVariant = p.variants.some((v) =>
            v.variant_name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q)
          );
          if (!matchName && !matchBrand && !matchCat && !matchVariant) return false;
        }

        if (selectedCategoryId !== 'ALL' && p.category_id !== selectedCategoryId) return false;
        if (selectedBrandId !== 'ALL' && p.brand_id !== selectedBrandId) return false;
        if (selectedVisibility === 'PUBLISHED' && !p.is_published) return false;
        if (selectedVisibility === 'DRAFT' && p.is_published) return false;

        if (selectedAvailability !== 'ALL') {
          const currentAvail = p.availability || 'AVAILABLE';
          if (currentAvail !== selectedAvailability) return false;
        }

        if (selectedStockFilter !== 'ALL') {
          const totalStock = p.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
          if (selectedStockFilter === 'IN_STOCK' && totalStock <= 0) return false;
          if (selectedStockFilter === 'OUT_OF_STOCK' && totalStock > 0) return false;
          if (selectedStockFilter === 'LOW_STOCK') {
            const hasLowStockVariant = p.variants.some((v) => {
              const onHand = v.inventory?.on_hand_qty || 0;
              return onHand > 0 && onHand <= (v.min_stock_alert || 5);
            });
            if (!hasLowStockVariant) return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name);
        if (sortBy === 'NAME_DESC') return b.name.localeCompare(a.name);
        const aMinPrice = Math.min(...a.variants.map((v) => v.selling_price), Infinity);
        const bMinPrice = Math.min(...b.variants.map((v) => v.selling_price), Infinity);
        if (sortBy === 'PRICE_ASC') return aMinPrice - bMinPrice;
        if (sortBy === 'PRICE_DESC') return bMinPrice - aMinPrice;
        const aStock = a.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
        const bStock = b.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
        if (sortBy === 'STOCK_ASC') return aStock - bStock;
        if (sortBy === 'STOCK_DESC') return bStock - aStock;
        return 0;
      });
  }, [products, searchTerm, selectedCategoryId, selectedBrandId, selectedStockFilter, selectedVisibility, selectedAvailability, sortBy]);

  // Flattened All Variants for Variants tab
  const allVariants = useMemo(() => {
    const list: HydratedProductVariant[] = [];
    products.forEach((p) => {
      p.variants.forEach((v) => list.push(v));
    });
    return list.filter((v) => {
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          v.variant_name.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.product.name.toLowerCase().includes(q) ||
          v.brand.name.toLowerCase().includes(q)
        );
      }
      if (selectedCategoryId !== 'ALL' && v.product.category_id !== selectedCategoryId) return false;
      if (selectedBrandId !== 'ALL' && v.product.brand_id !== selectedBrandId) return false;
      return true;
    });
  }, [products, searchTerm, selectedCategoryId, selectedBrandId]);

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* Safe Delete / Archive Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        entityName={deleteModalState.entityName}
        entityType={deleteModalState.entityType}
        hasDependencies={deleteModalState.hasDependencies}
        reasons={deleteModalState.reasons}
        onConfirmArchive={executeArchive}
        onConfirmDelete={executeDelete}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* 1. Header & Contextual Action Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">
              {products.length} Products • {allVariants.length} Pack Sizes
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Products
          </h1>
          <p className="text-xs text-slate-500">
            Products, pack sizes, prices and what shows in the store.
          </p>
        </div>

        {/* Primary & Contextual Secondary Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIsNewCategoryModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 hover:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            
            <span>+ New Category</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNewBrandModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 hover:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            
            <span>+ New Brand</span>
          </button>

          {/* Strong Accent Primary Action */}
          <button
            type="button"
            onClick={() => navigate('/admin/products/new')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            
            <span>+ New Product</span>
          </button>
        </div>
      </div>

      {/* 2. Top-Level Tab Switcher */}
      <div className="flex border-b border-slate-200 gap-1 bg-white px-4 pt-2 rounded-2xl shadow-2xs">
        <button
          onClick={() => setActiveCatalogTab('PRODUCTS')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeCatalogTab === 'PRODUCTS'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Products ({products.length})</span>
        </button>

        <button
          onClick={() => setActiveCatalogTab('VARIANTS')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeCatalogTab === 'VARIANTS'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Variants &amp; Pricing ({allVariants.length})</span>
        </button>

        <button
          onClick={() => setActiveCatalogTab('BRANDS_CATEGORIES')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeCatalogTab === 'BRANDS_CATEGORIES'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Brands &amp; Categories ({brands.length + categories.length})</span>
        </button>
      </div>

      {/* 3. TAB 1: PRODUCTS TABLE */}
      {activeCatalogTab === 'PRODUCTS' && (
        <div className="space-y-4">
          {/* Filter Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search products, brands, or pack sizes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Category Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">Category:</span>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Brand Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">Brand:</span>
              <select
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>

            {/* Stock Filter */}
            <select
              value={selectedStockFilter}
              onChange={(e) => setSelectedStockFilter(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Stock</option>
              <option value="IN_STOCK">In Stock Only</option>
              <option value="LOW_STOCK">Low Stock Alert</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>

            {/* Visibility Filter */}
            <select
              value={selectedVisibility}
              onChange={(e) => setSelectedVisibility(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Visibility</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>

            {/* Availability Status Filter */}
            <select
              value={selectedAvailability}
              onChange={(e) => setSelectedAvailability(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Status</option>
              <option value="AVAILABLE">Available</option>
              <option value="SOLD_OUT">Sold Out</option>
              <option value="HIDDEN">Hidden</option>
            </select>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500"
            >
              <option value="RECENT">Sort: Default</option>
              <option value="NAME_ASC">Name (A-Z)</option>
              <option value="NAME_DESC">Name (Z-A)</option>
              <option value="PRICE_ASC">Price (Low → High)</option>
              <option value="PRICE_DESC">Price (High → Low)</option>
              <option value="STOCK_DESC">Stock (High → Low)</option>
            </select>
          </div>

          {/* Mobile Product Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredProducts.map((p) => {
              const totalStock = p.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
              const minPrice = Math.min(...p.variants.map((v) => v.selling_price));
              const maxPrice = Math.max(...p.variants.map((v) => v.selling_price));
              const isLow = p.variants.some((v) => (v.inventory?.on_hand_qty || 0) <= (v.min_stock_alert || 5));

              return (
                <div key={p.id} className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs space-y-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={p.variants[0]?.image_urls[0] || 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=100'}
                      alt=""
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase text-amber-700 truncate">
                          {p.brand.name} • {p.category.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
 p.is_published
 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
 : 'bg-slate-100 text-slate-500'
 }`}
                        >
                          {p.is_published ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <h4
                        className="font-bold text-slate-900 text-xs mt-0.5 line-clamp-1 hover:text-amber-700 cursor-pointer"
                        onClick={() => navigate(`/products/${p.slug}`)}
                      >
                        {p.name}
                      </h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-semibold text-xs text-slate-900 font-heading tabular-nums">
                          {minPrice === maxPrice
                            ? `₹${minPrice.toLocaleString('en-IN')}`
                            : `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-[10px] text-slate-500">
                          {p.variants.length} pack{p.variants.length > 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-2">
                      <AvailabilityControl
                        currentStatus={p.availability || 'AVAILABLE'}
                        onChange={(newStatus) => db.updateProductAvailability(p.id, newStatus)}
                      />
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] tabular-nums ${
 totalStock <= 0
 ? 'bg-rose-100 text-rose-800'
 : isLow
 ? 'bg-amber-100 text-amber-800'
 : 'bg-emerald-100 text-emerald-800'
 }`}
                      >
                        {totalStock} on hand
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => navigate(`/products/${p.slug}`)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                        title="View Storefront"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteProduct(p)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredProducts.length === 0 && (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
                <p className="font-bold text-slate-600 text-xs">No products match your filter criteria.</p>
                <p className="text-[11px] text-slate-400 mt-1">Try clearing filters or search keywords.</p>
              </div>
            )}
          </div>

          {/* Desktop Products List Table (hidden md:block) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Brand</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-center">Variants</th>
                    <th className="py-3 px-4 text-right">Price Range</th>
                    <th className="py-3 px-4 text-center">Stock</th>
                    <th className="py-3 px-4 text-center">Availability</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((p) => {
                    const totalStock = p.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
                    const minPrice = Math.min(...p.variants.map((v) => v.selling_price));
                    const maxPrice = Math.max(...p.variants.map((v) => v.selling_price));
                    const isLow = p.variants.some((v) => (v.inventory?.on_hand_qty || 0) <= (v.min_stock_alert || 5));

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.variants[0]?.image_urls[0] || 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=100'}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                            <div>
                              <span className="font-bold text-slate-900 block hover:text-amber-700 cursor-pointer"
                                onClick={() => navigate(`/products/${p.slug}`)}
                              >
                                {p.name}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                Slug: /{p.slug}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {p.brand.is_in_house ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                              
                              {p.brand.name}
                            </span>
                          ) : (
                            p.brand.name
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          {p.category.name}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {p.variants.length} pack{p.variants.length > 1 ? 's' : ''}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 font-heading">
                          {minPrice === maxPrice
                            ? `₹${minPrice.toLocaleString('en-IN')}`
                            : `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
 totalStock <= 0
 ? 'bg-rose-100 text-rose-800'
 : isLow
 ? 'bg-amber-100 text-amber-800'
 : 'bg-emerald-100 text-emerald-800'
 }`}
                          >
                            {totalStock} units
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center">
                            <AvailabilityControl
                              currentStatus={p.availability || 'AVAILABLE'}
                              onChange={(newStatus) => db.updateProductAvailability(p.id, newStatus)}
                            />
                          </div>
                        </td>

                        {/* Contextual Action Menu */}
                        <td className="py-3.5 px-4 text-right relative">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                db.updateProduct(p.id, { is_published: !p.is_published });
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                              title={p.is_published ? 'Unpublish / Draft' : 'Publish'}
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRequestDeleteProduct(p)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Delete or Archive"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No products match your search or filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. TAB 2: VARIANTS & PRICING TABLE */}
      {activeCatalogTab === 'VARIANTS' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Variant / SKU</th>
                  <th className="py-3 px-4">Parent Product</th>
                  <th className="py-3 px-4 text-right">MRP ₹</th>
                  <th className="py-3 px-4 text-right">Selling Price ₹</th>
                  <th className="py-3 px-4 text-right text-slate-400">Purchase Cost ₹ (Admin)</th>
                  <th className="py-3 px-4 text-right">Gross Margin</th>
                  <th className="py-3 px-4 text-center">Stock</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allVariants.map((v) => {
                  const isEditing = editingVariantId === v.id;
                  const margin = v.selling_price - v.purchase_cost;
                  const marginPercent = v.selling_price > 0 ? (margin / v.selling_price) * 100 : 0;
                  const onHand = v.inventory?.on_hand_qty || 0;

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{v.variant_name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">SKU: {v.sku}</div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-700">
                        {v.product.name}
                      </td>

                      {/* MRP */}
                      <td className="py-3.5 px-4 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editPriceForm.mrp}
                            onChange={(e) => setEditPriceForm({ ...editPriceForm, mrp: Number(e.target.value) })}
                            className="w-20 px-2 py-1 border rounded text-right text-xs"
                          />
                        ) : (
                          <span className="text-slate-500 line-through">₹{v.mrp.toLocaleString('en-IN')}</span>
                        )}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3.5 px-4 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editPriceForm.selling_price}
                            onChange={(e) => setEditPriceForm({ ...editPriceForm, selling_price: Number(e.target.value) })}
                            className="w-20 px-2 py-1 border rounded text-right text-xs font-bold text-amber-700"
                          />
                        ) : (
                          <span className="font-bold text-slate-900 font-heading">₹{v.selling_price.toLocaleString('en-IN')}</span>
                        )}
                      </td>

                      {/* Purchase Cost (Admin-only) */}
                      <td className="py-3.5 px-4 text-right text-slate-500">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editPriceForm.purchase_cost}
                            onChange={(e) => setEditPriceForm({ ...editPriceForm, purchase_cost: Number(e.target.value) })}
                            className="w-20 px-2 py-1 border rounded text-right text-xs"
                          />
                        ) : (
                          <span>₹{v.purchase_cost.toLocaleString('en-IN')}</span>
                        )}
                      </td>

                      {/* Gross Margin */}
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                        ₹{margin.toLocaleString('en-IN')} ({marginPercent.toFixed(1)}%)
                      </td>

                      {/* Stock */}
                      <td className="py-3.5 px-4 text-center">
                        {isEditing ? (
                          <QuantityInput
                            value={editStockQty}
                            onChange={setEditStockQty}
                            min={0}
                            size="sm"
                            className="mx-auto"
                            ariaLabel="Variant stock units"
                          />
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-[11px] text-slate-800 tabular-nums">
                            {onHand} units
                          </span>
                        )}
                      </td>

                      {/* Edit Trigger */}
                      <td className="py-3.5 px-4 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => saveEditPrice(v.id)}
                              className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingVariantId(null)}
                              className="p-1 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEditPrice(v)}
                            className="p-1.5 rounded text-slate-400 hover:text-amber-700 hover:bg-slate-100"
                            title="Edit Price"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. TAB 3: BRANDS & CATEGORIES CONSOLIDATED */}
      {activeCatalogTab === 'BRANDS_CATEGORIES' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              onClick={() => setBrandCategorySubTab('BRANDS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
 brandCategorySubTab === 'BRANDS'
 ? 'bg-amber-600 text-white'
 : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
            >
              Brands ({brands.length})
            </button>
            <button
              onClick={() => setBrandCategorySubTab('CATEGORIES')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
 brandCategorySubTab === 'CATEGORIES'
 ? 'bg-amber-600 text-white'
 : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
            >
              Categories ({categories.length})
            </button>
          </div>

          {/* Sub-view: BRANDS */}
          {brandCategorySubTab === 'BRANDS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {brands.map((b) => {
                const count = products.filter((p) => p.brand_id === b.id).length;
                return (
                  <div key={b.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start justify-between gap-3">
                    <div className="flex gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {b.logo_url ? (
                          <img src={b.logo_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Tag className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-sm text-slate-900">{b.name}</h4>
                          {b.is_in_house && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-amber-100 text-amber-900">
                              Flagship
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{b.description || 'No description'}</p>
                        <span className="text-[11px] font-semibold text-slate-400 block mt-1">
                          {count} associated product{count !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRequestDeleteBrand(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete or Archive Brand"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sub-view: CATEGORIES */}
          {brandCategorySubTab === 'CATEGORIES' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((c) => {
                const count = products.filter((p) => p.category_id === c.id).length;
                return (
                  <div key={c.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start justify-between gap-3">
                    <div className="flex gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {c.image_url ? (
                          <img src={c.image_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <FolderTree className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">{c.name}</h4>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{c.description || 'No description'}</p>
                        <span className="text-[11px] font-semibold text-slate-400 block mt-1">
                          Slug: /{c.slug} • {count} product{count !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRequestDeleteCategory(c)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete or Archive Category"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. MODAL: + NEW BRAND with ImageUploader */}
      {isNewBrandModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                
                <h3 className="font-bold text-sm text-slate-900 font-heading">
                  + Add New Brand
                </h3>
              </div>
              <button onClick={() => setIsNewBrandModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBrand} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Brand Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. India Gate, Fortune"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Real Image Uploader */}
              <ImageUploader
                label="Brand Logo / Icon"
                imageUrl={brandLogo}
                onImageChange={setBrandLogo}
              />

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brand positioning & sourcing details"
                  value={brandDesc}
                  onChange={(e) => setBrandDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isInHouse"
                  checked={brandIsInHouse}
                  onChange={(e) => setBrandIsInHouse(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="isInHouse" className="font-semibold text-slate-700 cursor-pointer">
                  In-House SNS Brand Flagship
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewBrandModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  Save Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. MODAL: + NEW CATEGORY with ImageUploader */}
      {isNewCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                
                <h3 className="font-bold text-sm text-slate-900 font-heading">
                  + Add New Category
                </h3>
              </div>
              <button onClick={() => setIsNewCategoryModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dry Fruits, Beverages, Household"
                  value={categoryName}
                  onChange={(e) => {
                    setCategoryName(e.target.value);
                    if (!categorySlug) {
                      setCategorySlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Route Slug</label>
                <input
                  type="text"
                  placeholder="e.g. dry-fruits"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 font-mono text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Real Image Uploader */}
              <ImageUploader
                label="Category Cover Image"
                imageUrl={categoryImage}
                onImageChange={setCategoryImage}
              />

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Category scope and packaging types"
                  value={categoryDesc}
                  onChange={(e) => setCategoryDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
