// SNS Wholesale Commerce OS — Carrier Handover Pickup Manifest Modal
import React from 'react';
import { X } from 'lucide-react';
import { Shipment, HydratedOrder } from '../../../types/database';

interface PickupManifestModalProps {
  isOpen: boolean;
  onClose: () => void;
  manifestNumber?: string;
  courierName?: string;
  shipments: Shipment[];
  orders: HydratedOrder[];
}

export const PickupManifestModal: React.FC<PickupManifestModalProps> = ({
  isOpen,
  onClose,
  manifestNumber = 'PU-2026-0021',
  courierName = 'Delhivery Logistics',
  shipments,
  orders,
}) => {
  if (!isOpen) return null;

  const totalPackages = shipments.reduce((sum, s) => sum + s.packages.length, 0) || shipments.length || 1;
  const totalWeight = shipments.reduce((sum, s) => sum + s.total_weight_kg, 0) || 55.0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-sm border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            
            <div>
              <h3 className="font-semibold text-sm text-slate-900 font-heading">
                Carrier Handover Manifest Sheet
              </h3>
              <p className="text-[10px] text-slate-500 font-mono">
                Manifest #{manifestNumber} • {courierName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
            >
              
              <span>Print Manifest</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Manifest Sheet */}
        <div className="p-6 overflow-y-auto flex-1 font-sans text-xs space-y-4">
          <div className="border border-slate-300 rounded-xl p-4 bg-slate-50/50 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                Consignor Origin
              </span>
              <strong className="text-sm font-semibold text-slate-900 block font-heading">
                SNS Wholesale Commerce Hub
              </strong>
              <p className="text-[11px] text-slate-600">
                Plot 42, Nizamabad Rice Industrial Complex, Nizamabad, TS - 503001
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                Manifest Reference
              </span>
              <strong className="text-base font-semibold font-mono text-amber-800 block">
                {manifestNumber}
              </strong>
              <p className="text-[11px] text-slate-500">
                Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* Aggregate Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Shipments</span>
              <strong className="text-lg font-semibold text-slate-900 font-heading">
                {shipments.length}
              </strong>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Packages</span>
              <strong className="text-lg font-semibold text-slate-900 font-heading">
                {totalPackages} Box(es)
              </strong>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Dead Weight</span>
              <strong className="text-lg font-semibold text-slate-900 font-heading">
                {totalWeight} KG
              </strong>
            </div>
          </div>

          {/* Consignment Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[10px] font-bold text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="p-2.5">S.No</th>
                  <th className="p-2.5">Order Number</th>
                  <th className="p-2.5">AWB / Waybill</th>
                  <th className="p-2.5">Customer & City</th>
                  <th className="p-2.5 text-center">Boxes</th>
                  <th className="p-2.5 text-right">Weight (KG)</th>
                  <th className="p-2.5 text-center">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {shipments.map((s, idx) => {
                  const ord = orders.find((o) => o.id === s.order_id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-2.5 font-mono font-bold text-slate-900">{s.order_number}</td>
                      <td className="p-2.5 font-mono font-bold text-amber-800">{s.awb}</td>
                      <td className="p-2.5">
                        <span className="font-semibold text-slate-800 block">
                          {ord?.customer.full_name || 'Customer'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {ord?.shipping_address?.city || 'Hyderabad'}
                        </span>
                      </td>
                      <td className="p-2.5 text-center font-bold text-slate-700">
                        {s.packages.length}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                        {s.total_weight_kg}
                      </td>
                      <td className="p-2.5 text-center">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
 s.payment_type === 'COD' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
 }`}>
                          {s.payment_type}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Signature Signoff Blocks */}
          <div className="pt-6 grid grid-cols-2 gap-8 border-t border-slate-200 text-xs">
            <div className="space-y-4">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                Warehouse Dispatch Officer
              </span>
              <div className="border-b border-dashed border-slate-400 h-10" />
              <div className="text-[11px] text-slate-500">
                Signature & Date: ____________________
              </div>
            </div>

            <div className="space-y-4">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                Carrier Associate Handover Confirmation ({courierName})
              </span>
              <div className="border-b border-dashed border-slate-400 h-10" />
              <div className="text-[11px] text-slate-500">
                Driver Name & Signature: ____________________
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
