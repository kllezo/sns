import React from 'react';
import { HydratedSale } from '../../types/database';
import { X } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
interface WholesaleInvoiceModalProps {
  sale: HydratedSale | null;
  onClose: () => void;
}

export const WholesaleInvoiceModal: React.FC<WholesaleInvoiceModalProps> = ({ sale, onClose }) => {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const invoiceDate = new Date(sale.created_at).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-sm max-w-3xl w-full overflow-hidden border border-slate-200">
        {/* Modal Top Bar */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="font-semibold text-base">Tax Invoice — {sale.sale_number}</h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              GST Tax Invoice
            </span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invoice Body */}
        <div className="p-8 space-y-6 text-sm text-slate-800">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-slate-200 pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold text-xs tracking-wider">
                  SNS
                </span>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  SNS RICE MILLS & WHOLESALE COMMERCE
                </h1>
              </div>
              <p className="text-xs text-slate-600">Industrial Grain Processing Zone, Bodhan Road</p>
              <p className="text-xs text-slate-600">Nizamabad, Telangana - 503001</p>
              <p className="text-xs text-slate-600 font-medium mt-1">
                GSTIN: <span className="font-bold text-slate-900">36AABCS4455P1Z9</span> | State Code: 36 (Telangana)
              </p>
              <p className="text-xs text-slate-600">Email: wholesale@snsrice.com | Tel: +91 98490 12345</p>
            </div>

            <div className="text-right space-y-1">
              <div className="text-2xl font-semibold text-amber-700 tracking-tight">TAX INVOICE</div>
              <div className="text-xs font-semibold text-slate-500">Invoice No:</div>
              <div className="text-sm font-bold text-slate-900">{sale.sale_number}</div>
              <div className="text-xs text-slate-600">Date: {invoiceDate}</div>
              <div className="text-xs text-slate-600">Channel: {enumLabel(sale.channel)}</div>
            </div>
          </div>

          {/* Billed To / Shipped To */}
          <div className="grid grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
            <div>
              <span className="font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Billed To (Customer):
              </span>
              <p className="font-bold text-slate-900 text-sm">
                {sale.customer ? sale.customer.business_name || sale.customer.full_name : 'Counter Walk-in Wholesale Customer'}
              </p>
              {sale.customer && (
                <>
                  <p className="text-slate-600">Contact Person: {sale.customer.full_name}</p>
                  <p className="text-slate-600">Phone: {sale.customer.phone}</p>
                  {sale.customer.gstin && (
                    <p className="text-slate-900 font-semibold mt-0.5">
                      GSTIN: {sale.customer.gstin}
                    </p>
                  )}
                </>
              )}
            </div>

            <div>
              <span className="font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Payment & Terms:
              </span>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600">Payment Method:</span>
                  <span className="font-semibold text-slate-900">{enumLabel(sale.payment_method)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Payment Status:</span>
                  <span className="font-semibold text-emerald-700">{enumLabel(sale.payment_status)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Supply State:</span>
                  <span className="text-slate-900">Telangana (Intra-State)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[11px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3">HSN Code</th>
                  <th className="py-2.5 px-3 text-right">Pack Size</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                  <th className="py-2.5 px-3 text-right">Tax Rate</th>
                  <th className="py-2.5 px-3 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sale.items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {item.variant.product.name}
                      <span className="block text-[11px] font-normal text-slate-500">
                        {item.variant.variant_name} ({item.variant.sku})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {item.variant.product.hsn_code || '10063010'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {item.variant.pack_size} {item.variant.unit.short_code}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800">
                      ₹{item.unit_price.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {item.variant.product.gst_rate}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      ₹{item.subtotal.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom Summary */}
          <div className="flex justify-between items-end pt-2">
            <div className="text-xs text-slate-500 max-w-sm space-y-1">
              <p className="font-semibold text-slate-700">Bank Details for RTGS / NEFT:</p>
              <p>Bank: HDFC Bank Ltd | A/C Name: SNS Rice Millers & Wholesale</p>
              <p>A/C No: 50200088992211 | IFSC: HDFC0001842</p>
              <p className="italic text-[11px] pt-1 text-slate-400">
                This is a computer-generated tax invoice and requires no physical seal.
              </p>
            </div>

            <div className="w-64 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-semibold text-slate-900">
                  ₹{sale.subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              {sale.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Special Wholesale Discount:</span>
                  <span>-₹{sale.discount_amount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>GST (CGST + SGST):</span>
                <span>₹0.00 (Exempt/Inclusive)</span>
              </div>
              <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-sm font-semibold text-slate-900">
                <span>Total Amount:</span>
                <span className="text-amber-700">₹{sale.total_amount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-8 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <span className="text-xs text-slate-500 font-mono">
            Verified by SNS Operational Core Engine
          </span>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium rounded-lg text-sm hover:bg-white"
            >
              Close
            </button>
            <button
              onClick={handlePrint}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-sm flex items-center gap-2 shadow-sm"
            >
              
              Print Invoice (A4)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
