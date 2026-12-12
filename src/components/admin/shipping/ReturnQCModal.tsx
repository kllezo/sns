// SNS Wholesale Commerce OS — Return QC Inspection & Inventory Restock Modal
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { HydratedOrder } from '../../../types/database';

interface ReturnQCModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: HydratedOrder;
  onConfirm: (params: {
    qc_condition: 'GOOD' | 'DAMAGED' | 'OPENED' | 'UNSELLABLE';
    restock: boolean;
    notes?: string;
    inspector?: string;
  }) => void;
}

export const ReturnQCModal: React.FC<ReturnQCModalProps> = ({
  isOpen,
  onClose,
  order,
  onConfirm,
}) => {
  const [condition, setCondition] = useState<'GOOD' | 'DAMAGED' | 'OPENED' | 'UNSELLABLE'>('GOOD');
  const [restock, setRestock] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [inspector, setInspector] = useState('QC Lead Ramesh (Bay 2)');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      qc_condition: condition,
      restock: condition === 'GOOD' ? restock : false,
      notes,
      inspector,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-sm border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            
            <div>
              <h3 className="font-semibold text-sm text-slate-900 font-heading">
                Return Quality Control (QC) & Restock Assessment
              </h3>
              <p className="text-[10px] text-slate-500 font-mono">
                Order #{order.order_number} • Customer: {order.customer.full_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Item details */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Items Returned for Inspection
            </span>
            {order.items.map((i) => (
              <div key={i.id} className="flex justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  {i.variant.product.name} ({i.variant.variant_name})
                </span>
                <span className="font-bold text-slate-900 font-mono">
                  × {i.quantity} units
                </span>
              </div>
            ))}
          </div>

          {/* Condition Radio Options */}
          <div className="space-y-2">
            <label className="font-bold text-xs text-slate-700 block">
              Physical Condition Assessment:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  id: 'GOOD',
                  label: 'Good / Resellable',
                  desc: 'Factory seal intact, packaging pristine. Eligible for live restock.',
                  color: 'border-emerald-500 bg-emerald-50/40 text-emerald-900',
                },
                {
                  id: 'DAMAGED',
                  label: 'Damaged / Wet',
                  desc: 'Bag torn or water exposure. Requires write-off loss ledger entry.',
                  color: 'border-rose-500 bg-rose-50/40 text-rose-900',
                },
                {
                  id: 'OPENED',
                  label: 'Opened / Repack',
                  desc: 'Outer seal broken. Requires repackaging before commercial sale.',
                  color: 'border-amber-500 bg-amber-50/40 text-amber-900',
                },
                {
                  id: 'UNSELLABLE',
                  label: 'Unsellable / Scrap',
                  desc: 'Contaminated or expired. Marked for industrial disposal.',
                  color: 'border-slate-500 bg-slate-100 text-slate-900',
                },
              ].map((opt) => {
                const isSelected = condition === opt.id;
                return (
                  <div
                    key={opt.id}
                    onClick={() => setCondition(opt.id as any)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
 isSelected
 ? `${opt.color} ring-1 ring-amber-500/30 font-bold shadow-xs`
 : 'border-slate-200 bg-white hover:border-slate-300'
 }`}
                  >
                    <div className="font-bold mb-0.5">{opt.label}</div>
                    <p className="text-[10px] text-slate-500 leading-tight font-normal">
                      {opt.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Restock Checkbox */}
          {condition === 'GOOD' ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-emerald-900 block">
                  Restore Inventory to Live Stock
                </span>
                <span className="text-[10px] text-emerald-700">
                  Atomically updates warehouse on-hand stock and logs RETURN_RESTOCK movement.
                </span>
              </div>
              <input
                type="checkbox"
                checked={restock}
                onChange={(e) => setRestock(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
            </div>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800">
              
              <span>
                Goods are not in GOOD condition. Inventory will <strong>NOT</strong> be returned to sellable warehouse stock.
              </span>
            </div>
          )}

          {/* Inspector name & notes */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-xs text-slate-700 block mb-1">
                QC Inspector:
              </label>
              <input
                type="text"
                value={inspector}
                onChange={(e) => setInspector(e.target.value)}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="font-bold text-xs text-slate-700 block mb-1">
                QC Inspection Notes:
              </label>
              <input
                type="text"
                placeholder="Bag verified, moisture meter checked"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-all flex items-center gap-1.5"
            >
              
              <span>Commit QC Assessment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
