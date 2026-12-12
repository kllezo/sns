import React, { useState } from 'react';
import { HydratedProduct, HydratedProductVariant } from '../../types/database';
import { useCart } from '../../context/CartContext';
import { Plus, Minus } from 'lucide-react';
import { VariantSelectionSheet } from './VariantSelectionSheet';
import { formatVariantPackLabel } from '../../utils/formatters';

interface ProductCardProps {
  product: HydratedProduct;
  onOpenDetails?: (product: HydratedProduct, selectedVariant: HydratedProductVariant) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onOpenDetails }) => {
  const { items, updateQuantity } = useCart();
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [isVariantSheetOpen, setIsVariantSheetOpen] = useState(false);

  const selectedVariant = product.variants[selectedVariantIndex] || product.variants[0];
  if (!selectedVariant) return null;

  const isProductSoldOut = product.availability === 'SOLD_OUT';
  const onHand = selectedVariant.inventory ? selectedVariant.inventory.on_hand_qty : 0;
  const isOutOfStock = isProductSoldOut || onHand <= 0;
  const isLowStock = !isProductSoldOut && onHand > 0 && onHand <= (selectedVariant.min_stock_alert || 5);

  const discountPercent =
    selectedVariant.mrp > selectedVariant.selling_price
      ? Math.round(((selectedVariant.mrp - selectedVariant.selling_price) / selectedVariant.mrp) * 100)
      : 0;

  const savingsAmount = Math.max(0, selectedVariant.mrp - selectedVariant.selling_price);

  // Cart item check
  const cartItem = items.find((i) => i.variant.id === selectedVariant.id);
  const cartQuantity = cartItem ? cartItem.quantity : 0;

  const handleOpenVariantSheet = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    setIsVariantSheetOpen(true);
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cartQuantity < onHand) {
      updateQuantity(selectedVariant.id, cartQuantity + 1);
    }
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateQuantity(selectedVariant.id, cartQuantity - 1);
  };

  return (
    <div
      onClick={() => onOpenDetails?.(product, selectedVariant)}
      className="group bg-white rounded-2xl sm:rounded-2xl border border-slate-200/90 hover:border-amber-400/80 hover:shadow-sm transition-[border-color,box-shadow,transform] duration-200 flex flex-col overflow-hidden cursor-pointer relative"
    >
      {/* Media & Overlay Badges */}
      <div className="relative aspect-square sm:aspect-4/3 bg-slate-50 overflow-hidden">
        <img
          src={
            selectedVariant.image_urls[0] ||
            'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600'
          }
          alt={product.name}
          className="w-full h-full object-cover object-center motion-safe:transition-transform duration-500 ease-out"
          loading="lazy"
        />

        {/* Top Floating Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
          {product.brand.is_in_house ? (
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-medium bg-amber-800 text-white shadow-2xs">
              SNS
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-medium bg-slate-900/90 text-white">
              {product.brand.name}
            </span>
          )}

          {discountPercent > 0 && (
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-emerald-700 text-white tabular-nums shadow-2xs">
              {discountPercent}% off
            </span>
          )}
        </div>

        {/* Veg Food Icon */}
        {product.food_type === 'VEG' && (
          <div className="absolute top-2 right-2 w-3.5 sm:w-4 h-3.5 sm:h-4 rounded-xs border border-emerald-600 bg-white/95 p-0.5 flex items-center justify-center shadow-xs">
            <div className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-emerald-600" />
          </div>
        )}

        {/* Stock Status Indicator */}
        <div className="absolute bottom-2 right-2">
          {isOutOfStock ? (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-rose-600 text-white shadow-xs">
              {isProductSoldOut ? 'Sold Out' : 'Out of Stock'}
            </span>
          ) : isLowStock ? (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-semibold bg-amber-500 text-white shadow-xs">
              Low Stock
            </span>
          ) : null}
        </div>
      </div>

      {/* Content Area */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs text-stone-600 font-medium mb-1">
            <span className="font-semibold text-amber-800 truncate max-w-[65%]">
              {product.category.name}
            </span>
            <span className="text-xs text-stone-600 tabular-nums shrink-0 font-medium">
              {formatVariantPackLabel(selectedVariant, product.category)}
            </span>
          </div>

          <h3 className="font-bold text-stone-900 text-xs sm:text-sm line-clamp-2 leading-snug group-hover:text-amber-800 transition-colors">
            {product.name}
          </h3>
        </div>

        {/* Variant Pack Switcher (Responsive Pills) */}
        {product.variants.length > 1 && (
          <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap gap-1">
              {product.variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantIndex(idx)}
                  className={`px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md border transition-colors duration-150 cursor-pointer ${
 idx === selectedVariantIndex
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold shadow-2xs'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
 }`}
                >
                  <span className="tabular-nums">{formatVariantPackLabel(v, product.category)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Pricing & Add to Cart Action */}
        <div className="pt-2 border-t border-slate-100 flex items-end justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-sm sm:text-lg font-semibold text-slate-900 font-heading tabular-nums leading-tight">
                ₹{selectedVariant.selling_price.toLocaleString('en-IN')}
              </span>
              {selectedVariant.mrp > selectedVariant.selling_price && (
                <span className="text-[11px] sm:text-xs text-stone-500 line-through tabular-nums leading-none font-medium">
                  ₹{selectedVariant.mrp.toLocaleString('en-IN')}
                </span>
              )}
            </div>

            {savingsAmount > 0 ? (
              <div className="text-[9px] sm:text-[10px] text-emerald-700 font-bold tabular-nums truncate">
                Save ₹{savingsAmount.toLocaleString('en-IN')}
              </div>
            ) : (
              <div className="text-[9px] sm:text-[10px] text-slate-400 hidden xs:block">Standard Pack</div>
            )}
          </div>

          {/* Cart Action: Add or Stepper */}
          <div onClick={(e) => e.stopPropagation()} className="shrink-0">
            {cartQuantity > 0 ? (
              <div className="flex items-center border border-amber-700 rounded-lg bg-amber-50/80 overflow-hidden shadow-2xs h-8">
                <button
                  type="button"
                  onClick={handleDecrement}
                  className="w-7 h-full flex items-center justify-center text-amber-950 hover:bg-amber-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-700"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-center text-xs font-bold text-amber-950 tabular-nums">
                  {cartQuantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  disabled={cartQuantity >= onHand}
                  className="w-7 h-full flex items-center justify-center text-amber-950 hover:bg-amber-100 transition-colors disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-700"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenVariantSheet}
                disabled={isOutOfStock}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors duration-150 shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-700 focus-visible:outline-offset-2 ${
 isOutOfStock
 ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
 : 'bg-amber-700 hover:bg-amber-800 text-white '
 }`}
                aria-label={`Select pack sizes for ${product.name}`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="text-xs">Add</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Multi-Variant Pack Size Selector Sheet */}
      <VariantSelectionSheet
        product={product}
        isOpen={isVariantSheetOpen}
        onClose={() => setIsVariantSheetOpen(false)}
      />
    </div>
  );
};
