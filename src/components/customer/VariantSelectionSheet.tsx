import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HydratedProduct, HydratedProductVariant } from '../../types/database';
import { useCart } from '../../context/CartContext';
import { formatVariantPackLabel } from '../../utils/formatters';
import { X, Plus, Minus, Check } from 'lucide-react';

interface VariantSelectionSheetProps {
  product: HydratedProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

export const VariantSelectionSheet: React.FC<VariantSelectionSheetProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const { addItems, items } = useCart();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [isSuccess, setIsSuccess] = useState(false);

  // Reset or initialize when product changes or opens
  useEffect(() => {
    if (isOpen) {
      setQuantities({});
      setIsSuccess(false);
    }
  }, [isOpen, product?.id]);

  // Lock body scroll & listen for Escape
  useEffect(() => {
    if (isOpen) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = orig;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen || !product) return null;

  // Independent variant increment/decrement handlers
  const handleVariantAdd = (variantId: string) => {
    setQuantities((prev) => ({
      ...prev,
      [variantId]: 1,
    }));
  };

  const handleVariantIncrement = (variantId: string, maxStock: number) => {
    setQuantities((prev) => {
      const current = prev[variantId] || 0;
      if (current < maxStock) {
        return { ...prev, [variantId]: current + 1 };
      }
      return prev;
    });
  };

  const handleVariantDecrement = (variantId: string) => {
    setQuantities((prev) => {
      const current = prev[variantId] || 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[variantId];
        return next;
      }
      return { ...prev, [variantId]: current - 1 };
    });
  };

  // Calculations for total selected items and total price
  const totalSelectedUnits = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  const totalCalculatedPrice = product.variants.reduce((sum, v) => {
    const q = quantities[v.id] || 0;
    return sum + v.selling_price * q;
  }, 0);

