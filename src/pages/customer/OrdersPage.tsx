import React, { useState } from 'react';
import { db } from '../../services/db';
import { HydratedOrder } from '../../types/database';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { CheckCircle2, ChevronLeft } from 'lucide-react';
import { formatVariantPackLabel } from '../../utils/formatters';

const ORDER_STEPS = [
  { key: 'CONFIRMED', label: 'Order Placed' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'PACKED', label: 'Packed' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

export const OrdersPage: React.FC = () => {
  const orders = db.getHydratedOrders();
  const { addItem, setIsCartOpen } = useCart();
  const { navigate } = useRouter();
  const [selectedOrder, setSelectedOrder] = useState<HydratedOrder | null>(orders[0] || null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  const handleReorder = (order: HydratedOrder) => {
    order.items.forEach((item) => {
      addItem(item.variant, item.quantity);
    });
    setIsCartOpen(true);
  };

  const getStepIndex = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return 0;
      case 'PROCESSING': return 1;
      case 'PACKED': return 2;
      case 'READY_FOR_DISPATCH': return 2;
      case 'OUT_FOR_DELIVERY': return 3;
      case 'DELIVERED': return 4;
      default: return 0;
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto">
      {/* Back to Profile Navigation */}
      <div>
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              navigate('/account');
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-amber-800 hover:bg-white border border-transparent hover:border-slate-200 transition-all cursor-pointer touch-target shadow-2xs"
        >
          <ChevronLeft className="w-4 h-4 text-amber-700" />
          <span>← Back to Profile</span>
        </button>
      </div>

      {/* Title Bar */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight font-heading">
            My Orders &amp; Delivery Tracking
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track your grocery delivery status and easily reorder your favorite items
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-amber-50 text-amber-900 text-xs font-bold border border-amber-200 self-start sm:self-auto">
          {orders.length} Orders Placed
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400 space-y-4 shadow-xs">
          
          <div>
            <h3 className="font-bold text-slate-800 text-base">No Orders Yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Once you place an order, you can track real-time delivery and reorder anytime right here.
            </p>
          </div>
          <button
            onClick={() => navigate('/groceries')}
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
          >
            Start Shopping
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Orders List Column */}
          <div className={`space-y-3 ${mobileView === 'detail' ? 'hidden lg:block' : 'block'}`}>
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 px-1">
              Order History
            </h3>
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => {
                    setSelectedOrder(ord);
                    setMobileView('detail');
                  }}
                  className={`p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all ${
 selectedOrder?.id === ord.id
 ? 'border-amber-600 bg-amber-50/50 shadow-sm ring-1 ring-amber-500/20'
 : 'border-slate-200 bg-white hover:border-slate-300'
 }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-bold text-sm text-slate-900 block font-heading">
                        Order #{ord.order_number}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5 block">
                        {new Date(ord.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-slate-900 text-amber-400">
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                    <span className="text-slate-500">
                      {ord.items.length} {ord.items.length === 1 ? 'item' : 'items'}
                    </span>
                    <span className="font-semibold text-slate-900 font-heading tabular-nums">
                      ₹{ord.total_amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed Selected Order Column */}
          {selectedOrder && (
            <div className={`lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 sm:p-8 shadow-xs space-y-6 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
              {/* Back to list on mobile */}
              <div className="lg:hidden flex items-center justify-between pb-2 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer py-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>← Back to All Orders</span>
                </button>
              </div>

              {/* Order Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-bold text-slate-900 font-heading">
                      Order #{selectedOrder.order_number}
                    </h2>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                      {selectedOrder.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Placed on {new Date(selectedOrder.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <button
                  onClick={() => handleReorder(selectedOrder)}
                  className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-xs transition-all"
                >
                  
                  <span>Reorder All Items</span>
                </button>
              </div>

              {/* Visual Delivery Stepper */}
              <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                <span className="font-bold text-xs uppercase tracking-wider text-slate-700 block">
                  Delivery Progress:
                </span>

                <div className="grid grid-cols-5 gap-2 relative">
                  {ORDER_STEPS.map((step, idx) => {
                    const currentIdx = getStepIndex(selectedOrder.status);
                    const isPassed = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;

                    return (
                      <div key={step.key} className="flex flex-col items-center text-center space-y-2">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
 isCurrent
 ? 'bg-amber-600 text-white ring-4 ring-amber-200 shadow-sm'
 : isPassed
 ? 'bg-emerald-600 text-white'
 : 'bg-slate-200 text-slate-400'
 }`}
                        >
                          {isPassed ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </div>
                        <span
                          className={`text-[10px] sm:text-xs leading-tight font-semibold ${
 isCurrent
 ? 'text-amber-950 font-bold'
 : isPassed
 ? 'text-emerald-950'
 : 'text-slate-400'
 }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                  Ordered Groceries:
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden text-xs">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="p-4 flex justify-between items-center bg-white gap-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            item.variant.image_urls[0] ||
                            'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=100'
                          }
                          alt={item.variant.variant_name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <span className="font-bold text-slate-900 block">
                            {item.variant.product.name}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            <span className="font-semibold text-slate-700">{formatVariantPackLabel(item.variant, (item.variant.product as any)?.category)}</span>
                            {item.variant.variant_name && item.variant.variant_name !== formatVariantPackLabel(item.variant, (item.variant.product as any)?.category) && (
                              <span className="text-slate-400 ml-1">({item.variant.variant_name})</span>
                            )}
                            <span className="text-slate-400 mx-1.5">•</span>
                            <span>Qty: {item.quantity}</span>
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-semibold text-slate-900 block">
                          ₹{item.subtotal.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ₹{item.unit_price} / unit
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="flex justify-between items-center pt-4 border-t border-slate-200 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Payment Mode:</span>
                  <span className="font-bold text-slate-800 uppercase">
                    {selectedOrder.payment_method.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-500 block">Total Amount Paid:</span>
                  <span className="text-2xl font-semibold text-amber-800 font-heading">
                    ₹{selectedOrder.total_amount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
