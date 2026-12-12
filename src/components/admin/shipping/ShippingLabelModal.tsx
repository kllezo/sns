// SNS Wholesale Commerce OS — Carrier Shipping Label Modal (4x6" Standard Format)
import React from 'react';
import { X } from 'lucide-react';
import { HydratedOrder, Shipment } from '../../../types/database';

interface ShippingLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: HydratedOrder;
  shipment?: Shipment;
}

export const ShippingLabelModal: React.FC<ShippingLabelModalProps> = ({
  isOpen,
  onClose,
  order,
  shipment,
}) => {
  if (!isOpen) return null;

  const awb = shipment?.awb || order.awb || 'DLV987654321';
  const courier = shipment?.courier_name || order.courier_name || 'Delhivery Express Surface';
  const weight = shipment?.total_weight_kg || order.package_weight_kg || 25.0;
  const isCod = (shipment?.payment_type || order.payment_type) === 'COD' || order.payment_method === 'CASH';
  const codAmount = isCod ? (shipment?.cod_amount || order.total_amount) : 0;
  const address = order.shipping_address;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-sm border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            
            <div>
              <h3 className="font-semibold text-sm text-slate-900 font-heading">
                Standard Shipping Label (4" × 6")
              </h3>
              <p className="text-[10px] text-slate-500 font-mono">
                AWB: {awb} • Carrier: {courier}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
            >
              
              <span>Print Label</span>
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

        {/* 4x6 Label Canvas */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-100/60 flex justify-center">
          <div className="w-[380px] bg-white border-2 border-slate-900 rounded-sm p-4 font-sans text-slate-950 text-xs shadow-sm space-y-3 print:border-none print:shadow-none print:p-0">
            {/* Carrier Banner & Routing */}
            <div className="border-b-2 border-slate-900 pb-2.5 flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide block">
                  Logistics Carrier
                </span>
                <span className="text-base font-semibold tracking-tight font-heading block">
                  {courier.toUpperCase()}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-mono font-semibold border-2 border-slate-900 px-2 py-0.5 rounded-xs inline-block bg-slate-100">
                  HUB: HYD / {address?.pincode ? address.pincode.slice(0, 3) : '500'}
                </span>
              </div>
            </div>

            {/* AWB Barcode Simulation */}
            <div className="text-center py-2 border-b-2 border-slate-900 space-y-1">
              <div className="h-12 w-full flex items-center justify-center gap-1 bg-slate-50 border border-slate-200 py-1">
                {/* Visual barcode lines simulation */}
                <div className="flex items-center justify-center gap-[2.5px] h-full overflow-hidden px-4">
                  {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 4, 1, 2, 3, 1, 4, 2, 3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 2, 4, 1].map((w, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-900 h-full"
                      style={{ width: `${w}px` }}
                    />
                  ))}
                </div>
              </div>
              <span className="font-mono text-sm font-semibold tracking-wide block">
                {awb}
              </span>
            </div>

            {/* COD vs PREPAID Banner */}
            <div className={`p-2 border-2 border-slate-900 rounded-xs flex items-center justify-between ${
 isCod ? 'bg-amber-100' : 'bg-slate-100'
 }`}>
              <div>
                <span className="text-[9px] font-bold uppercase tracking-wider block">
                  Payment Mode
                </span>
                <span className="text-sm font-semibold tracking-wide font-heading">
                  {isCod ? 'CASH ON DELIVERY (COD)' : 'PREPAID'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[9px] font-bold uppercase tracking-wider block">
                  Amount to Collect
                </span>
                <span className="text-base font-semibold font-heading tabular-nums">
                  ₹{codAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Consignee (Ship To) */}
            <div className="border-b-2 border-slate-900 pb-2.5 space-y-1">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 block">
                Ship To / Consignee:
              </span>
              <p className="font-semibold text-sm text-slate-900">
                {order.customer.full_name}
              </p>
              {order.customer.business_name && (
                <p className="font-bold text-xs text-slate-800">
                  {order.customer.business_name}
                </p>
              )}
              <p className="text-xs leading-relaxed text-slate-800 font-medium">
                {address?.address_line || 'Door No. 4-21, Main Road, Commercial Market'},{' '}
                {address?.city || 'Hyderabad'}, {address?.state || 'Telangana'}
              </p>
              <div className="flex items-center justify-between pt-1 font-bold text-xs">
                <span>PIN: <strong className="font-mono text-sm">{address?.pincode || '500001'}</strong></span>
                <span>Phone: <strong className="font-mono">{order.customer.phone}</strong></span>
              </div>
            </div>

            {/* Package Details & Routing */}
            <div className="grid grid-cols-2 gap-2 border-b-2 border-slate-900 pb-2 text-[11px]">
              <div>
                <span className="text-[9px] font-bold text-slate-500 block">WEIGHT</span>
                <span className="font-mono font-semibold text-sm">{weight} KG</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-500 block">DIMENSIONS</span>
                <span className="font-mono font-bold">45 × 30 × 25 CM</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-500 block">ORDER ID</span>
                <span className="font-mono font-bold">{order.order_number}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-500 block">PACKAGES</span>
                <span className="font-mono font-bold">{shipment?.packages.length || order.package_count || 1} Box(es)</span>
              </div>
            </div>

            {/* Consignor (Shipper / Return Address) */}
            <div className="space-y-0.5 text-[10px] text-slate-600">
              <span className="font-semibold uppercase tracking-wider text-slate-900 block text-[9px]">
                Shipped By / Return Address:
              </span>
              <p className="font-bold text-slate-900">
                SNS WHOLESALE COMMERCE & RICE MILLS
              </p>
              <p>Plot 42, Nizamabad Rice Industrial Complex, Nizamabad, Telangana — 503001</p>
              <p>TIN / GSTIN: 36AAACS1234F1Z5 • Support: +91 98490 12345</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