  const handleCommitToCart = () => {
    if (totalSelectedUnits === 0) return;

    const itemsToAdd: { variant: HydratedProductVariant; quantity: number }[] = [];
    product.variants.forEach((v) => {
      const q = quantities[v.id] || 0;
      if (q > 0) {
        itemsToAdd.push({ variant: v, quantity: q });
      }
    });

    addItems(itemsToAdd, true);
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 600);
  };

  return createPortal(
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex flex-col justify-end"
    >
      {/* Backdrop */}
      <div
        data-variant-sheet-backdrop="true"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Slide-Up Bottom Sheet */}
      <div className="relative w-full max-w-lg mx-auto bg-white rounded-t-3xl shadow-sm flex flex-col max-h-[85vh] overflow-hidden animate-in slide-in-from-bottom duration-250 z-10 border-t border-slate-200">
        {/* Sheet Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                product.variants[0]?.image_urls[0] ||
                'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600'
              }
              alt={product.name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                  {product.category.name}
                </span>
                {product.brand.is_in_house && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-amber-600 text-white flex items-center gap-0.5">
                     SNS
                  </span>
                )}
              </div>
              <h2 className="text-sm font-semibold text-slate-900 font-heading truncate">
                {product.name}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Select pack sizes &amp; quantities
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer touch-target shrink-0"
            aria-label="Close variant selector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Variants List (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
            Available Pack Sizes ({product.variants.length})
          </div>

          <div className="space-y-2.5">
            {product.variants.map((v) => {
              const isProductSoldOut = product.availability === 'SOLD_OUT';
              const onHand = v.inventory?.on_hand_qty || 0;
              const isOutOfStock = isProductSoldOut || onHand <= 0;
              const qty = quantities[v.id] || 0;
              const cartItem = items.find((i) => i.variant.id === v.id);
              const alreadyInCart = cartItem ? cartItem.quantity : 0;
              const packLabel = formatVariantPackLabel(v, product.category);

              return (
                <div
                  key={v.id}
                  data-variant-item="true"
                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
 qty > 0
 ? 'border-amber-500 bg-amber-50/40 shadow-2xs'
 : 'border-slate-200/90 bg-white hover:border-slate-300'
 }`}
                >
                  {/* Left: Pack Size, Pricing & Stock Info */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs sm:text-sm text-slate-900 tabular-nums">
                        {packLabel}
                      </span>
                      {v.variant_name && v.variant_name !== packLabel && (
                        <span className="text-[11px] text-slate-500 font-medium truncate">
                          ({v.variant_name})
                        </span>
                      )}
                      {v.mrp > v.selling_price && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-100 text-emerald-800 tabular-nums">
                          {Math.round(((v.mrp - v.selling_price) / v.mrp) * 100)}% OFF
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-sm sm:text-base font-semibold text-slate-900 font-heading tabular-nums">
                        ₹{v.selling_price.toLocaleString('en-IN')}
                      </span>
                      {v.mrp > v.selling_price && (
                        <span className="text-[11px] text-slate-400 line-through tabular-nums">
                          ₹{v.mrp.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[10px]">
                      {isOutOfStock ? (
                        <span className="font-bold text-rose-600">
                          {isProductSoldOut ? 'Sold Out' : 'Out of Stock'}
                        </span>
                      ) : onHand <= 5 ? (
                        <span className="font-semibold text-amber-600 tabular-nums">
                          Only {onHand} left
                        </span>
                      ) : (
                        <span className="font-medium text-emerald-600">In Stock</span>
                      )}

                      {alreadyInCart > 0 && (
                        <span className="text-slate-400 font-medium tabular-nums">
                          • {alreadyInCart} in cart
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: ADD Button OR Quantity Stepper */}
                  <div className="shrink-0">
                    {isOutOfStock ? (
                      <button
                        type="button"
                        disabled
                        className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 font-bold text-xs cursor-not-allowed"
                      >
                        Sold Out
                      </button>
                    ) : qty > 0 ? (
                      /* In-Place Quantity Stepper */
                      <div className="h-9 flex items-center border border-amber-600 rounded-xl bg-amber-50 overflow-hidden shadow-2xs">
                        <button
                          type="button"
                          onClick={() => handleVariantDecrement(v.id)}
                          className="w-8 h-full flex items-center justify-center text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                          aria-label={`Decrease quantity of ${v.variant_name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span data-stepper-qty="true" className="w-8 text-center text-xs font-semibold text-amber-950 tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVariantIncrement(v.id, onHand)}
                          disabled={qty >= onHand}
                          className="w-8 h-full flex items-center justify-center text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-40 cursor-pointer"
                          aria-label={`Increase quantity of ${v.variant_name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      /* Initial ADD Button */
                      <button
                        type="button"
                        onClick={() => handleVariantAdd(v.id)}
                        className="h-9 px-4 rounded-xl border border-amber-600 bg-white hover:bg-amber-50 text-amber-800 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                        aria-label={`Add ${v.variant_name}`}
                      >
                        <Plus className="w-3.5 h-3.5 text-amber-600" />
                        <span>ADD</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sheet Footer: Sticky "ADD SELECTED TO CART" Button */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 shrink-0 pb-safe">
          {totalSelectedUnits === 0 ? (
            <button
              type="button"
              disabled
              className="w-full py-3.5 rounded-2xl bg-slate-200 text-slate-400 font-bold text-xs sm:text-sm cursor-not-allowed transition-all"
            >
              ADD SELECTED TO CART
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCommitToCart}
              disabled={isSuccess}
              className={`w-full py-3.5 px-5 rounded-2xl font-semibold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-between cursor-pointer ${
 isSuccess
 ? 'bg-emerald-600 text-white'
 : 'bg-amber-600 hover:bg-amber-700 text-white'
 }`}
            >
              {isSuccess ? (
                <div className="w-full flex items-center justify-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Added {totalSelectedUnits} Items to Cart!</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    
                    <span>ADD SELECTED TO CART</span>
                  </div>
                  <span className="tabular-nums font-semibold text-amber-100 bg-amber-700/60 px-2.5 py-1 rounded-xl text-xs">
                    {totalSelectedUnits} {totalSelectedUnits === 1 ? 'item' : 'items'} • ₹{totalCalculatedPrice.toLocaleString('en-IN')}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
