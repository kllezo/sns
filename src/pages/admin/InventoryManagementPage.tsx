import React, { useState, useMemo } from 'react';
import { db } from '../../services/db';
import { HydratedProductVariant, MovementType } from '../../types/database';
import { Search, Filter, History, X } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
export type InventoryTab =
  | 'inventory'
  | 'low_stock'
  | 'expiring'
  | 'movements';

export const InventoryManagementPage: React.FC = () => {
  const products = db.getHydratedProducts();
  const movements = db.getMovements();
  const valuation = db.getInventoryValuation();
  const expiringBatches = db.getExpiringBatches();
  const categories = db.getCategories();
  const brands = db.getBrands();

  // Streamlined 4 Primary Tabs (No duplicate By Category/By Brand tabs)
  const [activeTab, setActiveTab] = useState<InventoryTab>('inventory');

  // Unified Filter Toolbar
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState('ALL');
  const [selectedBrandId, setSelectedBrandId] = useState('ALL');
  const [selectedStockStatus, setSelectedStockStatus] = useState<'ALL' | 'HEALTHY' | 'LOW' | 'OUT_OF_STOCK'>('ALL');
  const [sortBy, setSortBy] = useState<'STOCK_DESC' | 'STOCK_ASC' | 'VALUE_DESC' | 'VALUE_ASC' | 'NAME_ASC'>('STOCK_DESC');

  // Manual Adjustment Modal State
  const [adjustModalVariant, setAdjustModalVariant] = useState<HydratedProductVariant | null>(null);
  const [adjustmentDelta, setAdjustmentDelta] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState<string>('Physical stock count variance');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Flatten variants
  const allVariants: HydratedProductVariant[] = [];
  products.forEach((p) => {
    p.variants.forEach((v) => {
      allVariants.push(v);
    });
  });

  const handleApplyAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError(null);
    if (!adjustModalVariant) return;

    try {
      db.adjustStock(adjustModalVariant.id, adjustmentDelta, adjustmentReason);
      setAdjustModalVariant(null);
      setAdjustmentDelta(0);
    } catch (err: any) {
      setAdjustError(err.message || 'Failed to adjust stock');
    }
  };

  // Filtered and Sorted Variants
  const filteredVariants = useMemo(() => {
    return allVariants
      .filter((v) => {
        const onHand = v.inventory?.on_hand_qty || 0;
        const minAlert = v.min_stock_alert || 5;

        // Tab restrictions
        if (activeTab === 'low_stock' && onHand > minAlert) return false;

        // Category filter
        if (selectedCategorySlug !== 'ALL' && v.category.slug !== selectedCategorySlug) return false;

        // Brand filter
        if (selectedBrandId !== 'ALL' && v.brand.id !== selectedBrandId) return false;

        // Stock status filter
        if (selectedStockStatus === 'HEALTHY' && onHand <= minAlert) return false;
        if (selectedStockStatus === 'LOW' && (onHand <= 0 || onHand > minAlert)) return false;
        if (selectedStockStatus === 'OUT_OF_STOCK' && onHand > 0) return false;

        // Search
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchName = v.variant_name.toLowerCase().includes(q);
          const matchProd = v.product.name.toLowerCase().includes(q);
          const matchSku = v.sku.toLowerCase().includes(q);
          const matchBrand = v.brand.name.toLowerCase().includes(q);
          if (!matchName && !matchProd && !matchSku && !matchBrand) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const aStock = a.inventory?.on_hand_qty || 0;
        const bStock = b.inventory?.on_hand_qty || 0;
        const aVal = aStock * a.purchase_cost;
        const bVal = bStock * b.purchase_cost;

        if (sortBy === 'STOCK_DESC') return bStock - aStock;
        if (sortBy === 'STOCK_ASC') return aStock - bStock;
        if (sortBy === 'VALUE_DESC') return bVal - aVal;
        if (sortBy === 'VALUE_ASC') return aVal - bVal;
        if (sortBy === 'NAME_ASC') return a.product.name.localeCompare(b.product.name);
        return 0;
      });
  }, [allVariants, activeTab, selectedCategorySlug, selectedBrandId, selectedStockStatus, searchTerm, sortBy]);

  // Movements filtered
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const v = db.getHydratedVariant(m.variant_id);
      if (!v) return true;
      if (selectedCategorySlug !== 'ALL' && v.category.slug !== selectedCategorySlug) return false;
      if (selectedBrandId !== 'ALL' && v.brand.id !== selectedBrandId) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          v.product.name.toLowerCase().includes(q) ||
          v.variant_name.toLowerCase().includes(q) ||
          m.reason?.toLowerCase().includes(q) ||
          m.movement_type.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movements, selectedCategorySlug, selectedBrandId, searchTerm]);

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* 1. Header & KPI Summary */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">
              {valuation.activeSkus} Active SKUs
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Stock
          </h1>
          <p className="text-xs text-slate-500">
            On-hand quantities, batches and every stock movement.
          </p>
        </div>

        {/* Aggregate KPI chips */}
        <div className="flex items-center gap-3">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Units
            </span>
            <span className="text-base font-semibold text-slate-900 font-heading">
              {valuation.totalPhysicalUnits} units
            </span>
          </div>

          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
              Valuation (Cost)
            </span>
            <span className="text-base font-semibold text-amber-900 font-heading">
              ₹{valuation.totalCostValue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Simplified Primary Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-1 bg-white px-4 pt-2 rounded-2xl shadow-2xs">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeTab === 'inventory'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Inventory ({allVariants.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('low_stock')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeTab === 'low_stock'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Low Stock ({valuation.lowStockCount})</span>
        </button>

        <button
          onClick={() => setActiveTab('expiring')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeTab === 'expiring'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Expiring FEFO ({expiringBatches.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('movements')}
          className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
 activeTab === 'movements'
 ? 'border-amber-600 text-amber-900 font-semibold'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
        >
          
          <span>Movement History ({movements.length})</span>
        </button>
      </div>

      {/* 3. Comprehensive Filtering Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search variant name, SKU, or brand..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Category Filter (Two-Click Category Filter) */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-semibold">Category:</span>
          <select
            value={selectedCategorySlug}
            onChange={(e) => setSelectedCategorySlug(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Brand Filter (Two-Click Brand Filter) */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-semibold">Brand:</span>
          <select
            value={selectedBrandId}
            onChange={(e) => setSelectedBrandId(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="ALL">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        {/* Stock Status Filter (only active on inventory view) */}
        {activeTab === 'inventory' && (
          <select
            value={selectedStockStatus}
            onChange={(e) => setSelectedStockStatus(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="ALL">Stock Status: All</option>
            <option value="HEALTHY">Healthy Stock</option>
            <option value="LOW">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        )}

        {/* Sort */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-amber-500 cursor-pointer"
        >
          <option value="STOCK_DESC">Stock (High → Low)</option>
          <option value="STOCK_ASC">Stock (Low → High)</option>
          <option value="VALUE_DESC">Valuation (High → Low)</option>
          <option value="NAME_ASC">Name (A → Z)</option>
        </select>
      </div>

      {/* 4. MAIN VIEWS */}

      {/* A. INVENTORY & LOW STOCK TABLES */}
      {(activeTab === 'inventory' || activeTab === 'low_stock') && (
        <div className="space-y-3">
          {/* Mobile Inventory Record Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredVariants.map((v) => {
              const onHand = v.inventory?.on_hand_qty || 0;
              const minAlert = v.min_stock_alert || 5;
              const totalVal = onHand * v.purchase_cost;
              const isOut = onHand <= 0;
              const isLow = onHand > 0 && onHand <= minAlert;

              return (
                <div key={v.id} className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-amber-700 block">
                        {v.brand.name} • {v.category.name}
                      </span>
                      <h4 className="font-bold text-xs text-slate-900 mt-0.5">
                        {v.product.name} — <span className="text-slate-600">{v.variant_name}</span>
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono block">SKU: {v.sku}</span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
 isOut
 ? 'bg-rose-100 text-rose-800'
 : isLow
 ? 'bg-amber-100 text-amber-800'
 : 'bg-emerald-100 text-emerald-800'
 }`}
                    >
                      {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Healthy'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-50 rounded-xl text-center text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">On-Hand</span>
                      <span className="font-semibold text-sm text-slate-900 font-heading tabular-nums">
                        {onHand}
                      </span>
                      <span className="text-[9px] text-slate-400 block">{v.unit?.name || 'units'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Unit Cost</span>
                      <span className="font-semibold text-xs text-slate-700 tabular-nums">
                        ₹{v.purchase_cost.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Asset</span>
                      <span className="font-semibold text-xs text-slate-900 tabular-nums">
                        ₹{totalVal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-[11px] text-slate-500">
                      Alert at: <strong className="text-slate-700 font-bold">{minAlert}</strong> units
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustModalVariant(v);
                        setAdjustmentDelta(0);
                        setAdjustmentReason('Physical stock count variance');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer transition-colors shadow-2xs"
                    >
                      Adjust Stock
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredVariants.length === 0 && (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
                No inventory records match the selected filters.
              </div>
            )}
          </div>

          {/* Desktop Inventory Table (hidden md:block) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Product Variant</th>
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">On-Hand</th>
                  <th className="py-3 px-4 text-center">Threshold</th>
                  <th className="py-3 px-4 text-right">Unit Cost</th>
                  <th className="py-3 px-4 text-right">Total Value</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVariants.map((v) => {
                  const onHand = v.inventory?.on_hand_qty || 0;
                  const minAlert = v.min_stock_alert || 5;
                  const totalVal = onHand * v.purchase_cost;
                  const isOut = onHand <= 0;
                  const isLow = onHand > 0 && onHand <= minAlert;

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{v.product.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {v.variant_name} • <span className="font-mono text-slate-400">SKU: {v.sku}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-700">
                        {v.brand.is_in_house ? (
                          <span className="text-amber-800 font-bold flex items-center gap-1">
                            
                            {v.brand.name}
                          </span>
                        ) : (
                          v.brand.name
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        {v.category.name}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-semibold text-slate-900 font-heading text-sm">
                          {onHand}
                        </span>
                        <span className="text-[10px] text-slate-400 block">{v.unit?.name || 'units'}</span>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-500">
                        {minAlert}
                      </td>

                      <td className="py-3.5 px-4 text-right text-slate-600">
                        ₹{v.purchase_cost.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-slate-900 font-heading">
                        ₹{totalVal.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {isOut ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                            Out of Stock
                          </span>
                        ) : isLow ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            Low Stock
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Healthy
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustModalVariant(v);
                            setAdjustmentDelta(0);
                            setAdjustmentReason('Physical stock count variance');
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredVariants.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No inventory records match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}

      {/* B. EXPIRING BATCHES TABLE (FEFO) */}
      {activeTab === 'expiring' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Batch Number</th>
                  <th className="py-3 px-4">Product Variant</th>
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4 text-center">Days Remaining</th>
                  <th className="py-3 px-4 text-center">Batch Stock</th>
                  <th className="py-3 px-4 text-center">Urgency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expiringBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {b.batch_number}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{b.variant?.product.name || '—'}</div>
                      <div className="text-[11px] text-slate-500">{b.variant?.variant_name || '—'}</div>
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {b.variant?.brand.name || '—'}
                    </td>

                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                      {b.expiry_date
                        ? new Date(b.expiry_date).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>

                    <td className="py-3.5 px-4 text-center font-bold">
                      {b.daysRemaining} days
                    </td>

                    <td className="py-3.5 px-4 text-center font-semibold text-slate-900 font-heading">
                      {b.current_quantity} units
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
 b.urgency === 'CRITICAL'
 ? 'bg-rose-100 text-rose-800 border border-rose-200 '
 : b.urgency === 'SOON'
 ? 'bg-amber-100 text-amber-800 border border-amber-200'
 : 'bg-emerald-100 text-emerald-800'
 }`}
                      >
                        {b.urgency}
                      </span>
                    </td>
                  </tr>
                ))}
                {expiringBatches.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No tracked batches approaching expiry.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* C. MOVEMENT AUDIT HISTORY */}
      {activeTab === 'movements' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Product Variant</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-center">Delta</th>
                  <th className="py-3 px-4">Reason / Reference</th>
                  <th className="py-3 px-4 text-right">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.map((m) => {
                  const v = db.getHydratedVariant(m.variant_id);
                  const isPositive = m.quantity_delta > 0;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                        {new Date(m.created_at).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {v ? `${v.product.name} — ${v.variant_name}` : m.variant_id}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {enumLabel(m.movement_type)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] ${
 isPositive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
 }`}
                        >
                          {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        {m.reason || 'Manual ledger entry'}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-[11px] text-slate-400">
                        {m.created_by || 'system'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Stock Adjustment Modal */}
      {adjustModalVariant && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                
                <h3 className="font-bold text-sm text-slate-900 font-heading">
                  Adjust Inventory Stock
                </h3>
              </div>
              <button onClick={() => setAdjustModalVariant(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-900 block">{adjustModalVariant.product.name}</span>
              <span className="text-slate-500 block">{adjustModalVariant.variant_name}</span>
              <div className="mt-2 text-slate-700">
                Current On-Hand: <strong>{adjustModalVariant.inventory?.on_hand_qty || 0} units</strong>
              </div>
            </div>

            {adjustError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">
                {adjustError}
              </div>
            )}

            <form onSubmit={handleApplyAdjustment} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Quantity Delta (+ to increase, - to decrease) *
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. +10 or -5"
                  value={adjustmentDelta === 0 ? '' : adjustmentDelta}
                  onChange={(e) => setAdjustmentDelta(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Audit Reason *</label>
                <select
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500 font-medium"
                >
                  <option value="Damaged stock">Damaged stock</option>
                  <option value="Stock correction">Stock correction</option>
                  <option value="Physical stock count variance">Physical stock count variance</option>
                  <option value="Damaged / bag tear in godown">Damaged / bag tear in godown</option>
                  <option value="Customer return / restock">Customer return / restock</option>
                  <option value="Supplier sample dispatch">Supplier sample dispatch</option>
                  <option value="Stock audit reconciliation">Stock audit reconciliation</option>
                </select>
              </div>

              {adjustModalVariant && (
                <div className="p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl flex justify-between items-center text-[11px]">
                  <span className="text-amber-900 font-semibold">New Stock Count After Adjustment:</span>
                  <span className="font-semibold text-amber-950 font-heading text-xs tabular-nums">
                    {Math.max(0, (adjustModalVariant.inventory?.on_hand_qty || 0) + (adjustmentDelta || 0))} units
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAdjustModalVariant(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  Confirm Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
