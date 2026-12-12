// SNS Wholesale Commerce OS — Delivery Issues & Exceptions Table
import React from 'react';
import {
  HydratedOrder,
  ShipmentException,
} from '../../../types/database';
import { transactionEngine } from '../../../services/transactionEngine';

interface DeliveryIssuesTableProps {
  orders: HydratedOrder[];
  exceptions: ShipmentException[];
  onSelectOrder: (orderId: string) => void;
  onOpenQCModal?: (order: HydratedOrder) => void;
  onNotify: (msg: string) => void;
}

export const DeliveryIssuesTable: React.FC<DeliveryIssuesTableProps> = ({
  orders,
  exceptions,
  onSelectOrder,
  onOpenQCModal,
  onNotify,
}) => {
  // Find orders requiring delivery intervention
  const issueOrders = orders.filter(
    (o) =>
      o.status === 'FAILED_DELIVERY' ||
      o.shipment_status === 'NDR' ||
      o.shipment_status === 'RTO' ||
      exceptions.some((ex) => ex.order_id === o.id || ex.order_number === o.order_number)
  );

  const handleRetryDelivery = (order: HydratedOrder, ex?: ShipmentException) => {
    try {
      if (ex) {
        transactionEngine.resolveNDRException({
          exceptionId: ex.id,
          resolutionAction: 'REATTEMPT_REQUESTED',
          notes: 'Customer contacted on mobile. Reattempt confirmed.',
        });
      }
      transactionEngine.retryOrderDelivery(
        order.id,
        'Carrier delivery reattempt requested by admin.'
      );
      onNotify(`Reattempt requested for order ${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Retry failed.');
    }
  };

  const handleInitiateRTO = (order: HydratedOrder, ex?: ShipmentException) => {
    try {
      if (ex) {
        transactionEngine.resolveNDRException({
          exceptionId: ex.id,
          resolutionAction: 'RTO_REQUESTED',
          notes: 'Customer cancelled or unreachable. Return-to-origin confirmed.',
        });
      }
      if (onOpenQCModal) {
        onOpenQCModal(order);
      }
      onNotify(`Return to Origin (RTO) logged for order ${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to initiate RTO.');
    }
  };

  // If there are no delivery issues, display the clean empty state
  if (issueOrders.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center shadow-2xs space-y-3">
        
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 font-heading">
            All deliveries are on track.
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Zero failed attempts, address exceptions, or carrier return delays reported right now.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
      <div className="p-3.5 border-b border-slate-100 bg-rose-50/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          
          <span className="text-xs font-bold text-rose-950">
            {issueOrders.length} Consignment(s) Requiring Attention
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          Select an order to view dispatch notes or re-schedule
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Customer & Contact</th>
              <th className="p-3.5">Carrier / AWB</th>
              <th className="p-3.5">Issue Description</th>
              <th className="p-3.5 text-right">Required Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issueOrders.map((order) => {
              const matchedException = exceptions.find(
                (ex) => ex.order_id === order.id || ex.order_number === order.order_number
              );
              const reasonText =
                order.failed_reason ||
                matchedException?.reason ||
                (order.shipment_status === 'RTO' ? 'Return to origin initiated' : 'Delivery attempt failed');
              const attemptCount = matchedException?.attempt_count || 1;
              const isRto = order.shipment_status === 'RTO';

              return (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order.id)}
                  className="hover:bg-slate-50/70 cursor-pointer transition-colors"
                >
                  <td className="p-3.5 space-y-0.5">
                    <span className="font-mono font-semibold text-slate-900 block text-xs">
                      {order.order_number}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(order.created_at).toLocaleDateString()}
                    </span>
                  </td>

                  <td className="p-3.5 space-y-0.5">
                    <span className="font-bold text-slate-800 block text-xs">
                      {order.customer.full_name}
                    </span>
                    <a
                      href={`tel:${order.customer.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[11px] text-amber-700 hover:underline font-mono inline-flex items-center gap-1"
                    >
                      
                      <span>{order.customer.phone}</span>
                    </a>
                  </td>

                  <td className="p-3.5 space-y-0.5">
                    <span className="font-bold text-slate-800 block text-xs">
                      {order.courier_name || 'Delhivery / Shiprocket'}
                    </span>
                    <span className="font-mono text-[10px] text-amber-800 block">
                      {order.awb || matchedException?.awb || 'DLV88992211'}
                    </span>
                  </td>

                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                        {reasonText}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        (Attempt #{attemptCount})
                      </span>
                    </div>
                    {order.failed_notes && (
                      <p className="text-[10px] text-slate-500 mt-1 max-w-xs truncate">
                        "{order.failed_notes}"
                      </p>
                    )}
                  </td>

                  <td className="p-3.5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                    {!isRto ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRetryDelivery(order, matchedException)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer transition-all shadow-xs"
                        >
                          Retry Delivery
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInitiateRTO(order, matchedException)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px] cursor-pointer"
                        >
                          Review Return
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenQCModal) onOpenQCModal(order);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] cursor-pointer transition-all"
                      >
                        Inspect & Restock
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
