import React from 'react';
import { db } from '../../services/db';
import { HydratedSale } from '../../types/database';
import { Receipt, Printer, FileText } from 'lucide-react';
import { AdminTab } from '../../components/admin/AdminSidebar';

import { enumLabel } from '../../utils/formatters';
interface AdminDashboardPageProps {
  onNavigateTab: (tab: AdminTab) => void;
  onViewSaleReceipt: (sale: HydratedSale) => void;
  onViewSaleInvoice: (sale: HydratedSale) => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  onNavigateTab,
  onViewSaleReceipt,
  onViewSaleInvoice,
}) => {
  const health = db.getCommercialHealth();
  const valuation = db.getInventoryValuation();
  const sales = db.getHydratedSales();
  const expiring = db.getExpiringBatches();

  return (
    <div className="space-y-6 pb-12">
      {/* Top Welcome & Quick Actions */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">
              Telangana Mill Hub
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Overview
          </h1>
          <p className="text-xs text-slate-500">
            Sales, stock value and what needs attention today.
          </p>
        </div>

        {/* Quick Launch Buttons */}
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigateTab('pos')}
            className="px-3 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 shadow-sm transition-all cursor-pointer"
          >
            
            <span className="text-[11px] sm:text-xs">POS Terminal</span>
          </button>

          <button
            onClick={() => onNavigateTab('products')}
            className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 transition-all cursor-pointer"
          >
            
            <span className="text-[11px] sm:text-xs">New product</span>
          </button>

          <button
            onClick={() => onNavigateTab('procurement')}
            className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 transition-all cursor-pointer"
          >
            
            <span className="text-[11px] sm:text-xs">Purchase</span>
          </button>
        </div>
      </div>

      {/* KPI Commercial Health Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
        {/* Total Revenue */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
              Revenue
            </span>
            
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-semibold text-slate-900 font-heading tabular-nums">
              ₹{health.totalRevenue.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 tabular-nums line-clamp-1">
              {health.totalTransactions} sales · {health.totalUnitsSold} units
            </div>
          </div>
        </div>

        {/* Gross Profit & Margin */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
              Gross Profit
            </span>
            
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-semibold text-amber-800 font-heading tabular-nums">
              ₹{health.totalProfit.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-emerald-700 mt-0.5 tabular-nums">
              {health.profitMarginPercent.toFixed(1)}% margin
            </div>
          </div>
        </div>

        {/* Inventory Valuation */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
              Inventory Value (Cost)
            </span>
            
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-semibold text-slate-900 font-heading tabular-nums">
              ₹{valuation.totalCostValue.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 tabular-nums line-clamp-1">
              {valuation.totalPhysicalUnits} units on hand
            </div>
          </div>
        </div>

        {/* Receivables & Credit */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
              Receivables
            </span>
            
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-semibold text-purple-900 font-heading tabular-nums">
              ₹{health.totalReceivables.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
              Owed by wholesale customers
            </div>
          </div>
        </div>
      </div>

      {/* Operational Warnings / Status Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Low Stock Warning Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <h4 className="font-bold text-sm text-slate-900">
                {valuation.lowStockCount} {valuation.lowStockCount === 1 ? 'item' : 'items'} below minimum stock
              </h4>
              <p className="text-xs text-slate-500">
                Check stock or open the reorder planner.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('inventory')}
            className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs hover:bg-rose-100 transition-colors"
          >
            Review stock
          </button>
        </div>

        {/* Expiring Batches FEFO Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <h4 className="font-bold text-sm text-slate-900">
                {expiring.length} {expiring.length === 1 ? 'batch' : 'batches'} nearing expiry
              </h4>
              <p className="text-xs text-slate-500">
                Sell these first to avoid write-offs.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('expiry')}
            className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs hover:bg-amber-100 transition-colors"
          >
            View expiry
          </button>
        </div>
      </div>



      {/* Recent Sales History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base font-heading">
              Recent sales
            </h3>
            <p className="text-xs text-slate-500">
              Counter, website and wholesale
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('sales')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>All invoices</span>
            
          </button>
        </div>

        {/* Mobile Sales Record Cards (< md) */}
        <div className="md:hidden space-y-3">
          {sales.slice(0, 5).map((s) => (
            <div key={s.id} className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-xs font-mono">{s.sale_number}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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
                  <div className="font-semibold text-slate-900 text-sm tabular-nums">
                    ₹{s.total_amount.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-700 tabular-nums">
                    +₹{s.gross_profit.toLocaleString('en-IN')} profit
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-1.5 border-t border-slate-200/70">
                <div className="truncate max-w-[180px]">
                  <span className="font-medium text-slate-800 block truncate">
                    {s.customer ? s.customer.business_name || s.customer.full_name : 'Counter Walk-in'}
                  </span>
                  <span className="text-[10px] text-slate-500 block tabular-nums">
                    {s.items.length} {s.items.length === 1 ? 'item' : 'items'} • {enumLabel(s.payment_method)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewSaleReceipt(s)}
                    title="Print 80mm Thermal Receipt"
                    className="p-2 rounded-xl text-slate-600 hover:text-amber-800 hover:bg-amber-50 border border-slate-200 bg-white transition-colors touch-target flex items-center justify-center cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewSaleInvoice(s)}
                    title="View A4 Tax Invoice"
                    className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 bg-white transition-colors touch-target flex items-center justify-center cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table (md:block hidden) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[11px] border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Invoice #</th>
                <th className="py-2.5 px-3">Channel</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Items</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
                <th className="py-2.5 px-3 text-right">COGS</th>
                <th className="py-2.5 px-3 text-right">Profit</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.slice(0, 5).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-3 font-bold text-slate-900">{s.sale_number}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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
                  <td className="py-3 px-3 font-semibold text-slate-800">
                    {s.customer ? s.customer.business_name || s.customer.full_name : 'Counter Walk-in'}
                  </td>
                  <td className="py-3 px-3 text-slate-500">
                    {s.items.length} {s.items.length === 1 ? 'item' : 'items'}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-900">
                    ₹{s.total_amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-500">
                    ₹{s.total_cogs.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-emerald-700">
                    ₹{s.gross_profit.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-semibold text-slate-700">{enumLabel(s.payment_method)}</span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => onViewSaleReceipt(s)}
                        title="Print 80mm Thermal Receipt"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onViewSaleInvoice(s)}
                        title="View A4 Tax Invoice"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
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
