import React, { useState } from 'react';
import { db } from '../../services/db';
import { useRouter } from '../../context/RouterContext';
import { ProductVariant, FoodType, ProductAvailability } from '../../types/database';
import { ArrowLeft, Upload, Plus, Trash2, Check } from 'lucide-react';

export const NewProductPage: React.FC = () => {
  const { navigate } = useRouter();
  const brands = db.getBrands();
  const categories = db.getCategories();
  const units = db.getUnits();

  // 1. Product Information
  const [productName, setProductName] = useState('');
  const [brandId, setBrandId] = useState(brands[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [description, setDescription] = useState('');
  const [foodType, setFoodType] = useState<FoodType>('VEG');
  const [gstRate, setGstRate] = useState<number>(0);
  const [hsnCode, setHsnCode] = useState('10063010');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  // 2. Real Image Uploads
  const [uploadedImages, setUploadedImages] = useState<string[]>([
    'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800',
  ]);
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0);

  // 3. Variants
  interface VariantDraft {
    id: string;
    variant_name: string;
    pack_size: number;
    unit_id: string;
    sku: string;
    barcode: string;
    mrp: number;
    selling_price: number;
    purchase_cost: number;
    wholesale_price: number;
    opening_stock: number;
    min_stock_alert: number;
    batch_number: string;
    mfg_date: string;
    exp_date: string;
  }

  const [variants, setVariants] = useState<VariantDraft[]>([
    {
      id: 'v-1',
      variant_name: '5kg Family Pack',
      pack_size: 5,
      unit_id: units[0]?.id || 'u-kg',
      sku: `SKU-${Date.now().toString().slice(-6)}-5KG`,
      barcode: `890${Date.now().toString().slice(-9)}`,
      mrp: 450,
      selling_price: 399,
      purchase_cost: 320,
      wholesale_price: 360,
      opening_stock: 50,
      min_stock_alert: 10,
      batch_number: `BATCH-${new Date().getFullYear()}-01`,
      mfg_date: new Date().toISOString().split('T')[0],
      exp_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    },
  ]);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handle Real File Uploads
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setUploadedImages((prev) => [...prev, event.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
    if (primaryImageIndex >= index && primaryImageIndex > 0) {
      setPrimaryImageIndex(primaryImageIndex - 1);
    }
  };

  const addVariant = () => {
    const newIdx = variants.length + 1;
    setVariants((prev) => [
      ...prev,
      {
        id: `v-${Date.now()}`,
        variant_name: `${newIdx * 5}kg Pack`,
        pack_size: newIdx * 5,
        unit_id: units[0]?.id || 'u-kg',
        sku: `SKU-${Date.now().toString().slice(-6)}-${newIdx}`,
        barcode: `890${Date.now().toString().slice(-9)}`,
        mrp: 500,
        selling_price: 450,
        purchase_cost: 380,
        wholesale_price: 420,
        opening_stock: 25,
        min_stock_alert: 5,
        batch_number: `BATCH-${new Date().getFullYear()}-0${newIdx}`,
        mfg_date: new Date().toISOString().split('T')[0],
        exp_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      },
    ]);
  };

  const updateVariant = (id: string, field: keyof VariantDraft, val: any) => {
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: val } : v))
    );
  };

  const removeVariant = (id: string) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((v) => v.id !== id));
  };

  // Submit & Create Product
  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!productName.trim()) {
      setErrorMsg('Please enter a product name');
      return;
    }

    if (variants.length === 0) {
      setErrorMsg('Please add at least one product variant');
      return;
    }

    setIsSaving(true);

    try {
      const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

      // Rearrange images so primary image is first
      const sortedImages = [...uploadedImages];
      if (primaryImageIndex > 0 && primaryImageIndex < sortedImages.length) {
        const [primary] = sortedImages.splice(primaryImageIndex, 1);
        sortedImages.unshift(primary);
      }

      const productPayload = {
        name: productName,
        slug,
        brand_id: brandId,
        category_id: categoryId,
        description,
        food_type: foodType,
        gst_rate: gstRate,
        hsn_code: hsnCode,
        is_featured: isFeatured,
        is_published: isPublished,
        availability: 'AVAILABLE' as ProductAvailability,
      };

      const variantPayloads = variants.map((v) => ({
        variant_name: v.variant_name,
        pack_size: Number(v.pack_size) || 1,
        unit_id: v.unit_id,
        sku: v.sku,
        barcode: v.barcode,
        mrp: Number(v.mrp) || 0,
        selling_price: Number(v.selling_price) || 0,
        purchase_cost: Number(v.purchase_cost) || 0,
        wholesale_price: Number(v.wholesale_price) || Number(v.selling_price),
        min_stock_alert: Number(v.min_stock_alert) || 5,
        image_urls: sortedImages.length > 0 ? sortedImages : ['https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800'],
        is_active: true,
        opening_stock: Number(v.opening_stock) || 0,
        batch_number: v.batch_number,
        mfg_date: v.mfg_date,
        exp_date: v.exp_date,
      }));

      db.addProduct(productPayload, variantPayloads as any);

      setIsSaving(false);
      navigate('/admin/products');
    } catch (err: any) {
      setIsSaving(false);
      setErrorMsg(err.message || 'Failed to create product');
    }
  };

  return (
    <div className="space-y-8 pb-20 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin/products')}
            className="p-2.5 rounded-2xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight font-heading">
              New product
            </h1>
            <p className="text-xs text-slate-500">
              Add a product with its pack sizes, prices and opening stock.
            </p>
          </div>
        </div>

        <button
          onClick={handleSubmitProduct}
          disabled={isSaving}
          className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>{isSaving ? 'Publishing...' : 'Publish Product'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmitProduct} className="space-y-8">
        {/* Section 1: Basic Product Information */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
            
            <h2 className="font-semibold text-base text-slate-900 font-heading">
              1. Product Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">
                Product Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. SNS Premium Aged Sona Masoori Rice"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Brand *
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.is_in_house ? '(In-House Brand)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">
                Product Description
              </label>
              <textarea
                rows={3}
                placeholder="Describe grain aging, texture, cooking volume, and culinary suitability..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Food Classification
              </label>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold text-slate-800"
              >
                <option value="VEG">Vegetarian (Green Symbol)</option>
                <option value="NON_VEG">Non-Vegetarian</option>
                <option value="NA">Not Applicable</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                HSN Code
              </label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                GST Rate (%)
              </label>
              <select
                value={gstRate}
                onChange={(e) => setGstRate(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold text-slate-800"
              >
                <option value={0}>0% (Exempt Grain/Pulse)</option>
                <option value={5}>5% (Packaged Food/Flour/Oil)</option>
                <option value={12}>12% (Processed Grocery)</option>
                <option value={18}>18% (Standard Rate)</option>
              </select>
            </div>

            <div className="flex items-center gap-6 pt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="font-bold text-slate-800">Featured on Home</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-bold text-slate-800">Published in Store</span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: Real Image Uploads & Gallery */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              
              <h2 className="font-semibold text-base text-slate-900 font-heading">
                2. Product Images &amp; Gallery
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {uploadedImages.length} {uploadedImages.length === 1 ? 'image' : 'images'} added
            </span>
          </div>

          <div className="space-y-4">
            {/* Upload Dropzone */}
            <label className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center cursor-pointer bg-slate-50/60 hover:bg-amber-50/20 transition-all text-center">
              
              <span className="font-bold text-sm text-slate-800">
                Click to upload images from your device
              </span>
              <span className="text-xs text-slate-400 mt-1">
                Supports PNG, JPG, WebP. Multiple files supported.
              </span>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {/* Uploaded Gallery Previews */}
            {uploadedImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
                {uploadedImages.map((img, idx) => (
                  <div
                    key={idx}
                    className={`relative rounded-2xl overflow-hidden border-2 aspect-square group shadow-xs ${
 primaryImageIndex === idx ? 'border-amber-600 ring-2 ring-amber-500/20' : 'border-slate-200'
 }`}
                  >
                    <img src={img} alt="Product preview" className="w-full h-full object-cover" />
                    
                    {/* Primary Badge */}
                    {primaryImageIndex === idx && (
                      <span className="absolute top-1.5 left-1.5 bg-amber-600 text-white text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-xs">
                        Primary
                      </span>
                    )}

                    {/* Actions Overlay */}
                    <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1">
                      {primaryImageIndex !== idx && (
                        <button
                          type="button"
                          onClick={() => setPrimaryImageIndex(idx)}
                          className="px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[10px] font-bold"
                        >
                          Make Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="px-2 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-bold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Variants & Pricing */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              
              <div>
                <h2 className="font-semibold text-base text-slate-900 font-heading">
                  3. Pack Variants, MRP &amp; Costs
                </h2>
                <span className="text-[11px] text-slate-500">
                  MRP &amp; Selling Price are customer-visible. Purchase cost remains strictly internal.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={addVariant}
              className="px-3.5 py-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Another Pack</span>
            </button>
          </div>

          <div className="space-y-6">
            {variants.map((v, idx) => {
              const discount = v.mrp > v.selling_price
                ? Math.round(((v.mrp - v.selling_price) / v.mrp) * 100)
                : 0;
              const grossMargin = v.selling_price - v.purchase_cost;
              const marginPct = v.selling_price > 0 ? Math.round((grossMargin / v.selling_price) * 100) : 0;

              return (
                <div
                  key={v.id}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                    <span className="font-bold text-xs text-amber-950 uppercase tracking-wider">
                      Variant #{idx + 1}
                    </span>

                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeVariant(v.id)}
                        className="text-rose-600 hover:text-rose-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Variant Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={v.variant_name}
                        onChange={(e) => updateVariant(v.id, 'variant_name', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Pack Size (Qty) *
                      </label>
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        required
                        value={v.pack_size}
                        onChange={(e) => updateVariant(v.id, 'pack_size', Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Unit *
                      </label>
                      <select
                        value={v.unit_id}
                        onChange={(e) => updateVariant(v.id, 'unit_id', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold"
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.short_code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        SKU Code *
                      </label>
                      <input
                        type="text"
                        required
                        value={v.sku}
                        onChange={(e) => updateVariant(v.id, 'sku', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-slate-900"
                      />
                    </div>

                    {/* Pricing */}
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        MRP (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        value={v.mrp}
                        onChange={(e) => updateVariant(v.id, 'mrp', Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-emerald-800 block mb-1">
                        Selling Price (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        value={v.selling_price}
                        onChange={(e) => updateVariant(v.id, 'selling_price', Number(e.target.value))}
                        className="w-full bg-white border border-emerald-400 rounded-xl px-3 py-2 font-bold text-emerald-950"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-500 block mb-1">
                        Purchase Cost (₹) [ADMIN ONLY]
                      </label>
                      <input
                        type="number"
                        required
                        value={v.purchase_cost}
                        onChange={(e) => updateVariant(v.id, 'purchase_cost', Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-800"
                      />
                    </div>

                    {/* Stock & Batch */}
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Opening Physical Stock (Units)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={v.opening_stock}
                        onChange={(e) => updateVariant(v.id, 'opening_stock', Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Low Stock Alert Min
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={v.min_stock_alert}
                        onChange={(e) => updateVariant(v.id, 'min_stock_alert', Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Batch Number
                      </label>
                      <input
                        type="text"
                        value={v.batch_number}
                        onChange={(e) => updateVariant(v.id, 'batch_number', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Manufacturing Date
                      </label>
                      <input
                        type="date"
                        value={v.mfg_date}
                        onChange={(e) => updateVariant(v.id, 'mfg_date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={v.exp_date}
                        onChange={(e) => updateVariant(v.id, 'exp_date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Summary Metric Strip */}
                  <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-600 border-t border-slate-200">
                    <span>
                      Customer Discount: <strong className="text-emerald-700">{discount}% OFF</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Admin Gross Margin: <strong className="text-slate-900">₹{grossMargin} ({marginPct}%)</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end gap-3 pt-4">
          <button
            type="button"
            onClick={() => navigate('/admin/products')}
            className="px-6 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-8 py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Publishing Product...' : 'Publish Product to Store'}
          </button>
        </div>
      </form>
    </div>
  );
};
