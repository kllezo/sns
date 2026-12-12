import React, { useState } from 'react';
import { db } from '../../services/db';
import { Category } from '../../types/database';
import { ImageUploader } from '../../components/common/ImageUploader';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { Edit2, Trash2, Plus, X, Search, FolderTree, Archive } from 'lucide-react';

export const CategoriesManagementPage: React.FC = () => {
  const categories = db.getCategories();

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(categories.length + 1);
  const [isActive, setIsActive] = useState(true);

  // Safe Delete Modal State
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    categoryId: string;
    categoryName: string;
    hasDependencies: boolean;
    reasons: string[];
  }>({
    isOpen: false,
    categoryId: '',
    categoryName: '',
    hasDependencies: false,
    reasons: [],
  });

  const handleOpenAdd = () => {
    setName('');
    setSlug('');
    setDescription('');
    setImageUrl('');
    setDisplayOrder(categories.length + 1);
    setIsActive(true);
    setEditingCategory(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (cat: Category) => {
    setEditingCategory(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setImageUrl(cat.image_url || '');
    setDisplayOrder(cat.display_order);
    setIsActive(cat.is_active);
    setIsAddModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const generatedSlug = slug.trim()
      ? slug.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (editingCategory) {
      db.updateCategory(editingCategory.id, {
        name,
        slug: generatedSlug,
        description,
        image_url: imageUrl,
        display_order: Number(displayOrder),
        is_active: isActive,
      });
    } else {
      db.addCategory({
        name,
        slug: generatedSlug,
        description,
        image_url: imageUrl,
        display_order: Number(displayOrder),
        is_active: isActive,
      });
    }

    setIsAddModalOpen(false);
  };

  const handleRequestDelete = (cat: Category) => {
    const deps = db.checkCategoryDependencies(cat.id);
    setDeleteModalState({
      isOpen: true,
      categoryId: cat.id,
      categoryName: cat.name,
      hasDependencies: deps.hasDependencies,
      reasons: deps.reasons,
    });
  };

  const executeArchive = () => {
    db.archiveCategory(deleteModalState.categoryId);
  };

  const executeDelete = () => {
    db.deleteCategory(deleteModalState.categoryId);
  };

  const filteredCategories = categories.filter((c) => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* Safe Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title="Delete Category"
        entityName={deleteModalState.categoryName}
        entityType="category"
        hasDependencies={deleteModalState.hasDependencies}
        reasons={deleteModalState.reasons}
        onConfirmArchive={executeArchive}
        onConfirmDelete={executeDelete}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Header */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">
              {categories.length} Categories Active
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Categories
          </h1>
          <p className="text-xs text-slate-500">
            Departments shown in the store menu.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Search Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search categories by name or slug..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Category Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCategories.map((c) => {
          const productsCount = db.getHydratedProducts().filter((p) => p.category_id === c.id).length;

          return (
            <div
              key={c.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all ${
 c.is_active ? 'border-slate-200/90' : 'border-slate-200 opacity-60 bg-slate-50/50'
 }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {c.image_url ? (
                      <img src={c.image_url} alt={c.name} className="w-full h-full object-cover" />
                    ) : (
                      <FolderTree className="w-6 h-6 text-slate-400" />
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(c)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                      title="Edit Category"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleRequestDelete(c)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete or Archive Category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm text-slate-900 font-heading">{c.name}</h3>
                    {!c.is_active && (
                      <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-slate-200 text-slate-600">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description || 'No description provided'}</p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono text-[11px] text-slate-400">/{c.slug}</span>
                <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full text-[11px]">
                  {productsCount} products
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Category Modal with ImageUploader */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                
                <h3 className="font-bold text-sm text-slate-900 font-heading">
                  {editingCategory ? 'Edit Category' : '+ Add New Category'}
                </h3>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dry Fruits, Snacks, Beverages"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editingCategory && !slug) {
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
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
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 font-mono text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Real Image Uploader */}
              <ImageUploader
                label="Category Cover Image"
                imageUrl={imageUrl}
                onImageChange={setImageUrl}
              />

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description of products in this category"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="catActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="catActive" className="font-semibold text-slate-700 cursor-pointer">
                  Active in Storefront Navigation
                </label>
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
                  {editingCategory ? 'Update Category' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
