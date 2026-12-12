import React, { useState, useEffect } from 'react';
import { HydratedOrder } from '../../../types/database';
import { db } from '../../../services/db';
import { transactionEngine } from '../../../services/transactionEngine';
import { shippingService } from '../../../services/shipping/shippingService';
import { X, Check, Copy } from 'lucide-react';

import { enumLabel } from '../../../utils/formatters';
interface OrderDetailDrawerProps {
  order: HydratedOrder | null;
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onRequestCreateShipment: (order: HydratedOrder) => void;
  onRequestPrintLabel: (order: HydratedOrder) => void;
  onRequestSchedulePickup: (shipmentId: string) => void;
}

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  isOpen,
  onClose,
  onNotify,
  onRequestCreateShipment,
  onRequestPrintLabel,
  onRequestSchedulePickup,
}) => {
  // Serviceability check state
  const [serviceability, setServiceability] = useState<{
    serviceable: boolean;
    message?: string;
  } | null>(null);

  // Failure modal state
  const [isFailedDialogOpen, setIsFailedDialogOpen] = useState(false);
  const [failedReason, setFailedReason] = useState('CUSTOMER_UNAVAILABLE');
  const [failedNotes, setFailedNotes] = useState('');

  // Cancel modal state
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Check serviceability when order opens
  useEffect(() => {
    let isCurrent = true;
    if (order?.shipping_address?.pincode) {
      shippingService
        .checkServiceability(order.shipping_address.pincode)
        .then((res) => {
          if (isCurrent) setServiceability(res);
        })
        .catch(() => {
          if (isCurrent) setServiceability({ serviceable: true });
        });
    } else {
      queueMicrotask(() => {
        if (isCurrent) setServiceability(null);
      });
    }
    return () => {
      isCurrent = false;
    };
  }, [order?.id, order?.shipping_address?.pincode]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !order) return null;

  const currentStatus = order.order_status || order.status;
  const isCod = order.payment_method === 'CASH';

  // Helper to copy text to clipboard
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    onNotify(`${label} copied to clipboard.`);
  };

  // State Transition Handlers
  const handleConfirmOrder = () => {
    try {
      transactionEngine.advanceOrderStatus(order.id, 'CONFIRMED', 'Admin', 'Order confirmed by administrator.');
      onNotify(`Order #${order.order_number} confirmed.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to confirm order.');
    }
  };

  const handleStartProcessing = () => {
    try {
      transactionEngine.advanceOrderStatus(order.id, 'PROCESSING', 'Admin', 'Order moved to fulfillment packing.');
      onNotify(`Order #${order.order_number} is now in processing.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to start processing.');
    }
  };

  const handleMarkReadyToShip = () => {
    try {
      const estimatedWeight = shippingService.calculateEstimatedPackageWeight(order.items);
      transactionEngine.packOrder(order.id, {
        package_count: 1,
        package_weight_kg: estimatedWeight,
        packaging_notes: 'Standard protective warehouse packaging.',
      });
      onNotify(`Order #${order.order_number} marked ready to ship.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to update order status.');
    }
  };

  const handleDispatchOrder = () => {
    try {
      transactionEngine.dispatchOrder(order.id, `Out for delivery with ${order.courier_name || 'carrier'}`);
      onNotify(`Order #${order.order_number} dispatched for delivery.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to dispatch order.');
    }
  };

  const handleDeliverOrder = () => {
    try {
      transactionEngine.deliverOrder(order.id, 'Customer acknowledged delivery receipt.');
      onNotify(`Order #${order.order_number} marked delivered!`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to mark delivered.');
    }
  };

  const handleRetryDelivery = () => {
    try {
      transactionEngine.retryOrderDelivery(order.id, 'Delivery reattempt scheduled following customer alignment.');
      onNotify(`Reattempt scheduled for Order #${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to schedule retry.');
    }
  };

  const handleRecordFailure = () => {
    try {
      transactionEngine.failOrderDelivery(order.id, {
        reason: failedReason,
        notes: failedNotes,
      });
      setIsFailedDialogOpen(false);
      onNotify(`Delivery exception logged for Order #${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to log exception.');
    }
  };

  const handleConfirmCancel = () => {
    if (!cancelReason.trim()) return;
    try {
      transactionEngine.cancelOrder(order.id, cancelReason);
      setIsCancelDialogOpen(false);
      onNotify(`Order #${order.order_number} cancelled and stock safely restored.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to cancel order.');
    }
  };

  return (
    <>
      {/* BACKDROP */}
      <div
        className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-2xs transition-opacity"
        onClick={onClose}
      />

      {/* SLIDE-OVER DRAWER */}
      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white shadow-sm flex flex-col font-sans border-l border-slate-200">
        {/* DRAWER TOP BAR */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-semibold text-slate-900">
                {order.order_number}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
 currentStatus === 'DELIVERED'
 ? 'bg-emerald-100 text-emerald-800'
 : currentStatus === 'OUT_FOR_DELIVERY' || currentStatus === 'ASSIGNED'
 ? 'bg-sky-100 text-sky-800'
 : currentStatus === 'PACKED' || currentStatus === 'READY_FOR_DISPATCH'
 ? 'bg-cyan-100 text-cyan-800'
 : currentStatus === 'PROCESSING' || currentStatus === 'PICKING'
 ? 'bg-indigo-100 text-indigo-800'
 : currentStatus === 'CONFIRMED'
 ? 'bg-amber-100 text-amber-800'
 : currentStatus === 'NEW'
 ? 'bg-blue-100 text-blue-800'
 : currentStatus === 'FAILED_DELIVERY'
 ? 'bg-rose-100 text-rose-800'
 : 'bg-slate-100 text-slate-700'
 }`}
              >
                {currentStatus.replace(/_/g, ' ')}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 block">
              Placed {new Date(order.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right mr-2 hidden sm:block">
              <span className="text-base font-semibold font-heading text-slate-900 tabular-nums block">
                ₹{order.total_amount.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] font-bold uppercase text-slate-400">
                {isCod ? 'Cash on Delivery' : order.payment_status}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* DRAWER CONTENT (4 SECTIONS) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
          {/* ──────────────── SECTION A: CUSTOMER ──────────────── */}
          <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-amber-600/10 text-amber-700 font-bold flex items-center justify-center text-[10px]">
                  A
                </span>
                <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-700">
                  Customer & Destination
                </h3>
              </div>

              {serviceability?.serviceable !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
 serviceability.serviceable
 ? 'bg-emerald-100 text-emerald-800'
 : 'bg-rose-100 text-rose-800'
 }`}
                >
                  <Check className="w-3 h-3" />
                  {serviceability.serviceable ? 'Serviceable' : 'Unserviceable'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Customer</span>
                <span className="font-semibold text-slate-900 text-sm block">
                  {order.customer.full_name}
                </span>
                <a
                  href={`tel:${order.customer.phone}`}
                  className="inline-flex items-center gap-1 text-amber-700 hover:underline font-mono text-xs font-bold mt-0.5"
                >
                  
                  <span>{order.customer.phone}</span>
                </a>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Address & PIN</span>
                <p className="text-slate-700 font-medium leading-relaxed mt-0.5">
                  
                  {order.shipping_address?.address_line || 'Delivery address on file'}
                  <br />
                  {order.shipping_address?.city || 'Hyderabad'} — PIN{' '}
                  <strong className="font-mono text-slate-900">
                    {order.shipping_address?.pincode || '500001'}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          {/* ──────────────── SECTION B: ORDER ITEMS ──────────────── */}
          <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-amber-600/10 text-amber-700 font-bold flex items-center justify-center text-[10px]">
                  B
                </span>
                <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-700">
                  Order Items ({order.items.length})
                </h3>
              </div>
            </div>

            <div className="space-y-2">
              {order.items.map((item) => {
                const variant = item.variant;
                const inv = db.getState().inventory.find((i) => i.variant_id === item.variant_id);
                const onHand = inv?.on_hand_qty ?? 0;
                const inStock = onHand >= item.quantity;

                return (
                  <div
                    key={item.id}
                    className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 truncate block">
                          {variant.product.name}
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/60 shrink-0">
                          {variant.variant_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono">Qty: {item.quantity}</span>
                        <span>•</span>
                        <span>₹{item.unit_price} each</span>
                        <span>•</span>
                        <span
                          className={`font-semibold ${
 inStock ? 'text-emerald-700' : 'text-rose-600'
 }`}
                        >
                          {inStock ? `In Stock (${onHand} avail)` : `Low Stock (${onHand})`}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-semibold text-slate-900 font-heading block tabular-nums">
                        ₹{(item.quantity * item.unit_price).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ──────────────── SECTION C: PAYMENT ──────────────── */}
          <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-amber-600/10 text-amber-700 font-bold flex items-center justify-center text-[10px]">
                C
              </span>
              <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-700">
                Payment Details
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3 rounded-xl border border-slate-200">
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Method</span>
                <span className="font-semibold text-slate-800 block mt-0.5">
                  {order.payment_method === 'CASH'
                    ? 'Cash on Delivery (COD)'
                    : order.payment_method === 'UPI'
                    ? 'UPI'
                    : order.payment_method === 'CREDIT_ACCOUNT'
                    ? 'Credit Account'
                    : 'Card / Netbanking'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Status</span>
                <span
                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold mt-0.5 ${
 order.payment_status === 'COMPLETED'
 ? 'bg-emerald-100 text-emerald-800'
 : order.payment_status === 'PENDING'
 ? 'bg-amber-100 text-amber-800'
 : 'bg-rose-100 text-rose-800'
 }`}
                >
                  {enumLabel(order.payment_status)}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Amount</span>
                <span className="font-semibold text-slate-900 font-heading block mt-0.5 tabular-nums">
                  ₹{order.total_amount.toLocaleString('en-IN')}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">COD Due</span>
                <span
                  className={`font-semibold font-heading block mt-0.5 tabular-nums ${
 isCod && order.payment_status === 'PENDING'
 ? 'text-amber-800 font-bold'
 : 'text-slate-400 font-medium'
 }`}
                >
                  {isCod ? `₹${order.total_amount.toLocaleString('en-IN')}` : '₹0 (Prepaid)'}
                </span>
              </div>
            </div>
          </div>

          {/* ──────────────── SECTION D: DELIVERY & TRACKING ──────────────── */}
          <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-amber-600/10 text-amber-700 font-bold flex items-center justify-center text-[10px]">
                  D
                </span>
                <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-700">
                  Delivery & Logistics
                </h3>
              </div>

              {order.courier_name && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200/70 text-slate-700">
                  {order.courier_name}
                </span>
              )}
            </div>

            {/* AWB info box if exists */}
            {order.awb ? (
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                    Assigned Air Waybill (AWB)
                  </span>
                  <strong className="font-mono text-sm font-semibold text-slate-900 block">
                    {order.awb}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(order.awb!, 'AWB')}
                  className="px-2 py-1 rounded-lg border border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </button>
              </div>
            ) : (
              <div className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 text-[11px] flex items-center justify-between">
                <span>No carrier AWB assigned yet. Ready for shipment creation.</span>
              </div>
            )}

            {/* Tracking Timeline */}
            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Timeline Events ({order.delivery_timeline?.length || 0})
              </span>

              <div className="space-y-2 border-l-2 border-slate-200 ml-2 pl-3">
                {order.delivery_timeline && order.delivery_timeline.length > 0 ? (
                  order.delivery_timeline.map((evt, idx) => (
                    <div key={idx} className="relative space-y-0.5">
                      <div className="w-2 h-2 rounded-full bg-amber-600 absolute -left-[17px] top-1" />
                      <div className="flex items-center justify-between">
                        <strong className="font-bold text-slate-800 text-[11px]">
                          {evt.status.replace(/_/g, ' ')}
                        </strong>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {evt.notes && <p className="text-[11px] text-slate-600">{evt.notes}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400 text-[11px] italic">No timeline events logged.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* DRAWER FOOTER: CONTEXTUAL ACTIONS */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
          {/* Destructive or Secondary actions */}
          <div>
            {currentStatus !== 'DELIVERED' && currentStatus !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => setIsCancelDialogOpen(true)}
                className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel Order
              </button>
            )}
          </div>

          {/* PRIMARY FLOW ACTIONS BASED ON STATE */}
          <div className="flex items-center gap-2">
            {/* 1. NEW ORDER */}
            {currentStatus === 'NEW' && (
              <button
                type="button"
                onClick={handleConfirmOrder}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
              >
                
                <span>Confirm Order</span>
              </button>
            )}

            {/* 2. CONFIRMED ORDER */}
            {currentStatus === 'CONFIRMED' && (
              <button
                type="button"
                onClick={handleStartProcessing}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
              >
                
                <span>Start Processing</span>
              </button>
            )}

            {/* 3. PROCESSING / PICKING */}
            {(currentStatus === 'PROCESSING' || currentStatus === 'PICKING') && (
              <button
                type="button"
                onClick={handleMarkReadyToShip}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
              >
                
                <span>Mark Ready to Ship</span>
              </button>
            )}

            {/* 4. READY TO SHIP (NO SHIPMENT YET) */}
            {(currentStatus === 'PACKED' || currentStatus === 'READY_FOR_DISPATCH') && !order.awb && (
              <button
                type="button"
                onClick={() => onRequestCreateShipment(order)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
              >
                
                <span>Create Shipment</span>
              </button>
            )}

            {/* 5. SHIPMENT CREATED / AWB ASSIGNED */}
            {order.awb && currentStatus !== 'OUT_FOR_DELIVERY' && currentStatus !== 'DELIVERED' && currentStatus !== 'FAILED_DELIVERY' && (
              <>
                <button
                  type="button"
                  onClick={() => onRequestPrintLabel(order)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  
                  <span>Print Label</span>
                </button>

                {order.shipment_id && (
                  <button
                    type="button"
                    onClick={() => onRequestSchedulePickup(order.shipment_id!)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    
                    <span>Schedule Pickup</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDispatchOrder}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center gap-1.5"
                >
                  
                  <span>Mark Out for Delivery</span>
                </button>
              </>
            )}

            {/* 6. OUT FOR DELIVERY / IN TRANSIT */}
            {(currentStatus === 'OUT_FOR_DELIVERY' || currentStatus === 'ASSIGNED') && (
              <>
                <button
                  type="button"
                  onClick={() => setIsFailedDialogOpen(true)}
                  className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                >
                  Log Delivery Issue
                </button>

                <button
                  type="button"
                  onClick={handleDeliverOrder}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  
                  <span>Mark Delivered</span>
                </button>
              </>
            )}

            {/* 7. DELIVERY ISSUE / FAILED DELIVERY */}
            {currentStatus === 'FAILED_DELIVERY' && (
              <>
                <a
                  href={`tel:${order.customer.phone}`}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  
                  <span>Contact Customer</span>
                </a>

                <button
                  type="button"
                  onClick={handleRetryDelivery}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  
                  <span>Retry Delivery</span>
                </button>
              </>
            )}

            {/* 8. DELIVERED */}
            {currentStatus === 'DELIVERED' && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                
                <span>Order Completed</span>
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* FAILED DELIVERY MODAL */}
      {isFailedDialogOpen && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-5 space-y-4">
            <h3 className="font-semibold text-sm text-slate-900 font-heading">
              Log Delivery Exception / Failure
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Reason (Mandatory):</label>
                <select
                  value={failedReason}
                  onChange={(e) => setFailedReason(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-200 font-medium"
                >
                  <option value="CUSTOMER_UNAVAILABLE">Customer Unavailable at Address</option>
                  <option value="WRONG_ADDRESS">Incomplete / Wrong Delivery Address</option>
                  <option value="CUSTOMER_CANCELLED">Customer Refused at Door</option>
                  <option value="PAYMENT_ISSUE">COD Cash Unprepared</option>
                  <option value="SECURITY_RESTRICTION">Gated Community Access Denied</option>
                  <option value="OTHER">Other Logistics Issue</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Field Remarks:</label>
                <textarea
                  rows={2}
                  value={failedNotes}
                  onChange={(e) => setFailedNotes(e.target.value)}
                  placeholder="Door was locked, phone unreachable after 3 attempts"
                  className="w-full p-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsFailedDialogOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRecordFailure}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Record Exception
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL & RESTOCK MODAL */}
      {isCancelDialogOpen && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 p-5 space-y-4">
            <h3 className="font-semibold text-sm text-slate-900 font-heading">
              Cancel Order & Restore Live Inventory
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to cancel order <strong>{order.order_number}</strong>?
              All reserved and sold items will be atomically returned to warehouse stock.
            </p>
            <div className="text-xs space-y-1">
              <label className="font-bold text-slate-700 block">Cancellation Reason (Required):</label>
              <input
                type="text"
                placeholder="Customer requested cancellation before shipment"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCancelDialogOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim()}
                onClick={handleConfirmCancel}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
