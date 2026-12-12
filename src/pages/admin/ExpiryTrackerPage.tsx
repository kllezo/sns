import React, { useState } from 'react';
import { db } from '../../services/db';

export const ExpiryTrackerPage: React.FC = () => {
  const expiringBatches = db.getExpiringBatches();
  const [selectedUrgency, setSelectedUrgency] = useState<'ALL' | 'CRITICAL' | 'SOON' | 'SAFE'>('ALL');

  const criticalCount = expiringBatches.filter((b) => b.urgency === 'CRITICAL').length;
  const soonCount = expiringBatches.filter((b) => b.urgency === 'SOON').length;
  const safeCount = expiringBatches.filter((b) => b.urgency === 'SAFE').length;

  const totalCostAtRisk = expiringBatches
    .filter((b) => b.urgency === 'CRITICAL' || b.urgency === 'SOON')
    .reduce((sum, b) => sum + b.current_quantity * b.unit_cost, 0);

  const filteredBatches = expiringBatches.filter((b) => {
    if (selectedUrgency !== 'ALL' && b.urgency !== selectedUrgency) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 font-heading">
            Expiry
          </h1>
          <p className="text-xs text-slate-500">
            Batches ordered by best-before date. Sell the oldest first.
          </p>
        </div>

        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-right">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">
            Capital Value at Expiry Risk (&le;45 Days):
          </span>
          <span className="text-xl font-semibold text-rose-700 font-heading">
            ₹{totalCostAtRisk.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Urgency Counter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
          className={`p-5 rounded-2xl border text-left transition-all ${
 selectedUrgency === 'CRITICAL'
 ? 'border-rose-500 bg-rose-50/70 shadow-sm ring-2 ring-rose-300'
 : 'border-slate-200 bg-white hover:border-rose-300'
 }`}
        >
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
              
              Critical Urgency
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
          </div>
          <div className="text-3xl font-semibold text-rose-700 font-heading mt-2">
            {criticalCount} <span className="text-sm font-semibold text-rose-500">Batches</span>
          </div>
          <p className="text-xs text-rose-600 mt-1">Expires within 15 days (clearance priority)</p>
        </button>

        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'SOON' ? 'ALL' : 'SOON')}
          className={`p-5 rounded-2xl border text-left transition-all ${
 selectedUrgency === 'SOON'
 ? 'border-amber-500 bg-amber-50/70 shadow-sm ring-2 ring-amber-300'
 : 'border-slate-200 bg-white hover:border-amber-300'
 }`}
        >
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
              
              Expiring Soon
            </span>
          </div>
          <div className="text-3xl font-semibold text-amber-700 font-heading mt-2">
            {soonCount} <span className="text-sm font-semibold text-amber-600">Batches</span>
          </div>
          <p className="text-xs text-amber-600 mt-1">Expires within 16–45 days</p>
        </button>

        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'SAFE' ? 'ALL' : 'SAFE')}
          className={`p-5 rounded-2xl border text-left transition-all ${
 selectedUrgency === 'SAFE'
 ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-300'
 : 'border-slate-200 bg-white hover:border-emerald-300'
 }`}
        >
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
              
              Safe Shelf Life
            </span>
          </div>
          <div className="text-3xl font-semibold text-emerald-700 font-heading mt-2">
            {safeCount} <span className="text-sm font-semibold text-emerald-600">Batches</span>
          </div>
          <p className="text-xs text-emerald-600 mt-1">&gt; 45 days remaining</p>
        </button>
      </div>

      {/* Batch Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">
            Active Batch Expiry Roster (Sorted by FEFO Priority)
          </h3>
          <span className="text-xs text-slate-500 font-semibold">
            {filteredBatches.length} Batches Listed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Urgency Status</th>
                <th className="py-3 px-4">Product &amp; Variant</th>
                <th className="py-3 px-4">Batch Number</th>
                <th className="py-3 px-4">Mfg / Harvest Date</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4 text-right">Days Remaining</th>
                <th className="py-3 px-4 text-right">Current Qty</th>
                <th className="py-3 px-4 text-right">Cost Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBatches.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
 b.urgency === 'CRITICAL'
 ? 'bg-rose-100 text-rose-800 border border-rose-300'
 : b.urgency === 'SOON'
 ? 'bg-amber-100 text-amber-800 border border-amber-300'
 : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
 }`}
                    >
                      {b.urgency === 'CRITICAL' ? (
                        <>
                          
                          <span>Critical</span>
                        </>
                      ) : b.urgency === 'SOON' ? (
                        <>
                          
                          <span>Soon</span>
                        </>
                      ) : (
                        <>
                          
                          <span>Safe</span>
                        </>
                      )}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-bold text-slate-900">
                    <div>{b.variant?.product.name || 'Unknown'}</div>
                    <span className="text-[11px] font-normal text-slate-500">
                      {b.variant?.variant_name} ({b.variant?.sku})
                    </span>
                  </td>

                  <td className="py-3 px-4 font-mono font-bold text-slate-700">
                    {b.batch_number}
                  </td>

                  <td className="py-3 px-4 text-slate-600 font-mono">
                    {b.manufacturing_date || '—'}
                  </td>

                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {b.expiry_date || '—'}
                  </td>

                  <td className="py-3 px-4 text-right font-semibold text-sm">
                    <span
                      className={
                        b.daysRemaining <= 15
                          ? 'text-rose-600'
                          : b.daysRemaining <= 45
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }
                    >
                      {b.daysRemaining} days
                    </span>
                  </td>

                  <td className="py-3 px-4 text-right font-bold text-slate-900">
                    {b.current_quantity} {b.variant?.unit.short_code}
                  </td>

                  <td className="py-3 px-4 text-right font-bold text-slate-800">
                    ₹{(b.current_quantity * b.unit_cost).toLocaleString('en-IN')}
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
