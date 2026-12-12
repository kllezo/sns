// SNS Wholesale Commerce OS — Financial Intelligence, Profit & Loss & Inventory Valuation Dashboard
import React, { useState, useMemo, useEffect } from 'react';
import { db } from '../../services/db';
import { Search, Filter, Building2, CreditCard, DollarSign, Store, Sparkles } from 'lucide-react';
import {
  HydratedSale,
  Category,
  Brand,
} from '../../types/database';

function isDateInFilterRange(
  isoDateStr: string,
  dateRange: 'TODAY' | '7_DAYS' | '30_DAYS' | 'THIS_MONTH' | 'ALL_TIME' | 'CUSTOM',
  customStartDate?: string,
  customEndDate?: string
): boolean {
  if (dateRange === 'ALL_TIME') return true;
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const dateObj = new Date(isoDateStr);
  const time = dateObj.getTime();
  const nowTime = now.getTime();

  if (dateRange === 'TODAY') {
    return isoDateStr.split('T')[0] === todayStr;
  }
  if (dateRange === '7_DAYS') {
    return time >= nowTime - 7 * 86400000;
  }
  if (dateRange === '30_DAYS') {
    return time >= nowTime - 30 * 86400000;
  }
  if (dateRange === 'THIS_MONTH') {
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return time >= firstDayOfMonth;
  }
  if (dateRange === 'CUSTOM') {
    if (customStartDate && time < new Date(customStartDate).getTime()) return false;
    if (customEndDate && time > new Date(`${customEndDate}T23:59:59`).getTime()) return false;
  }
  return true;
}

