import React, { useState, useMemo } from 'react';
import { db } from '../../services/db';
import { transactionEngine } from '../../services/transactionEngine';
import { HydratedSale } from '../../types/database';
import { Receipt, Printer, FileText, RotateCcw, Search, Filter } from 'lucide-react';
import { ThermalReceiptModal } from '../../components/common/ThermalReceiptModal';
import { WholesaleInvoiceModal } from '../../components/common/WholesaleInvoiceModal';

import { enumLabel } from '../../utils/formatters';
export const SalesInvoicesPage: React.FC = () => {
  const sales = db.getHydratedSales();
  const categories = db.getCategories();
  const brands = db.getBrands();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'REVENUE_DESC' | 'PROFIT_DESC'>('NEWEST');

  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<HydratedSale | null>(null);
  const [selectedSaleForInvoice, setSelectedSaleForInvoice] = useState<HydratedSale | null>(null);

  // Return Processing Modal State
  const [returnSale, setReturnSale] = useState<HydratedSale | null>(null);
  const [returnReason, setReturnReason] = useState<'DAMAGED' | 'WRONG_ITEM' | 'QUALITY_ISSUE' | 'CUSTOMER_RETURN'>('CUSTOMER_RETURN');
  const [restockInventory, setRestockInventory] = useState(true);
  const [returnSuccessMessage, setReturnSuccessMessage] = useState<string | null>(null);

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnSale) return;

    try {
      const returnItems = returnSale.items.map((i) => ({
        variant_id: i.variant_id,
        quantity: i.quantity,
        refund_unit_price: i.unit_price,
      }));

      const ret = transactionEngine.processReturn({
        sale_id: returnSale.id,
        customer_id: returnSale.customer_id,
        items: returnItems,
        reason: returnReason,
        restock_inventory: restockInventory,
      });

      setReturnSuccessMessage(
        `Return ${ret.return_number} processed. Refunded ₹${ret.total_refund_amount.toLocaleString('en-IN')}.${restockInventory ? ' Stock replenished into inventory ledger.' : ''}`
      );
      setReturnSale(null);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredSales = useMemo(() => {
    return sales
      .filter((s) => {
        if (selectedChannel !== 'ALL' && s.channel !== selectedChannel) return false;

        // Category filter: at least one item matches category
        if (selectedCategory !== 'ALL') {
          const hasCat = s.items.some((i) => i.variant?.category?.slug === selectedCategory);
          if (!hasCat) return false;
        }

        // Brand filter: at least one item matches brand
        if (selectedBrand !== 'ALL') {
          if (selectedBrand === 'SNS_ONLY') {
            const hasSns = s.items.some((i) => i.variant?.brand?.is_in_house);
            if (!hasSns) return false;
          } else {
            const hasBrand = s.items.some((i) => i.variant?.brand?.id === selectedBrand || i.variant?.product?.brand_id === selectedBrand);
            if (!hasBrand) return false;
          }
        }

        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchNum = s.sale_number.toLowerCase().includes(q);
          const matchCust =
            s.customer?.business_name?.toLowerCase().includes(q) ||
            s.customer?.full_name?.toLowerCase().includes(q);
          const matchItems = s.items.some((i) =>
            i.variant?.product?.name?.toLowerCase().includes(q)
          );
          if (!matchNum && !matchCust && !matchItems) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'NEWEST') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (sortBy === 'OLDEST') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortBy === 'REVENUE_DESC') return b.total_amount - a.total_amount;
        if (sortBy === 'PROFIT_DESC') return b.gross_profit - a.gross_profit;
        return 0;
      });
  }, [sales, selectedChannel, selectedCategory, selectedBrand, searchTerm, sortBy]);

  return (
    <div className="space-y-6 pb-16">
      {/* Modals */}
      <ThermalReceiptModal
        sale={selectedSaleForReceipt}
        onClose={() => setSelectedSaleForReceipt(null)}
      />
      <WholesaleInvoiceModal
        sale={selectedSaleForInvoice}
        onClose={() => setSelectedSaleForInvoice(null)}
      />

      {/* Header Bar */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight font-heading">
            Sales &amp; invoices
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Every sale from the counter, the website and wholesale orders.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-amber-50 text-amber-900 text-xs font-bold border border-amber-200 self-start sm:self-auto">
          {filteredSales.length} Matching Invoices
        </div>
      </div>

      {returnSuccessMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-center gap-2">
          
          <span>{returnSuccessMessage}</span>
        </div>
      )}

      {/* Search & Niche Filter Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          {/* Search */}
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search invoice #, customer, item..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} Sales
                </option>
              ))}
            </select>
          </div>

          {/* Brand Niche Filter */}
          <div>
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Brands</option>
              <option value="SNS_ONLY">SNS Brand Sales Only</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} Sales
                </option>
              ))}
            </select>
          </div>

          {/* Channel Filter */}
          <div>
            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Channels</option>
              <option value="POS">POS Terminal</option>
              <option value="ONLINE">Customer Online Store</option>
              <option value="MANUAL_WHOLESALE">Manual Wholesale</option>
            </select>
          </div>
        </div>

        {/* Quick Presets & Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 font-medium mr-1">Quick Filters:</span>
            <button
              onClick={() => {
                setSelectedCategory('rice-grains');
                setSelectedBrand('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
 selectedCategory === 'rice-grains' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
            >
              Rice Sales Only
            </button>
            <button
              onClick={() => {
                setSelectedBrand('SNS_ONLY');
                setSelectedCategory('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
 selectedBrand === 'SNS_ONLY' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
            >
              SNS Products Only
            </button>
            <button
              onClick={() => {
                setSelectedCategory('dals-pulses');
                setSelectedBrand('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
 selectedCategory === 'dals-pulses' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
            >
              Dals &amp; Pulses Sales
            </button>
            {(selectedCategory !== 'ALL' || selectedBrand !== 'ALL' || selectedChannel !== 'ALL') && (
              <button
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedBrand('ALL');
                  setSelectedChannel('ALL');
                }}
                className="text-amber-700 hover:text-amber-800 font-bold ml-2"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 font-semibold text-slate-800 text-xs focus:outline-none"
            >
              <option value="NEWEST">Newest Date</option>
              <option value="OLDEST">Oldest Date</option>
              <option value="REVENUE_DESC">Highest Revenue</option>
              <option value="PROFIT_DESC">Highest Gross Profit</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Invoice Record Cards (< md) */}
      <div className="md:hidden space-y-3">
        {filteredSales.map((s) => (
          <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-900 text-xs">{s.sale_number}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
 s.channel === 'POS'
 ? 'bg-amber-100 text-amber-900'
 : s.channel === 'ONLINE'
 ? 'bg-blue-100 text-blue-900'
 : 'bg-purple-100 text-purple-900'
 }`}
                >
                  {enumLabel(s.channel)}
                </span>
              </div>
              <div className="text-right">
                <span className="font-semibold text-sm text-slate-900 font-heading tabular-nums block">
                  ₹{s.total_amount.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] font-bold text-emerald-700 tabular-nums block">
                  +₹{s.gross_profit.toLocaleString('en-IN')} profit
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-600 pt-1 border-t border-slate-100 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  {s.customer ? s.customer.business_name || s.customer.full_name : 'Counter Retail Customer'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {new Date(s.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {s.items.map((i) => `${i.quantity}× ${i.variant?.variant_name || i.variant?.product?.name}`).join(', ')}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-xs">
              <span className="font-semibold text-slate-600 text-[11px]">
                Paid via <span className="font-bold text-slate-900">{enumLabel(s.payment_method)}</span>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSaleForReceipt(s)}
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors touch-target flex items-center justify-center cursor-pointer"
                  title="Print 80mm Receipt"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSaleForInvoice(s)}
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors touch-target flex items-center justify-center cursor-pointer"
                  title="Print B2B Invoice"
                >
                  <FileText className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setReturnSale(s)}
                  className="p-2 rounded-xl border border-slate-200 text-amber-700 hover:bg-amber-50 transition-colors touch-target flex items-center justify-center cursor-pointer"
                  title="Process Return"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredSales.length === 0 && (
          <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
            No sales or invoices match the filters.
          </div>
        )}
      </div>

      {/* Desktop Sales Invoices Table (hidden md:block) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-6">Invoice #</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Channel</th>
                <th className="py-3.5 px-4">Customer Account</th>
                <th className="py-3.5 px-4">Items Breakdown</th>
                <th className="py-3.5 px-4 text-right">Revenue</th>
                <th className="py-3.5 px-4 text-right">COGS</th>
                <th className="py-3.5 px-4 text-right">Gross Profit</th>
                <th className="py-3.5 px-4">Payment</th>
                <th className="py-3.5 px-6 text-center">Print / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSales.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-6 font-bold text-slate-900 font-mono text-xs">
                    {s.sale_number}
                  </td>

                  <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                    {new Date(s.created_at).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
 s.channel === 'POS'
 ? 'bg-amber-100 text-amber-900'
 : s.channel === 'ONLINE'
 ? 'bg-blue-100 text-blue-900'
 : 'bg-purple-100 text-purple-900'
 }`}
                    >
                      {enumLabel(s.channel)}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-semibold text-slate-800">
                    {s.customer ? s.customer.business_name || s.customer.full_name : 'Counter Retail Customer'}
                  </td>

                  <td className="py-3.5 px-4 text-slate-600">
                    <div className="space-y-0.5">
                      {s.items.map((i) => (
                        <div key={i.id} className="text-[11px]">
                          <strong>{i.quantity}</strong> × {i.variant?.product?.name || i.variant?.variant_name}
                        </div>
                      ))}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right font-semibold text-slate-900 text-sm">
                    ₹{s.total_amount.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono text-slate-500 text-xs">
                    ₹{s.total_cogs.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <span className="font-semibold text-emerald-700 text-xs block">
                      ₹{s.gross_profit.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      ({s.total_amount > 0 ? Math.round((s.gross_profit / s.total_amount) * 100) : 0}%)
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-bold text-slate-700 text-[11px]">
                    {enumLabel(s.payment_method)}
                  </td>

                  <td className="py-3.5 px-6 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => setSelectedSaleForReceipt(s)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        title="Print 80mm Receipt"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setSelectedSaleForInvoice(s)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        title="Print B2B Invoice"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setReturnSale(s)}
                        className="p-1.5 rounded-lg border border-slate-200 text-amber-700 hover:bg-amber-50"
                        title="Process Return"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
