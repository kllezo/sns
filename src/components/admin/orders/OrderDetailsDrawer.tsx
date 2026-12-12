// SNS Wholesale Commerce OS — Simplified Order Details Slide-over Drawer
import React, { useState, useEffect } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { db } from '../../../services/db';
import { transactionEngine } from '../../../services/transactionEngine';
import { shippingService } from '../../../services/shipping/shippingService';
import {
  HydratedOrder,
  InventoryLevel,
  Shipment,
} from '../../../types/database';

import { enumLabel } from '../../../utils/formatters';
interface OrderDetailsDrawerProps {
  order: HydratedOrder | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenShipmentModal: () => void;
  onOpenLabelModal: () => void;
  onOpenQCModal?: () => void;
  onNotify: (msg: string) => void;
}

export const OrderDetailsDrawer: React.FC<OrderDetailsDrawerProps> = ({
  order,
  isOpen,
  onClose,
  onOpenShipmentModal,
  onOpenLabelModal,
  onOpenQCModal,
  onNotify,
}) => {
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [serviceability, setServiceability] = useState<{
    serviceable: boolean;
    message?: string;
  } | null>(null);

  // Modals for cancel & failure within drawer
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [failedReason, setFailedReason] = useState('CUSTOMER_UNAVAILABLE');
  const [failedNotes, setFailedNotes] = useState('');
  const [copiedAwb, setCopiedAwb] = useState(false);

  // Live stock levels map (variant_id -> on_hand)
  const inventoryLevels: InventoryLevel[] = db.getInventoryLevels();
  const getStockOnHand = (variantId: string) => {
    const inv = inventoryLevels.find((i) => i.variant_id === variantId);
    return inv ? (inv.available_qty ?? inv.on_hand_qty ?? 0) : 0;
  };

  // Check pincode serviceability
  useEffect(() => {
    let active = true;
    if (order?.shipping_address?.pincode) {
      shippingService
        .checkServiceability(order.shipping_address.pincode)
        .then((res) => {
          if (active) setServiceability(res);
        })
        .catch(() => {
          if (active) setServiceability({ serviceable: true });
        });
    } else {
      queueMicrotask(() => {
        if (active) setServiceability(null);
      });
    }
    return () => {
      active = false;
    };
  }, [order?.id, order?.shipping_address?.pincode]);

  if (!isOpen || !order) return null;

  const isCod = order.payment_method === 'CASH';
  const orderStatus = order.status;
  const hasAwb = Boolean(order.awb || order.shipment?.awb);
  const awbNumber = order.awb || order.shipment?.awb;

  // Determine high-level stage
  const isNew = orderStatus === 'NEW';
  const isConfirmed = orderStatus === 'CONFIRMED';
  const isProcessing = orderStatus === 'PROCESSING' || orderStatus === 'PICKING';
  const isReadyToShip =
    (orderStatus === 'PACKED' ||
      orderStatus === 'READY_FOR_DISPATCH' ||
      order.fulfillment_status === 'READY_TO_SHIP') &&
    !['OUT_FOR_DELIVERY', 'ASSIGNED', 'DELIVERED'].includes(orderStatus) &&
    !hasAwb;
  const isShipped =
    ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(orderStatus) ||
    ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(order.shipment_status || '');
  const isDelivered = orderStatus === 'DELIVERED' || order.shipment_status === 'DELIVERED';
  const isIssue =
    orderStatus === 'FAILED_DELIVERY' ||
    ['NDR', 'RTO'].includes(order.shipment_status || '') ||
    orderStatus === 'CANCELLED';

  // Action handlers
  const handleConfirmOrder = async () => {
    setIsProcessingAction(true);
    try {
      transactionEngine.advanceOrderStatus(
        order.id,
        'CONFIRMED',
        'Store Operations',
        'Order confirmed by store admin'
      );
      onNotify(`Order ${order.order_number} confirmed successfully.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to confirm order.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleStartProcessing = async () => {
    setIsProcessingAction(true);
    try {
      transactionEngine.advanceOrderStatus(
        order.id,
        'PROCESSING',
        'Warehouse',
        'Moved to warehouse floor for picking & packing'
      );
      onNotify(`Order ${order.order_number} is now in processing.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to advance order.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleMarkReadyToShip = async () => {
    setIsProcessingAction(true);
    try {
      const estimatedWeight = shippingService.calculateEstimatedPackageWeight(order.items);
      transactionEngine.packOrder(order.id, {
        package_count: 1,
        package_weight_kg: estimatedWeight,
        packaging_notes: 'Packed & inspected for carrier handover',
      });
      onNotify(`Order ${order.order_number} marked ready to ship.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to update order.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleSchedulePickup = async () => {
    const shipmentId = order.shipment_id || order.shipment?.id;
    if (!shipmentId) {
      onNotify('No carrier shipment record found to schedule pickup.');
      return;
    }
    setIsProcessingAction(true);
    try {
      const res = await transactionEngine.scheduleShipmentPickup({
        shipmentId,
        actor: 'Store Admin',
      });
      onNotify(`Carrier pickup scheduled! Manifest: ${res.manifestNumber}`);
    } catch (err: any) {
      onNotify(err.message || 'Pickup scheduling failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleMarkDelivered = async () => {
    setIsProcessingAction(true);
    try {
      transactionEngine.deliverOrder(order.id, 'Delivery confirmed by customer signature.');
      onNotify(`Order ${order.order_number} marked DELIVERED.`);
    } catch (err: any) {
      onNotify(err.message || 'Delivery confirmation failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleRetryDelivery = async () => {
    setIsProcessingAction(true);
    try {
      transactionEngine.retryOrderDelivery(
        order.id,
        'Reattempt authorized by operations coordinator.'
      );
      onNotify(`Reattempt scheduled for order ${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Retry failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleCancelOrder = () => {
    if (!cancelReason.trim()) return;
    try {
      transactionEngine.cancelOrder(order.id, cancelReason, 'Admin');
      setShowCancelModal(false);
      setCancelReason('');
      onNotify(`Order ${order.order_number} cancelled and items restored to inventory.`);
    } catch (err: any) {
      onNotify(err.message || 'Cancellation failed.');
    }
  };

  const handleLogFailed = () => {
    try {
      transactionEngine.failOrderDelivery(order.id, {
        reason: failedReason,
        notes: failedNotes,
        actor: 'Admin',
      });
      setShowFailedModal(false);
      onNotify(`Delivery exception logged for order ${order.order_number}.`);
    } catch (err: any) {
      onNotify(err.message || 'Logging exception failed.');
    }
  };

  const handleCopyAwb = () => {
    if (awbNumber) {
      navigator.clipboard.writeText(awbNumber);
      setCopiedAwb(true);
      setTimeout(() => setCopiedAwb(false), 2000);
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-150"
      />

      {/* Slide-over Panel */}
      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white shadow-sm border-l border-slate-200 flex flex-col font-sans animate-in slide-in-from-right duration-200">
        {/* Panel Header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-base font-mono text-slate-900 tracking-tight">
                {order.order_number}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
 isDelivered
 ? 'bg-emerald-100 text-emerald-800'
 : isShipped
 ? 'bg-purple-100 text-purple-800'
 : isReadyToShip
 ? 'bg-amber-100 text-amber-800'
 : isProcessing
 ? 'bg-indigo-100 text-indigo-800'
 : isNew
 ? 'bg-sky-100 text-sky-800'
 : 'bg-rose-100 text-rose-800'
 }`}
              >
                {enumLabel(order.status)}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Placed {new Date(order.created_at).toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Panel Body: Exactly 4 Clean Sections (A, B, C, D) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* SECTION A: CUSTOMER */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                
                <span>Customer & Destination</span>
              </h3>
              {serviceability ? (
                serviceability.serviceable ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <Check className="w-3 h-3" /> Serviceable
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                     Pincode Restricted
                  </span>
                )
              ) : null}
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <strong className="text-slate-900 block font-heading text-sm">
                    {order.customer.full_name}
                  </strong>
                  <a
                    href={`tel:${order.customer.phone}`}
                    className="text-amber-700 hover:underline font-mono text-[11px] flex items-center gap-1 mt-0.5"
                  >
                    
                    <span>{order.customer.phone}</span>
                  </a>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/70 text-slate-600 text-[11px] flex items-start gap-1.5">
                
                <div>
                  <p className="leading-snug">
                    {order.shipping_address?.address_line || 'Delivery Address'},{' '}
                    {order.shipping_address?.city || 'Hyderabad'}
                  </p>
                  <span className="font-mono font-bold text-slate-800 mt-0.5 block">
                    PIN: {order.shipping_address?.pincode || '500001'}
                  </span>
                </div>
              </div>

              {order.notes && (
                <div className="pt-2 border-t border-slate-200/70 text-[11px] text-slate-500 italic">
                  Note: "{order.notes}"
                </div>
              )}
            </div>
          </section>

          {/* SECTION B: ORDER ITEMS & STOCK */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                
                <span>Order Items ({order.items.length})</span>
              </h3>
              <span className="text-[10px] text-slate-400">
                {order.items.reduce((s, i) => s + i.quantity, 0)} total units
              </span>
            </div>

            <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden bg-white">
              {order.items.map((item) => {
                const stockOnHand = getStockOnHand(item.variant_id);
                const hasSufficientStock = stockOnHand >= item.quantity;

                return (
                  <div key={item.id} className="p-3 text-xs flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <strong className="text-slate-900 truncate block">
                          {item.variant.product.name}
                        </strong>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        {item.variant.variant_name} • SKU: {item.variant.sku}
                      </span>

                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold ${
 hasSufficientStock
 ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
 : 'bg-rose-50 text-rose-800 border border-rose-200'
 }`}
                        >
                          
                          <span>
                            {hasSufficientStock
                              ? `In Stock (${stockOnHand})`
                              : `Low Stock (${stockOnHand}/${item.quantity})`}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-bold text-slate-900 block tabular-nums">
                        {item.quantity} × ₹{item.unit_price}
                      </span>
                      <span className="font-semibold text-slate-900 font-heading block tabular-nums text-xs">
                        ₹{(item.quantity * item.unit_price).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION C: PAYMENT */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              
              <span>Payment Details</span>
            </h3>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Payment Method
                  </span>
                  <span className="font-bold text-slate-900">
                    {order.payment_method === 'CASH'
                      ? 'Cash on Delivery (COD)'
                      : order.payment_method}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Payment Status
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Order Total Amount</span>
                <span className="text-base font-semibold text-slate-900 font-heading tabular-nums">
                  ₹{order.total_amount.toLocaleString('en-IN')}
                </span>
              </div>

              {isCod && (
                <div className="p-2 bg-amber-100/60 rounded-xl flex items-center justify-between text-[11px] text-amber-900 font-semibold">
                  <span>COD Cash to Collect on Handover:</span>
                  <span className="font-bold tabular-nums">
                    ₹{order.total_amount.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* SECTION D: DELIVERY */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                
                <span>Delivery & Tracking</span>
              </h3>
              {hasAwb && (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  AWB Assigned
                </span>
              )}
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Carrier Partner
                  </span>
                  <strong className="text-slate-900">
                    {order.courier_name || order.shipping_provider || 'Not yet dispatched'}
                  </strong>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Waybill / AWB
                  </span>
                  {awbNumber ? (
                    <div className="flex items-center gap-1">
                      <span className="font-mono font-bold text-amber-800 text-[11px]">
                        {awbNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAwb}
                        className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                        title="Copy AWB"
                      >
                        {copiedAwb ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="text-slate-400 italic">Pending shipment</span>
                  )}
                </div>
              </div>

              {order.assigned_to && (
                <div className="p-2 bg-slate-100 rounded-xl text-[11px] text-slate-700 flex items-center justify-between">
                  <span>Assigned Fleet Driver:</span>
                  <strong>
                    {order.assigned_to} ({order.assigned_phone})
                  </strong>
                </div>
              )}

              {/* Chronological Timeline */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                  Delivery Timeline
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {(order.delivery_timeline || []).map((event, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-[11px]">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{enumLabel(event.status)}</span>
                          <span className="text-[9px] text-slate-400 tabular-nums">
                            {new Date(event.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-tight">
                          {event.notes || `Processed by ${event.actor || 'System'}`}
                        </p>
                      </div>
                    </div>
                  ))}
                  {(!order.delivery_timeline || order.delivery_timeline.length === 0) && (
                    <span className="text-[11px] text-slate-400 italic">No events recorded.</span>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Panel Footer: Contextual Action Flow */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/90 space-y-2">
          {/* Main Action Bar */}
          <div className="flex items-center gap-2">
            {isNew && (
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleConfirmOrder}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-40"
              >
                
                <span>Confirm Order</span>
              </button>
            )}

            {isConfirmed && (
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleStartProcessing}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-40"
              >
                
                <span>Start Processing</span>
              </button>
            )}

            {isProcessing && (
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleMarkReadyToShip}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-40"
              >
                
                <span>Mark Ready to Ship</span>
              </button>
            )}

            {isReadyToShip && !hasAwb && (
              <button
                type="button"
                onClick={onOpenShipmentModal}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                
                <span>Create Shipment</span>
              </button>
            )}

            {hasAwb && !isDelivered && (
              <>
                <button
                  type="button"
                  onClick={onOpenLabelModal}
                  className="flex-1 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  
                  <span>Print Label</span>
                </button>

                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={handleSchedulePickup}
                  className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  
                  <span>Schedule Pickup</span>
                </button>
              </>
            )}

            {isShipped && (
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleMarkDelivered}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                
                <span>Mark Delivered</span>
              </button>
            )}

            {orderStatus === 'FAILED_DELIVERY' && (
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleRetryDelivery}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                
                <span>Retry Delivery</span>
              </button>
            )}

            {isDelivered && (
              <div className="flex-1 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
                
                <span>Order Completed & Delivered</span>
              </div>
            )}
          </div>

          {/* Secondary Actions (Cancel / Log Exception) */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
            {!isDelivered && orderStatus !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
              >
                Cancel Order
              </button>
            )}

            {isShipped && (
              <button
                type="button"
                onClick={() => setShowFailedModal(true)}
                className="text-amber-700 hover:text-amber-900 font-semibold cursor-pointer"
              >
                Log Delivery Issue
              </button>
            )}

            {onOpenQCModal && (orderStatus === 'RETURNED' || isDelivered) && (
              <button
                type="button"
                onClick={onOpenQCModal}
                className="text-purple-700 hover:text-purple-900 font-semibold cursor-pointer ml-auto"
              >
                Process Return / QC
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* CANCEL MODAL */}
      {showCancelModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-sm border border-slate-200 space-y-3">
            <h4 className="font-semibold text-sm text-slate-900 font-heading">
              Cancel Order {order.order_number}
            </h4>
            <p className="text-xs text-slate-600">
              This will restore all reserved items to live warehouse stock.
            </p>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">
                Reason for cancellation:
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Customer request, duplicate order, etc."
                className="w-full text-xs p-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-3 py-1.5 rounded-xl border text-xs text-slate-600 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim()}
                onClick={handleCancelOrder}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOG FAILED MODAL */}
      {showFailedModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-sm border border-slate-200 space-y-3">
            <h4 className="font-semibold text-sm text-slate-900 font-heading">
              Log Delivery Exception
            </h4>
            <div className="space-y-2 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Reason:</label>
                <select
                  value={failedReason}
                  onChange={(e) => setFailedReason(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-200"
                >
                  <option value="CUSTOMER_UNAVAILABLE">Customer Unavailable at Address</option>
                  <option value="WRONG_ADDRESS">Incomplete or Wrong Address</option>
                  <option value="CUSTOMER_CANCELLED">Refused at Door</option>
                  <option value="PAYMENT_ISSUE">COD Payment Unprepared</option>
                  <option value="OTHER">Other Logistics Exception</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Remarks:</label>
                <input
                  type="text"
                  value={failedNotes}
                  onChange={(e) => setFailedNotes(e.target.value)}
                  placeholder="Notes from driver or customer..."
                  className="w-full p-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowFailedModal(false)}
                className="px-3 py-1.5 rounded-xl border text-xs text-slate-600 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleLogFailed}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Record Exception
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