export const AnalyticsPage: React.FC = () => {
  // DB reactivity
  const [, setTick] = useState(0);
  useEffect(() => {
    return db.subscribe(() => setTick((t) => t + 1));
  }, []);

  const sales: HydratedSale[] = db.getHydratedSales();
  const categories: Category[] = db.getCategories();
  const brands: Brand[] = db.getBrands();
  const suppliers = db.getSuppliers();
  const customers = db.getCustomers();
  const returns = db.getReturnRecords();
  const valuation = db.getInventoryValuation();

  // Filters State
  const [dateRange, setDateRange] = useState<'TODAY' | '7_DAYS' | '30_DAYS' | 'THIS_MONTH' | 'ALL_TIME' | 'CUSTOM'>('ALL_TIME');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('ALL');
  const [selectedChannel, setSelectedChannel] = useState<'ALL' | 'POS' | 'ONLINE' | 'MANUAL_WHOLESALE'>('ALL');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('ALL');

  // Product Table Search & Sort
  const [productSearch, setProductSearch] = useState('');
  const [sortBy, setSortBy] = useState<'REVENUE' | 'PROFIT' | 'UNITS' | 'MARGIN_ASC' | 'MARGIN_DESC' | 'STOCK'>('REVENUE');

  // Date filtering logic
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      // Date Range
      if (!isDateInFilterRange(sale.created_at, dateRange, customStartDate, customEndDate)) {
        return false;
      }

      // Channel Filter
      if (selectedChannel !== 'ALL' && sale.channel !== selectedChannel) {
        return false;
      }

      // Payment Method Filter
      if (selectedPaymentMethod !== 'ALL' && sale.payment_method !== selectedPaymentMethod) {
        return false;
      }

      // Brand / Category filter at sale item level
      if (selectedBrandId !== 'ALL' || selectedCategoryId !== 'ALL') {
        const hasMatchingItem = sale.items.some((item) => {
          const matchBrand = selectedBrandId === 'ALL' || item.variant?.product?.brand_id === selectedBrandId || item.variant?.brand?.id === selectedBrandId;
          const matchCat = selectedCategoryId === 'ALL' || item.variant?.product?.category_id === selectedCategoryId;
          return matchBrand && matchCat;
        });
        if (!hasMatchingItem) return false;
      }

      return true;
    });
  }, [sales, dateRange, customStartDate, customEndDate, selectedChannel, selectedPaymentMethod, selectedBrandId, selectedCategoryId]);

  // Financial Metrics Computation
  const financialSummary = useMemo(() => {
    let grossRevenue = 0;
    let totalCogs = 0;
    let totalUnits = 0;

    // Filter relevant returns in period
    const relevantReturns = returns.filter((ret) => {
      if (ret.status === 'REJECTED') return false;
      return isDateInFilterRange(ret.created_at, dateRange, customStartDate, customEndDate);
    });

    const totalRefunds = relevantReturns.reduce((sum, r) => sum + (r.refund_amount || 0), 0);

    // Sum from filtered sales
    filteredSales.forEach((sale) => {
      // Calculate item-level contribution if category or brand filter is active
      if (selectedBrandId !== 'ALL' || selectedCategoryId !== 'ALL') {
        sale.items.forEach((item) => {
          const matchBrand = selectedBrandId === 'ALL' || item.variant?.product?.brand_id === selectedBrandId || item.variant?.brand?.id === selectedBrandId;
          const matchCat = selectedCategoryId === 'ALL' || item.variant?.product?.category_id === selectedCategoryId;
          if (matchBrand && matchCat) {
            grossRevenue += item.subtotal;
            totalCogs += item.unit_cost * item.quantity;
            totalUnits += item.quantity;
          }
        });
      } else {
        grossRevenue += sale.total_amount;
        totalCogs += sale.total_cogs;
        sale.items.forEach((i) => {
          totalUnits += i.quantity;
        });
      }
    });

    const netSales = Math.max(0, grossRevenue - totalRefunds);
    const realizedGrossProfit = netSales - totalCogs;
    const grossMarginPercent = netSales > 0 ? (realizedGrossProfit / netSales) * 100 : 0;

    // Payment Methods Breakdown
    const paymentMap: Record<string, number> = {
      CASH: 0,
      UPI: 0,
      CARD: 0,
      CREDIT_ACCOUNT: 0,
      NET_BANKING: 0,
    };

    filteredSales.forEach((sale) => {
      const mode = sale.payment_method || 'CASH';
      paymentMap[mode] = (paymentMap[mode] || 0) + sale.total_amount;
    });

    // Supplier Payables & Customer Receivables
    const totalSupplierPayables = suppliers.reduce((sum, s) => sum + (s.outstanding_balance || 0), 0);
    const totalCustomerCredit = customers.reduce((sum, c) => sum + (c.outstanding_balance || 0), 0);

    return {
      grossRevenue,
      totalRefunds,
      netSales,
      totalCogs,
      realizedGrossProfit,
      grossMarginPercent,
      totalUnits,
      transactionCount: filteredSales.length,
      averageOrderValue: filteredSales.length > 0 ? netSales / filteredSales.length : 0,
      paymentMap,
      totalSupplierPayables,
      totalCustomerCredit,
    };
  }, [filteredSales, returns, dateRange, customStartDate, customEndDate, selectedBrandId, selectedCategoryId, suppliers, customers]);

  // Product-level Profitability Ranking
  const productProfitability = useMemo(() => {
    const map = new Map<
      string,
      {
        variantId: string;
        productId: string;
        productTitle: string;
        variantName: string;
        sku: string;
        brandName: string;
        categoryName: string;
        unitsSold: number;
        revenue: number;
        cogs: number;
        grossProfit: number;
        grossMargin: number;
        stockOnHand: number;
      }
    >();

    filteredSales.forEach((sale) => {
      sale.items.forEach((item) => {
        if (!item.variant) return;

        const p = item.variant.product;
        const brandName = item.variant.brand?.name || 'SNS In-House';
        const categoryName = item.variant.category?.name || 'Staples';
        const key = item.variant_id;

        const existing = map.get(key) || {
          variantId: item.variant_id,
          productId: p?.id || '',
          productTitle: p?.name || 'Product',
          variantName: item.variant.variant_name || '',
          sku: item.variant.sku || '',
          brandName,
          categoryName,
          unitsSold: 0,
          revenue: 0,
          cogs: 0,
          grossProfit: 0,
          grossMargin: 0,
          stockOnHand: item.variant.inventory?.on_hand_qty || 0,
        };

        const itemRev = item.subtotal;
        const itemCogs = item.unit_cost * item.quantity;
        existing.unitsSold += item.quantity;
        existing.revenue += itemRev;
        existing.cogs += itemCogs;
        existing.grossProfit += itemRev - itemCogs;

        map.set(key, existing);
      });
    });

    // Compute margin percentage and filter/sort
    let rows = Array.from(map.values()).map((row) => ({
      ...row,
      grossMargin: row.revenue > 0 ? (row.grossProfit / row.revenue) * 100 : 0,
    }));

    // Search filter
    if (productSearch.trim()) {
      const q = productSearch.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.productTitle.toLowerCase().includes(q) ||
          r.variantName.toLowerCase().includes(q) ||
          r.brandName.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q)
      );
    }

    // Sort order
    rows.sort((a, b) => {
      if (sortBy === 'REVENUE') return b.revenue - a.revenue;
      if (sortBy === 'PROFIT') return b.grossProfit - a.grossProfit;
      if (sortBy === 'UNITS') return b.unitsSold - a.unitsSold;
      if (sortBy === 'MARGIN_DESC') return b.grossMargin - a.grossMargin;
      if (sortBy === 'MARGIN_ASC') return a.grossMargin - b.grossMargin;
      if (sortBy === 'STOCK') return b.stockOnHand - a.stockOnHand;
      return 0;
    });

    return rows;
  }, [filteredSales, productSearch, sortBy]);

  // Export CSV
  const handleExportCSV = () => {
    const csvRows = [
      ['Rank', 'Product', 'Variant', 'SKU', 'Brand', 'Category', 'Units Sold', 'Revenue (INR)', 'COGS (INR)', 'Gross Profit (INR)', 'Margin (%)', 'Stock On Hand'],
      ...productProfitability.map((p, idx) => [
        idx + 1,
        `"${p.productTitle}"`,
        `"${p.variantName}"`,
        p.sku,
        `"${p.brandName}"`,
        `"${p.categoryName}"`,
        p.unitsSold,
        p.revenue,
        p.cogs,
        p.grossProfit,
        p.grossMargin.toFixed(1),
        p.stockOnHand,
      ]),
    ];
    const blob = new Blob([csvRows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SNS-Financial-Profitability-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 pb-12 font-sans animate-in fade-in duration-150">
      {/* ──────────────── 1. COMMAND HEADER & DATE RANGE FILTER ──────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900 font-heading tracking-tight">
              Profit &amp; loss
            </h1>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Revenue, cost of goods, margin and stock value for the selected period.
          </p>
        </div>

        {/* Global Period Selector */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600">
            {[
              { id: 'ALL_TIME', label: 'All Time' },
              { id: 'TODAY', label: 'Today' },
              { id: '7_DAYS', label: '7 Days' },
              { id: '30_DAYS', label: '30 Days' },
              { id: 'THIS_MONTH', label: 'This Month' },
              { id: 'CUSTOM', label: 'Custom' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDateRange(p.id as any)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
 dateRange === p.id
 ? 'bg-white text-slate-900 font-bold shadow-2xs'
 : 'text-slate-500 hover:text-slate-900'
 }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {dateRange === 'CUSTOM' && (
            <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="p-1 rounded-lg border border-slate-200 bg-white text-[11px]"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="p-1 rounded-lg border border-slate-200 bg-white text-[11px]"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors shrink-0"
          >
            
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ──────────────── 2. SECONDARY DRILL-DOWN FILTERS (Channel, Category, Brand) ──────────────── */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          
          <span className="font-bold text-slate-700">Analytics Drilldown:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sales Channel */}
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value as any)}
            className="p-1.5 px-2.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Sales Channels</option>
            <option value="POS">In-Store POS Terminal</option>
            <option value="ONLINE">B2C Online Orders</option>
            <option value="MANUAL_WHOLESALE">Wholesale Invoicing</option>
          </select>

          {/* Category */}
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="p-1.5 px-2.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Brand */}
          <select
            value={selectedBrandId}
            onChange={(e) => setSelectedBrandId(e.target.value)}
            className="p-1.5 px-2.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {/* Payment Method */}
          <select
            value={selectedPaymentMethod}
            onChange={(e) => setSelectedPaymentMethod(e.target.value)}
            className="p-1.5 px-2.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="CASH">Cash / COD</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Debit / Credit Card</option>
            <option value="CREDIT_ACCOUNT">Wholesale Credit</option>
            <option value="NET_BANKING">Net Banking</option>
          </select>

          {(selectedChannel !== 'ALL' || selectedCategoryId !== 'ALL' || selectedBrandId !== 'ALL' || selectedPaymentMethod !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSelectedChannel('ALL');
                setSelectedCategoryId('ALL');
                setSelectedBrandId('ALL');
                setSelectedPaymentMethod('ALL');
              }}
              className="text-[11px] text-amber-700 font-bold hover:underline cursor-pointer px-1"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* ──────────────── 3. TOP FOUR FINANCIAL KPI CARDS ──────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Gross Sales */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Gross Sales</span>
            
          </div>
          <span className="text-2xl font-semibold text-slate-900 font-heading block tabular-nums">
            ₹{financialSummary.grossRevenue.toLocaleString('en-IN')}
          </span>
          <div className="text-[10px] text-slate-400 flex items-center justify-between">
            <span>{financialSummary.transactionCount} transactions</span>
            <span>{financialSummary.totalUnits} units</span>
          </div>
        </div>

        {/* Card 2: Cost of Goods Sold */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Cost of Goods Sold (COGS)</span>
            
          </div>
          <span className="text-2xl font-semibold text-slate-900 font-heading block tabular-nums text-rose-800">
            ₹{financialSummary.totalCogs.toLocaleString('en-IN')}
          </span>
          <span className="text-[10px] text-slate-400 block">
            FIFO/FEFO batch acquisition cost
          </span>
        </div>

        {/* Card 3: Realized Gross Profit */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Realized Gross Profit</span>
            
          </div>
          <span className="text-2xl font-semibold text-emerald-700 font-heading block tabular-nums">
            ₹{financialSummary.realizedGrossProfit.toLocaleString('en-IN')}
          </span>
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-800">
            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900">
              {financialSummary.grossMarginPercent.toFixed(1)}% Gross Margin
            </span>
          </div>
        </div>

        {/* Card 4: Inventory Asset Capital */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Warehouse Asset Capital</span>
            
          </div>
          <span className="text-2xl font-semibold text-slate-900 font-heading block tabular-nums text-amber-800">
            ₹{valuation.totalCostValue.toLocaleString('en-IN')}
          </span>
          <span className="text-[10px] text-slate-400 block tabular-nums">
            {valuation.totalPhysicalUnits} units in stock ({valuation.activeSkus} SKUs)
          </span>
        </div>
      </div>

      {/* ──────────────── 4. EXECUTIVE P&L STATEMENT & REVENUE-TO-PROFIT BREAKDOWN ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Columns: Formal Structured Financial Statement */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900 font-heading">
                Commercial Income &amp; Profit Statement
              </h3>
              <p className="text-[11px] text-slate-500">
                Period: {dateRange.replace(/_/g, ' ')} • Accounting basis: Accrual / Invoiced Realization
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
              Audited Ledger Data
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            {/* Gross Revenue */}
            <div className="flex items-center justify-between py-1 text-slate-700">
              <span>Gross Commercial Sales (Invoiced)</span>
              <span className="font-bold text-slate-900 tabular-nums">
                ₹{financialSummary.grossRevenue.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Less Returns */}
            <div className="flex items-center justify-between py-1 text-slate-500">
              <span className="flex items-center gap-1 pl-3">
                <span>Less: Customer Returns &amp; QC Refunds</span>
              </span>
              <span className="font-semibold text-rose-700 tabular-nums">
                -₹{financialSummary.totalRefunds.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Net Sales */}
            <div className="flex items-center justify-between py-2 border-t border-slate-200 font-bold text-slate-900">
              <span>Net Sales Revenue</span>
              <span className="text-sm font-heading tabular-nums">
                ₹{financialSummary.netSales.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Less COGS */}
            <div className="flex items-center justify-between py-1 text-slate-500">
              <span className="flex items-center gap-1 pl-3">
                <span>Less: Cost of Goods Sold (Purchase Batch COGS)</span>
              </span>
              <span className="font-semibold text-rose-700 tabular-nums">
                -₹{financialSummary.totalCogs.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Realized Gross Profit Highlight */}
            <div className="p-3.5 bg-amber-50/80 rounded-xl border border-amber-200/90 flex items-center justify-between text-amber-950 font-bold">
              <div>
                <span className="text-xs uppercase tracking-wide block font-semibold">
                  REALIZED GROSS PROFIT
                </span>
                <span className="text-[10px] font-sans text-amber-800 font-semibold block mt-0.5">
                  Margin: {financialSummary.grossMarginPercent.toFixed(1)}% of Net Sales
                </span>
              </div>
              <span className="text-lg font-semibold font-heading text-amber-800 tabular-nums">
                ₹{financialSummary.realizedGrossProfit.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Operating Expenses Disclosure Note */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] font-sans text-slate-600 flex items-start gap-2 leading-relaxed">
              
              <div>
                <strong className="text-slate-800 block">Operating Expenses (OpEx) Notice:</strong>
                <span>
                  Fixed warehouse rent, labor wages, and utility bills are currently managed offline. Net profit will be automatically calculated when the Operating Expense Ledger is added.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Visual Ratio Bar & Working Capital Insights */}
        <div className="lg:col-span-5 space-y-4">
          {/* Revenue vs COGS Visual Ratio */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
            <h3 className="font-semibold text-sm text-slate-900 font-heading">
              Revenue to Profit Margin Ratio
            </h3>

            {/* Stacked Ratio Bar */}
            {financialSummary.netSales > 0 ? (
              <div className="space-y-2">
                <div className="h-5 w-full bg-slate-100 rounded-lg overflow-hidden flex shadow-2xs">
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(5, (financialSummary.totalCogs / financialSummary.netSales) * 100))}%`,
                    }}
                    className="bg-rose-500 transition-all"
                    title={`COGS: ₹${financialSummary.totalCogs}`}
                  />
                  <div
                    style={{
                      width: `${Math.max(0, (financialSummary.realizedGrossProfit / financialSummary.netSales) * 100)}%`,
                    }}
                    className="bg-emerald-500 transition-all"
                    title={`Gross Profit: ₹${financialSummary.realizedGrossProfit}`}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold">
                  <div className="flex items-center gap-1.5 text-rose-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                    <span>COGS ({((financialSummary.totalCogs / (financialSummary.netSales || 1)) * 100).toFixed(1)}%)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                    <span>Gross Profit ({financialSummary.grossMarginPercent.toFixed(1)}%)</span>
                  </div>
                </div>
              </div>
            ) : (
              <span className="text-xs text-slate-400 italic">No sales recorded for this filter.</span>
            )}

            {/* Working Capital Balances */}
            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block">
                Working Capital Ledger Balances
              </span>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  
                  <div>
                    <span className="font-bold text-slate-800 block text-xs">Supplier Payables</span>
                    <span className="text-[10px] text-slate-400">Paddy guilds & millers owed</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{financialSummary.totalSupplierPayables.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  
                  <div>
                    <span className="font-bold text-slate-800 block text-xs">Customer Credit Due</span>
                    <span className="text-[10px] text-slate-400">Receivables from supermarkets</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{financialSummary.totalCustomerCredit.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Unrealized Inventory Potential Valuation */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900 font-heading">
                Unrealized Inventory Valuation
              </span>
              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Potential +{valuation.marginPercentage.toFixed(1)}%
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Estimated margin when existing warehouse stock of <strong>{valuation.totalPhysicalUnits} units</strong> is sold at full retail price.
            </p>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Unrealized Potential:</span>
              <span className="font-semibold text-sm text-emerald-700 font-heading tabular-nums">
                ₹{valuation.potentialGrossMargin.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ──────────────── 5. PAYMENT COLLECTIONS BREAKDOWN ──────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm text-slate-900 font-heading">
              Payment Method Realization &amp; Settlement Mix
            </h3>
            <p className="text-[11px] text-slate-500">
              Cash flow breakdown across instant digital settlements, cash, and wholesale credit.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { id: 'UPI', label: 'UPI / QR Instant', icon: Sparkles, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
            { id: 'CASH', label: 'Cash on Counter / COD', icon: DollarSign, color: 'text-amber-800 bg-amber-50 border-amber-200' },
            { id: 'CARD', label: 'POS Card Swipes', icon: CreditCard, color: 'text-blue-700 bg-blue-50 border-blue-200' },
            { id: 'CREDIT_ACCOUNT', label: 'Wholesale Ledger', icon: Building2, color: 'text-purple-700 bg-purple-50 border-purple-200' },
            { id: 'NET_BANKING', label: 'Bank RTGS / NEFT', icon: Store, color: 'text-slate-700 bg-slate-50 border-slate-200' },
          ].map((mode) => {
            const amount = financialSummary.paymentMap[mode.id] || 0;
            const percent = financialSummary.netSales > 0 ? (amount / financialSummary.netSales) * 100 : 0;

            return (
              <div key={mode.id} className={`p-3.5 rounded-xl border ${mode.color} space-y-1`}>
                <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">
                  {mode.label}
                </span>
                <span className="text-base font-semibold font-heading tabular-nums block">
                  ₹{amount.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] font-semibold opacity-80 block tabular-nums">
                  {percent.toFixed(1)}% of sales
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ──────────────── 6. PRODUCT PROFITABILITY & MARGIN RANKING ──────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs space-y-0">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm text-slate-900 font-heading">
              Product Sales &amp; Margin Performance Ranking
            </h3>
            <p className="text-[11px] text-slate-500">
              Granular SKU-level unit contribution, COGS basis, realized gross margin %, and live on-hand inventory.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Search */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search product, brand, SKU..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-xs p-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
            >
              <option value="REVENUE">Revenue: High to Low</option>
              <option value="PROFIT">Profit: High to Low</option>
              <option value="UNITS">Units: High to Low</option>
              <option value="MARGIN_DESC">Margin %: High to Low</option>
              <option value="MARGIN_ASC">Margin %: Low to High (Risks)</option>
              <option value="STOCK">Stock: High to Low</option>
            </select>
          </div>
        </div>

        {/* Mobile SKU Performance Cards (< md) */}
        <div className="md:hidden space-y-3 p-3 bg-slate-50/50">
          {productProfitability.map((p, idx) => {
            const isNegative = p.grossMargin < 0;
            const isLowMargin = p.grossMargin > 0 && p.grossMargin < 10;

            return (
              <div key={p.variantId} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <span className="font-mono font-bold text-slate-400 text-xs mt-0.5">#{idx + 1}</span>
                    <div>
                      <h4 className="font-semibold text-xs text-slate-900 leading-snug">
                        {p.productTitle}
                      </h4>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        {p.variantName} • {p.brandName}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
 isNegative
 ? 'bg-rose-100 text-rose-800'
 : isLowMargin
 ? 'bg-amber-100 text-amber-800'
 : 'bg-emerald-50 text-emerald-800'
 }`}
                  >
                    {p.grossMargin.toFixed(1)}% margin
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-50 rounded-xl text-center text-xs">
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">Revenue</span>
                    <span className="font-semibold text-xs text-slate-900 font-heading tabular-nums">
                      ₹{p.revenue.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">COGS</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      ₹{p.cogs.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold block">Profit</span>
                    <span className="font-semibold text-xs text-emerald-700 font-heading tabular-nums">
                      ₹{p.grossProfit.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1 text-slate-500">
                  <span>
                    Volume: <strong className="text-slate-900 font-bold tabular-nums">{p.unitsSold} units</strong>
                  </span>
                  <span>
                    Stock: <strong className={`font-mono font-bold tabular-nums ${p.stockOnHand <= 5 ? 'text-rose-600' : 'text-slate-800'}`}>{p.stockOnHand} on hand</strong>
                  </span>
                </div>
              </div>
            );
          })}

          {productProfitability.length === 0 && (
            <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
              No sales recorded for the selected period and drilldown filters.
            </div>
          )}
        </div>

        {/* Desktop SKU Performance Table (hidden md:block) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="p-3.5 w-12 text-center">Rank</th>
                <th className="p-3.5">Product &amp; Pack Size</th>
                <th className="p-3.5">Brand / Category</th>
                <th className="p-3.5 text-right">Units Sold</th>
                <th className="p-3.5 text-right">Revenue (₹)</th>
                <th className="p-3.5 text-right">COGS (₹)</th>
                <th className="p-3.5 text-right">Gross Profit (₹)</th>
                <th className="p-3.5 text-right">Margin %</th>
                <th className="p-3.5 text-right">Stock On-Hand</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {productProfitability.map((p, idx) => {
                const isNegative = p.grossMargin < 0;
                const isLowMargin = p.grossMargin > 0 && p.grossMargin < 10;

                return (
                  <tr key={p.variantId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5 text-center font-bold text-slate-400 font-mono">
                      #{idx + 1}
                    </td>

                    <td className="p-3.5 space-y-0.5">
                      <span className="font-semibold text-slate-900 block text-xs">
                        {p.productTitle}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        {p.variantName} • SKU: {p.sku}
                      </span>
                    </td>

                    <td className="p-3.5 space-y-0.5">
                      <span className="font-semibold text-slate-800 block text-xs">
                        {p.brandName}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {p.categoryName}
                      </span>
                    </td>

                    <td className="p-3.5 text-right font-bold text-slate-900 tabular-nums">
                      {p.unitsSold}
                    </td>

                    <td className="p-3.5 text-right font-semibold text-slate-900 font-heading tabular-nums text-xs">
                      ₹{p.revenue.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right text-slate-500 font-mono tabular-nums text-[11px]">
                      ₹{p.cogs.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right font-semibold font-heading tabular-nums text-xs text-emerald-700">
                      ₹{p.grossProfit.toLocaleString('en-IN')}
                    </td>

                    <td className="p-3.5 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
 isNegative
 ? 'bg-rose-100 text-rose-800'
 : isLowMargin
 ? 'bg-amber-100 text-amber-800'
 : 'bg-emerald-50 text-emerald-800'
 }`}
                      >
                        {p.grossMargin.toFixed(1)}%
                      </span>
                    </td>

                    <td className="p-3.5 text-right">
                      <span
                        className={`inline-block font-mono text-[11px] font-bold tabular-nums ${
 p.stockOnHand <= 5 ? 'text-rose-600' : 'text-slate-700'
 }`}
                      >
                        {p.stockOnHand} units
                      </span>
                    </td>
                  </tr>
                );
              })}

              {productProfitability.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-slate-400 text-xs">
                    No sales recorded for the selected period and drilldown filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
