import React from 'react';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { Trash2, Plus, Minus, ArrowLeft } from 'lucide-react';
import { formatVariantPackLabel } from '../../utils/formatters';

export const CartPage: React.FC = () => {
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    totalItems,
    subtotal,
    totalMrp,
    totalSavings,
  } = useCart();
  const { navigate } = useRouter();

  const deliveryFee = subtotal >= 499 ? 0 : 49;
  const finalTotal = subtotal + deliveryFee;

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-5">
        
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 font-heading">Your Cart is Empty</h1>
          <p className="text-slate-500 text-xs mt-1 max-w-sm mx-auto">
            Looks like you haven't added any products to your grocery bag yet.
          </p>
        </div>
        <button
          onClick={() => navigate('/groceries')}
          className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
        >
          Explore Fresh Groceries
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight font-heading">
            Shopping Cart ({totalItems} Items)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review your selected groceries and proceed to secure doorstep checkout.
          </p>
        </div>

        <button
          onClick={clearCart}
          className="text-xs font-semibold text-rose-600 hover:text-rose-700 self-start sm:self-auto flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Main Grid: Items (8 cols) + Summary (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Items List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100 overflow-hidden">
            {items.map(({ variant, quantity }) => {
              const maxStock = variant.inventory ? variant.inventory.on_hand_qty : 999;
              const itemDiscount = Math.max(0, (variant.mrp - variant.selling_price) * quantity);

              return (
                <div key={variant.id} className="p-5 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6 items-start sm:items-center justify-between">
                  {/* Thumbnail & Title */}
                  <div className="flex gap-4 items-center">
                    <img
                      src={
                        variant.image_urls[0] ||
                        'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=160'
                      }
                      alt={variant.variant_name}
                      className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                        {variant.category?.name || 'Staples'}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900 line-clamp-1 hover:text-amber-800 cursor-pointer"
                        onClick={() => navigate(`/products/${variant.product.slug}`)}
                      >
                        {variant.product.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pack Size: <span className="font-semibold text-slate-800 tabular-nums">{formatVariantPackLabel(variant, variant.category || (variant.product as any)?.category)}</span>
                        {variant.variant_name && variant.variant_name !== formatVariantPackLabel(variant, variant.category || (variant.product as any)?.category) && (
                          <span className="text-slate-400 text-[11px] ml-1">({variant.variant_name})</span>
                        )}
                      </p>

                      <button
                        onClick={() => removeItem(variant.id)}
                        className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 mt-2 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    </div>
                  </div>

                  {/* Quantity & Price */}
                  <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    {/* Stepper */}
                    <div className="flex items-center border border-slate-300 rounded-xl bg-white overflow-hidden shadow-xs">
                      <button
                        onClick={() => updateQuantity(variant.id, quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-700 transition-colors"
                        aria-label="Decrease"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center font-bold text-xs text-slate-900">
                        {quantity}
                      </span>
                      <button
                        onClick={() => {
                          if (quantity < maxStock) {
                            updateQuantity(variant.id, quantity + 1);
                          }
                        }}
                        disabled={quantity >= maxStock}
                        className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-700 transition-colors disabled:opacity-40"
                        aria-label="Increase"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Price */}
                    <div className="text-right min-w-[90px]">
                      <div className="text-base font-semibold text-slate-900 font-heading">
                        ₹{(variant.selling_price * quantity).toLocaleString('en-IN')}
                      </div>
                      {variant.mrp > variant.selling_price && (
                        <div className="text-xs text-slate-400 line-through">
                          ₹{(variant.mrp * quantity).toLocaleString('en-IN')}
                        </div>
                      )}
                      {itemDiscount > 0 && (
                        <div className="text-[11px] font-bold text-emerald-700">
                          Save ₹{itemDiscount.toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={() => navigate('/groceries')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1.5 pt-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continue Shopping for More Groceries</span>
          </button>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-4 space-y-4 sticky top-24">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-5">
            <h2 className="font-semibold text-base text-slate-900 font-heading border-b border-slate-100 pb-3">
              Order Summary
            </h2>

            {/* Price Calculations */}
            <div className="space-y-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Total MRP:</span>
                <span className="line-through">₹{totalMrp.toLocaleString('en-IN')}</span>
              </div>

              {totalSavings > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Product Discounts:</span>
                  <span>-₹{totalSavings.toLocaleString('en-IN')}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Items Subtotal:</span>
                <span className="font-semibold text-slate-900">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between">
                <span>Estimated Delivery:</span>
                <span className={deliveryFee === 0 ? 'text-emerald-700 font-bold' : 'text-slate-800 font-semibold'}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>

              {subtotal < 499 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  Add <strong>₹{(499 - subtotal).toLocaleString('en-IN')}</strong> more to your order to enjoy <strong>Free Delivery</strong>!
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                <div>
                  <span className="text-base font-semibold text-slate-900 font-heading block">
                    Total Amount:
                  </span>
                  <span className="text-[10px] text-slate-400">Inclusive of all taxes</span>
                </div>
                <span className="text-2xl font-semibold text-amber-800 font-heading">
                  ₹{finalTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Checkout Action */}
            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-4 bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              
            </button>

            {/* Assurance */}
            <div className="pt-2 text-center text-[11px] text-slate-400 space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-slate-600 font-medium">
                
                <span>Secure checkout · GST invoice with every order</span>
              </div>
              <p>Safe digital checkout or Cash on Delivery</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
