// SNS Wholesale Commerce OS — Carrier Shipments & Waybills Table
import React from 'react';
import { Copy, Check } from 'lucide-react';
import { Shipment, HydratedOrder } from '../../../types/database';

interface ShipmentsTableProps {
  shipments: Shipment[];
  orders: HydratedOrder[];
  onSelectOrder: (orderId: string) => void;
  onOpenLabelModal: (order: HydratedOrder, shipment: Shipment) => void;
}

export const ShipmentsTable: React.FC<ShipmentsTableProps> = ({
  shipments,
  orders,
  onSelectOrder,
  onOpenLabelModal,
}) => {
  const [copiedAwb, setCopiedAwb] = React.useState<string | null>(null);

  const handleCopy = (awb: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(awb);
    setCopiedAwb(awb);
    setTimeout(() => setCopiedAwb(null), 2000);
  };

  if (shipments.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center shadow-2xs space-y-3">
        
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 font-heading">
            No active carrier shipments
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Packed orders can be manifested from the Orders tab using "Create Shipment".
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="p-3.5">AWB / Waybill</th>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Carrier Service</th>
              <th className="p-3.5">Destination</th>
              <th className="p-3.5">Packages & Weight</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shipments.map((shipment) => {
              const matchedOrder = orders.find((o) => o.id === shipment.order_id);
              const isDelivered = shipment.status === 'DELIVERED';
              const isInTransit = ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(
                shipment.status
              );

              return (
                <tr
                  key={shipment.id}
                  onClick={() => {
                    if (matchedOrder) onSelectOrder(matchedOrder.id);
                  }}
                  className="hover:bg-slate-50/70 cursor-pointer transition-colors"
                >
                  <td className="p-3.5 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-amber-800 text-xs">
                        {shipment.awb}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopy(shipment.awb, e)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copy AWB"
                      >
                        {copiedAwb === shipment.awb ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {new Date(shipment.created_at).toLocaleDateString()}
                    </span>
                  </td>

                  <td className="p-3.5 space-y-0.5">
                    <span className="font-mono font-bold text-slate-900 block text-xs">
                      {shipment.order_number}
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      {matchedOrder?.customer.full_name || 'Retail Customer'}
                    </span>
                  </td>

                  <td className="p-3.5 space-y-0.5">
                    <span className="font-bold text-slate-800 block text-xs">
                      {shipment.courier_name}
                    </span>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      {shipment.provider}
                    </span>
                  </td>

                  <td className="p-3.5 space-y-0.5">
                    <span className="text-slate-800 block text-xs font-medium">
                      {matchedOrder?.shipping_address?.city || 'Hyderabad'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      PIN: {matchedOrder?.shipping_address?.pincode || '500001'}
                    </span>
                  </td>

                  <td className="p-3.5">
                    <span className="font-medium text-slate-700 block">
                      {shipment.packages.length} box(es)
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono block">
                      {shipment.total_weight_kg} kg
                    </span>
                  </td>

                  <td className="p-3.5">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
 isDelivered
 ? 'bg-emerald-100 text-emerald-800'
 : isInTransit
 ? 'bg-purple-100 text-purple-800'
 : 'bg-amber-100 text-amber-800'
 }`}
                    >
                      {shipment.status.replace(/_/g, ' ')}
                    </span>
                  </td>

                  <td className="p-3.5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                    {matchedOrder && (
                      <button
                        type="button"
                        onClick={() => onOpenLabelModal(matchedOrder, shipment)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        
                        <span>Label</span>
                      </button>
                    )}

                    {matchedOrder && (
                      <button
                        type="button"
                        onClick={() => onSelectOrder(matchedOrder.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                      >
                        Details
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
