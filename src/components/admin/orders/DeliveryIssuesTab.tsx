import React from 'react';
import { HydratedOrder, ShipmentException } from '../../../types/database';
import { transactionEngine } from '../../../services/transactionEngine';
import { db } from '../../../services/db';

interface DeliveryIssuesTabProps {
  orders: HydratedOrder[];
  exceptions: ShipmentException[];
  onSelectOrder: (order: HydratedOrder) => void;
  onNotify: (msg: string) => void;
}

export const DeliveryIssuesTab: React.FC<DeliveryIssuesTabProps> = ({
  orders,
  exceptions,
  onSelectOrder,
  onNotify,
}) => {
  // Find orders that have delivery issues
  const issueOrders = orders.filter((o) => {
    const status = o.order_status || o.status;
    const shipStatus = o.shipment_status;
    return (
      status === 'FAILED_DELIVERY' ||
      shipStatus === 'NDR' ||
      shipStatus === 'RTO' ||
      exceptions.some((ex) => ex.order_number === o.order_number)
    );
  });

  // Action handlers
  const handleRetryDelivery = (order: HydratedOrder, exceptionId?: string) => {
    try {
      if (exceptionId) {
        transactionEngine.resolveNDRException({
          exceptionId,
          resolutionAction: 'REATTEMPT_REQUESTED',
          notes: 'Reattempt confirmed with consignee for next dispatch cycle.',
        });
      } else {
        transactionEngine.retryOrderDelivery(order.id, 'Delivery reattempt scheduled.');
      }
      onNotify(`Reattempt scheduled for Order #${order.order_number}`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to retry delivery.');
    }
  };

  const handleInitiateRTO = (order: HydratedOrder, exceptionId?: string) => {
    try {
      if (exceptionId) {
        transactionEngine.resolveNDRException({
          exceptionId,
          resolutionAction: 'RTO_REQUESTED',
          notes: 'Customer refused delivery. Return to Origin (RTO) initiated back to warehouse.',
        });
      } else {
        transactionEngine.advanceOrderStatus(order.id, 'RETURNED', 'Logistics Admin', 'RTO initiated.');
      }
      onNotify(`RTO initiated for Order #${order.order_number}`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to initiate RTO.');
    }
  };

  // If there are zero issues, render the required simple empty state:
  // "All deliveries are on track."
  if (issueOrders.length === 0 && exceptions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-3">
        
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 font-heading">
            All deliveries are on track.
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Zero active delivery failures, non-delivery exceptions (NDR), or returned consignments.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Alert banner */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          
          <div>
            <span className="font-semibold text-slate-900 font-heading block">
              {issueOrders.length} Order(s) Requiring Logistics Intervention
            </span>
            <span className="text-slate-600">
              Orders with failed attempts, customer unavailability, or return-to-origin status.
            </span>
          </div>
        </div>
      </div>

      {/* Issues Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Carrier / AWB</th>
              <th className="p-3.5">Issue Reason</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Recommended Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issueOrders.map((order) => {
              const ex = exceptions.find((e) => e.order_number === order.order_number);
              const issueReason =
                order.failed_reason?.replace(/_/g, ' ') ||
                ex?.reason ||
                (order.shipment_status === 'RTO' ? 'Return to Origin (RTO)' : 'Delivery Attempt Failed');

              const isRto = order.shipment_status === 'RTO';

              return (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="p-3.5">
                    <span className="font-mono font-bold text-slate-900 block">
                      {order.order_number}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </td>

                  <td className="p-3.5">
                    <span className="font-bold text-slate-900 block">
                      {order.customer.full_name}
                    </span>
                    <a
                      href={`tel:${order.customer.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[11px] font-mono text-amber-700 hover:underline flex items-center gap-1"
                    >
                      
                      <span>{order.customer.phone}</span>
                    </a>
                  </td>

                  <td className="p-3.5">
                    {order.awb ? (
                      <div>
                        <span className="font-mono font-bold text-slate-800 block text-xs">
                          {order.awb}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {order.courier_name || 'Delhivery / Shiprocket'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">Internal fleet</span>
                    )}
                  </td>

                  <td className="p-3.5">
                    <span className="font-semibold text-rose-800 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded text-[11px] inline-block">
                      {issueReason}
                    </span>
                    {order.failed_notes && (
                      <span className="text-[10px] text-slate-500 block mt-0.5 max-w-xs truncate">
                        {order.failed_notes}
                      </span>
                    )}
                  </td>

                  <td className="p-3.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                      {isRto ? 'RTO Initiated' : 'Action Required'}
                    </span>
                  </td>

                  <td className="p-3.5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                    {isRto ? (
                      <button
                        type="button"
                        onClick={() => onSelectOrder(order)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                      >
                        Review Return
                      </button>
                    ) : (
                      <>
                        <a
                          href={`tel:${order.customer.phone}`}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          
                          <span>Contact</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleRetryDelivery(order, ex?.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                        >
                          
                          <span>Retry Delivery</span>
                        </button>
                      </>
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
