import React from 'react';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { X, Trash2 } from 'lucide-react';
import { QuantityInput } from '../common/QuantityInput';
import { formatVariantPackLabel } from '../../utils/formatters';

interface CartDrawerProps {
  onProceedCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onProceedCheckout }) => {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    totalItems,
    subtotal,
    totalMrp,
    totalSavings,
  } = useCart();
  const { navigate } = useRouter();

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex w-full sm:w-auto">
        <div className="w-full sm:w-96 sm:max-w-md bg-white shadow-sm flex flex-col animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-3">
              
              <div>
                <h2 className="font-semibold text-slate-900 text-base font-heading">Your Cart</h2>
                <p className="text-xs text-slate-500 font-medium">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'} in your bag
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Delivery Incentive Banner */}
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-center gap-2 text-xs text-amber-900">
            
            <span className="font-medium">
              {subtotal >= 499 ? (
                <strong className="text-emerald-700">Congratulations! You have unlocked Free Home Delivery.</strong>
              ) : (
                <span>Add ₹{(499 - subtotal).toLocaleString('en-IN')} more to get <strong>Free Home Delivery</strong>!</span>
              )}
            </span>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-5 divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-4">
                
                <div>
                  <p className="font-bold text-slate-800 text-sm">Your cart is currently empty</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    Explore our authentic aged rice collection and fresh groceries.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate('/groceries');
                  }}
                  className="px-4 py-2 bg-amber-600 text-white font-bold text-xs rounded-xl shadow-xs hover:bg-amber-700 transition-colors"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              items.map(({ variant, quantity }) => {
                const maxStock = variant.inventory ? variant.inventory.on_hand_qty : 999;
                const itemSavings = Math.max(0, (variant.mrp - variant.selling_price) * quantity);

                return (
                  <div key={variant.id} className="py-4 first:pt-0 last:pb-0 flex gap-3.5">
                    {/* Thumbnail */}
                    <img
                      src={
                        variant.image_urls[0] ||
                        'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=120'
                      }
                      alt={variant.variant_name}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />

                    {/* Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-xs text-slate-900 line-clamp-1">
                            {variant.product.name}
                          </h4>
                          <button
                            onClick={() => removeItem(variant.id)}
                            className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Pack: <span className="font-bold text-slate-850 tabular-nums">{formatVariantPackLabel(variant, (variant as any).category || (variant as any).product?.category)}</span>
                            {variant.variant_name && variant.variant_name !== formatVariantPackLabel(variant, (variant as any).category || (variant as any).product?.category) && (
                              <span className="text-slate-400 font-normal ml-1">({variant.variant_name})</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        {/* Stepper with direct typing and bounds */}
                        <QuantityInput
                          value={quantity}
                          onChange={(newQty) => updateQuantity(variant.id, newQty)}
                          min={1}
                          max={maxStock}
                          size="sm"
                          ariaLabel={`${variant.variant_name} quantity`}
                        />

                        {/* Price & Savings */}
                        <div className="text-right">
                          <div className="font-semibold text-sm text-slate-900 tabular-nums">
                            ₹{(variant.selling_price * quantity).toLocaleString('en-IN')}
                          </div>
                          {variant.mrp > variant.selling_price && (
                            <div className="text-[10px] text-slate-400 line-through tabular-nums">
                              ₹{(variant.mrp * quantity).toLocaleString('en-IN')}
                            </div>
                          )}
                          {itemSavings > 0 && (
                            <div className="text-[10px] text-emerald-700 font-bold tabular-nums">
                              Save ₹{itemSavings.toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout Trigger */}
          {items.length > 0 && (
            <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
              {/* Pricing breakdown */}
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Total MRP:</span>
                  <span className="line-through tabular-nums">₹{totalMrp.toLocaleString('en-IN')}</span>
                </div>
                {totalSavings > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Discount Savings:</span>
                    <span className="tabular-nums">-₹{totalSavings.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charges:</span>
                  <span className={subtotal >= 499 ? 'text-emerald-700 font-bold' : 'text-slate-800 font-semibold'}>
                    {subtotal >= 499 ? 'FREE' : '₹49'}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Amount to Pay:</span>
                  <span className="text-amber-800 font-heading tabular-nums">
                    ₹{(subtotal + (subtotal >= 499 ? 0 : 49)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate('/cart');
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-[background-color,transform] duration-150 text-center"
                >
                  View Full Cart
                </button>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    onProceedCheckout();
                  }}
                  className="flex-2 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-[background-color,transform] duration-150 pl-4 pr-3.5"
                >
                  <span>Checkout Now</span>
                  
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
