import React from 'react';
import { Shipment, HydratedOrder } from '../../../types/database';
import { db } from '../../../services/db';
import { transactionEngine } from '../../../services/transactionEngine';
import { Printer, ChevronRight } from 'lucide-react';

interface ShipmentsTabProps {
  shipments: Shipment[];
  orders: HydratedOrder[];
  onSelectOrder: (order: HydratedOrder) => void;
  onPrintLabel: (order: HydratedOrder) => void;
  onSchedulePickup: (shipmentId: string) => void;
  onNotify: (msg: string) => void;
}

export const ShipmentsTab: React.FC<ShipmentsTabProps> = ({
  shipments,
  orders,
  onSelectOrder,
  onPrintLabel,
  onSchedulePickup,
  onNotify,
}) => {
  if (shipments.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-3">
        
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 font-heading">
            No Shipments Created Yet
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Packed orders can be converted into carrier consignments via the Orders tab.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
          <tr>
            <th className="p-3.5">AWB / Consignment</th>
            <th className="p-3.5">Order Ref</th>
            <th className="p-3.5">Carrier Partner</th>
            <th className="p-3.5">Packages & Weight</th>
            <th className="p-3.5">Charge</th>
            <th className="p-3.5">Shipment Status</th>
            <th className="p-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {shipments.map((shipment) => {
            const linkedOrder = orders.find((o) => o.id === shipment.order_id);

            return (
              <tr
                key={shipment.id}
                onClick={() => linkedOrder && onSelectOrder(linkedOrder)}
                className="hover:bg-slate-50/80 cursor-pointer transition-colors"
              >
                <td className="p-3.5">
                  <span className="font-mono font-semibold text-slate-900 block text-xs">
                    {shipment.awb}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono block">
                    {shipment.provider} Gateway
                  </span>
                </td>

                <td className="p-3.5">
                  <span className="font-mono font-bold text-slate-800 block">
                    {shipment.order_number}
                  </span>
                  {linkedOrder && (
                    <span className="text-[11px] text-slate-500 truncate max-w-[150px] block">
                      {linkedOrder.customer.full_name}
                    </span>
                  )}
                </td>

                <td className="p-3.5">
                  <div className="flex items-center gap-1.5">
                    
                    <span className="font-bold text-slate-800">{shipment.courier_name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    {shipment.provider}
                  </span>
                </td>

                <td className="p-3.5 font-medium text-slate-700">
                  <span>
                    {shipment.packages?.length || 1} pkg • {shipment.total_weight_kg} kg
                  </span>
                </td>

                <td className="p-3.5">
                  <span className="font-semibold text-slate-900 tabular-nums">
                    ₹{shipment.shipping_cost.toLocaleString('en-IN')}
                  </span>
                </td>

                <td className="p-3.5">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
 shipment.status === 'DELIVERED'
 ? 'bg-emerald-100 text-emerald-800'
 : shipment.status === 'IN_TRANSIT' || shipment.status === 'OUT_FOR_DELIVERY'
 ? 'bg-sky-100 text-sky-800'
 : shipment.status === 'PICKUP_SCHEDULED'
 ? 'bg-cyan-100 text-cyan-800'
 : shipment.status === 'RTO' || shipment.status === 'NDR'
 ? 'bg-rose-100 text-rose-800'
 : 'bg-amber-100 text-amber-800'
 }`}
                  >
                    {shipment.status.replace(/_/g, ' ')}
                  </span>
                </td>

                <td className="p-3.5 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}>
                  {linkedOrder && (
                    <button
                      type="button"
                      onClick={() => onPrintLabel(linkedOrder)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs"
                      title="Print 4x6 Label"
                    >
                      <Printer className="w-3.5 h-3.5 text-amber-600" />
                    </button>
                  )}

                  {shipment.status === 'AWB_ASSIGNED' && (
                    <button
                      type="button"
                      onClick={() => onSchedulePickup(shipment.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                    >
                      
                      <span>Pickup</span>
                    </button>
                  )}

                  {linkedOrder && (
                    <button
                      type="button"
                      onClick={() => onSelectOrder(linkedOrder)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="View Order Details"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
