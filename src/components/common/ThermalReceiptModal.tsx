import React from 'react';
import { HydratedSale } from '../../types/database';
import { X } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
interface ThermalReceiptModalProps {
  sale: HydratedSale | null;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({ sale, onClose }) => {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = new Date(sale.created_at).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const totalSavings = sale.items.reduce((sum, item) => {
    const mrpDiff = Math.max(0, item.unit_mrp - item.unit_price);
    return sum + mrpDiff * item.quantity;
  }, 0) + sale.discount_amount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-sm max-w-md w-full overflow-hidden border border-slate-200">
        {/* Header Bar */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            
            <span className="font-semibold text-sm">Sale Completed — Receipt Ready</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Container preview */}
        <div className="p-6 bg-slate-100 flex justify-center">
          <div
            id="thermal-receipt-print-area"
            className="bg-white p-5 rounded-md shadow-sm border border-slate-300 w-full max-w-[340px] text-xs font-mono text-slate-800 leading-relaxed"
          >
            {/* Store Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-400">
              <h2 className="font-bold text-base tracking-wider text-slate-900">
                SNS WHOLESALE COMMERCE
              </h2>
              <p className="text-[10px] text-slate-600">SNS Rice Millers & Grain Processors</p>
              <p className="text-[10px] text-slate-600">Main Market Road, Bodhan - Nizamabad</p>
              <p className="text-[10px] text-slate-600">GSTIN: 36AABCS4455P1Z9 | Ph: +91 98490 12345</p>
            </div>

            {/* Receipt Meta */}
            <div className="py-2.5 border-b border-dashed border-slate-400 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>INVOICE:</span>
                <span className="font-bold">{sale.sale_number}</span>
              </div>
              <div className="flex justify-between">
                <span>DATE:</span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span>CHANNEL:</span>
                <span className="uppercase">{enumLabel(sale.channel)}</span>
              </div>
              {sale.customer && (
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>CUSTOMER:</span>
                  <span className="truncate max-w-[170px]">
                    {sale.customer.business_name || sale.customer.full_name}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>PAYMENT:</span>
                <span className="font-bold">{enumLabel(sale.payment_method)}</span>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="py-2.5 border-b border-dashed border-slate-400">
              <div className="flex justify-between font-bold text-[10px] pb-1 border-b border-slate-200">
                <span className="w-1/2">ITEM</span>
                <span className="w-1/6 text-right">QTY</span>
                <span className="w-1/6 text-right">RATE</span>
                <span className="w-1/6 text-right">TOTAL</span>
              </div>
              <div className="divide-y divide-slate-100">
                {sale.items.map((item) => (
                  <div key={item.id} className="py-1.5 text-[10.5px]">
                    <div className="font-semibold text-slate-900">
                      {item.variant.product.name}
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span className="text-[10px]">{item.variant.variant_name}</span>
                      <div className="flex gap-2">
                        <span>{item.quantity}</span>
                        <span>×</span>
                        <span>₹{item.unit_price}</span>
                        <span className="font-bold text-slate-900 ml-1">
                          ₹{item.subtotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Totals */}
            <div className="py-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>₹{sale.subtotal.toLocaleString('en-IN')}</span>
              </div>
              {sale.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount:</span>
                  <span>-₹{sale.discount_amount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-300">
                <span>NET TOTAL:</span>
                <span>₹{sale.total_amount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Savings & Footer */}
            {totalSavings > 0 && (
              <div className="mt-2 py-1.5 px-2 bg-emerald-50 border border-emerald-200 text-center rounded text-[10px] text-emerald-800 font-bold">
                Total Customer Savings: ₹{totalSavings.toLocaleString('en-IN')}
              </div>
            )}

            <div className="text-center pt-3 text-[10px] text-slate-500 space-y-0.5">
              <p>*** THANK YOU FOR YOUR BUSINESS! ***</p>
              <p>Goods once sold can be returned within 3 days.</p>
              <p>Quality Guarantee by SNS Millers.</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 font-medium rounded-lg text-sm hover:bg-slate-50 transition-colors"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-sm flex items-center gap-2 shadow-sm transition-all"
          >
            
            Print Thermal Slip (80mm)
          </button>
        </div>
      </div>
    </div>
  );
};
