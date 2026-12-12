import React, { useState } from 'react';
import { db } from '../../services/db';
import { Brand } from '../../types/database';
import { ImageUploader } from '../../components/common/ImageUploader';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { Tag, Plus, Edit2, Trash2, X, Search } from 'lucide-react';

export const BrandsManagementPage: React.FC = () => {
  const brands = db.getBrands();

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [isInHouse, setIsInHouse] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // Safe Delete Modal State
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    brandId: string;
    brandName: string;
    hasDependencies: boolean;
    reasons: string[];
  }>({
    isOpen: false,
    brandId: '',
    brandName: '',
    hasDependencies: false,
    reasons: [],
  });

  const handleOpenAdd = () => {
    setName('');
    setSlug('');
    setDescription('');
    setLogoUrl('');
    setIsInHouse(false);
    setIsActive(true);
    setEditingBrand(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (brand: Brand) => {
    setEditingBrand(brand);
    setName(brand.name);
    setSlug(brand.slug);
    setDescription(brand.description || '');
    setLogoUrl(brand.logo_url || '');
    setIsInHouse(brand.is_in_house);
    setIsActive(brand.is_active);
    setIsAddModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const generatedSlug = slug.trim()
      ? slug.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (editingBrand) {
      db.updateBrand(editingBrand.id, {
        name,
        slug: generatedSlug,
        description,
        logo_url: logoUrl,
        is_in_house: isInHouse,
        is_active: isActive,
      });
    } else {
      db.addBrand({
        name,
        slug: generatedSlug,
        description,
        logo_url: logoUrl,
        is_in_house: isInHouse,
        is_active: isActive,
      });
    }

    setIsAddModalOpen(false);
  };

  const handleRequestDelete = (brand: Brand) => {
    const deps = db.checkBrandDependencies(brand.id);
    setDeleteModalState({
      isOpen: true,
      brandId: brand.id,
      brandName: brand.name,
      hasDependencies: deps.hasDependencies,
      reasons: deps.reasons,
    });
  };

  const executeArchive = () => {
    db.archiveBrand(deleteModalState.brandId);
  };

  const executeDelete = () => {
    db.deleteBrand(deleteModalState.brandId);
  };

  const filteredBrands = brands.filter((b) => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* Safe Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title="Delete Brand"
        entityName={deleteModalState.brandName}
        entityType="brand"
        hasDependencies={deleteModalState.hasDependencies}
        reasons={deleteModalState.reasons}
        onConfirmArchive={executeArchive}
        onConfirmDelete={executeDelete}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Title Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">
              {brands.length} Brands Registered
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Brands
          </h1>
          <p className="text-xs text-slate-500">
            Your own SNS label and the brands you resell.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Brand</span>
        </button>
      </div>

      {/* Search Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search brands by name or slug..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Brands Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBrands.map((b) => {
          const productsCount = db.getHydratedProducts().filter((p) => p.brand_id === b.id).length;

          return (
            <div
              key={b.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all ${
 b.is_in_house
 ? 'border-amber-300 ring-2 ring-amber-500/10'
 : 'border-slate-200/90'
 }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {b.logo_url ? (
                      <img src={b.logo_url} alt={b.name} className="w-full h-full object-cover" />
                    ) : (
                      <Tag className="w-6 h-6 text-slate-400" />
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                      title="Edit Brand"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleRequestDelete(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete or Archive Brand"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm text-slate-900 font-heading">{b.name}</h3>
                    {b.is_in_house && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                         In-House Flagship
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{b.description || 'No description provided'}</p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono text-[11px] text-slate-400">/{b.slug}</span>
                <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full text-[11px]">
                  {productsCount} products
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Brand Modal with ImageUploader */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                
                <h3 className="font-bold text-sm text-slate-900 font-heading">
                  {editingBrand ? 'Edit Brand' : '+ Add New Brand'}
                </h3>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Brand Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. India Gate, Fortune, Aashirvaad"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editingBrand && !slug) {
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Slug</label>
                <input
                  type="text"
                  placeholder="e.g. india-gate"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 font-mono text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Real Image Uploader */}
              <ImageUploader
                label="Brand Logo / Artwork"
                imageUrl={logoUrl}
                onImageChange={setLogoUrl}
              />

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description of this manufacturer or product brand"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="brandInHouse"
                    checked={isInHouse}
                    onChange={(e) => setIsInHouse(e.target.checked)}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <label htmlFor="brandInHouse" className="font-semibold text-slate-700 cursor-pointer">
                    This is our In-House Flagship Brand (SNS)
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="brandActive"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <label htmlFor="brandActive" className="font-semibold text-slate-700 cursor-pointer">
                    Active Brand (Visible in filters &amp; catalog)
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  {editingBrand ? 'Update Brand' : 'Save Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
