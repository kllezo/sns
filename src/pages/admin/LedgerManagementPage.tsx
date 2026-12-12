import React, { useState, useMemo } from 'react';
import { db } from '../../services/db';
import { CustomerLedger, HydratedSale } from '../../types/database';
import { Filter, Search } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
export type LedgerNicheFilter = 'ALL' | 'RICE' | 'PULSES' | 'GROCERIES' | 'SNS';

export const LedgerManagementPage: React.FC = () => {
  const sales = db.getHydratedSales();
  const customers = db.getCustomers();

  const [nicheFilter, setNicheFilter] = useState<LedgerNicheFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'AMOUNT_DESC'>('NEWEST');

  // Derive Ledger Transactions from unified sales and customer accounts
  const filteredTransactions = useMemo(() => {
    return sales
      .filter((s) => {
        // Niche Filters derived from real product/category/brand relationships
        if (nicheFilter === 'RICE') {
          const hasRice = s.items.some((i) => i.variant?.category?.slug === 'rice-grains');
          if (!hasRice) return false;
        } else if (nicheFilter === 'PULSES') {
          const hasPulses = s.items.some((i) => i.variant?.category?.slug === 'dals-pulses');
          if (!hasPulses) return false;
        } else if (nicheFilter === 'SNS') {
          const hasSns = s.items.some((i) => i.variant?.brand?.is_in_house);
          if (!hasSns) return false;
        } else if (nicheFilter === 'GROCERIES') {
          const hasGrocery = s.items.some((i) => i.variant?.category?.slug !== 'rice-grains');
          if (!hasGrocery) return false;
        }

        // Search
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchNum = s.sale_number.toLowerCase().includes(q);
          const matchCust =
            s.customer?.business_name?.toLowerCase().includes(q) ||
            s.customer?.full_name?.toLowerCase().includes(q);
          if (!matchNum && !matchCust) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'NEWEST') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (sortBy === 'OLDEST') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortBy === 'AMOUNT_DESC') return b.total_amount - a.total_amount;
        return 0;
      });
  }, [sales, nicheFilter, searchTerm, sortBy]);

  const totalNicheRevenue = filteredTransactions.reduce((sum, s) => sum + s.total_amount, 0);
  const totalNicheProfit = filteredTransactions.reduce((sum, s) => sum + s.gross_profit, 0);

  return (
    <div className="space-y-6 pb-16">
      {/* Title Bar */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight font-heading">
            Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Sales by category and brand, with profit on each transaction.
          </p>
        </div>

        {/* Niche Filter Switcher */}
        <div className="flex flex-wrap p-1 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold gap-1 self-start sm:self-auto">
          {[
            { id: 'ALL', label: 'All Transactions' },
            { id: 'RICE', label: 'Rice Ledger' },
            { id: 'PULSES', label: 'Pulses Ledger' },
            { id: 'GROCERIES', label: 'Groceries Ledger' },
            { id: 'SNS', label: 'SNS Brand Ledger' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setNicheFilter(tab.id as any)}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
 nicheFilter === tab.id
 ? 'bg-amber-600 text-white shadow-xs font-bold'
 : 'text-slate-600 hover:text-slate-900'
 }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Metric Cards for Filtered Niche */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {nicheFilter} Transactions Count
          </span>
          <div className="text-2xl font-semibold text-slate-900 font-heading mt-1">
            {filteredTransactions.length} Invoices
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Matching sales</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {nicheFilter} Total Billed Revenue
          </span>
          <div className="text-2xl font-semibold text-amber-800 font-heading mt-1">
            ₹{totalNicheRevenue.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Across retail, POS, and online sales</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {nicheFilter} Gross Margin Realized
          </span>
          <div className="text-2xl font-semibold text-emerald-700 font-heading mt-1">
            ₹{totalNicheProfit.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Margin: {totalNicheRevenue > 0 ? Math.round((totalNicheProfit / totalNicheRevenue) * 100) : 0}%
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by invoice number or customer name..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Sort By:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 text-xs focus:outline-none"
          >
            <option value="NEWEST">Newest Date First</option>
            <option value="OLDEST">Oldest Date First</option>
            <option value="AMOUNT_DESC">Highest Amount First</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-6">Entry Ref</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Account / Entity</th>
                <th className="py-3.5 px-4">Channel</th>
                <th className="py-3.5 px-4">Commodity Lines</th>
                <th className="py-3.5 px-4 text-right">Debit (Amount)</th>
                <th className="py-3.5 px-4 text-right">COGS</th>
                <th className="py-3.5 px-4 text-right">Gross Profit</th>
                <th className="py-3.5 px-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-6 font-bold font-mono text-slate-900">
                    {s.sale_number}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {new Date(s.created_at).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">
                    {s.customer ? s.customer.business_name || s.customer.full_name : 'Walk-in Retail Cash'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 text-slate-700">
                      {enumLabel(s.channel)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                    <div className="truncate">
                      {s.items.map((i) => `${i.quantity}x ${i.variant?.product?.name}`).join(', ')}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                    ₹{s.total_amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500">
                    ₹{s.total_cogs.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                    ₹{s.gross_profit.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      SETTLED
                    </span>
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
