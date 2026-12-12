import React, { useState } from 'react';
import { HydratedProduct, HydratedProductVariant } from '../../types/database';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { formatVariantPackLabel } from '../../utils/formatters';
import { X, Check } from 'lucide-react';

interface ProductDetailModalProps {
  product: HydratedProduct | null;
  initialVariant?: HydratedProductVariant | null;
  onClose: () => void;
}

const ProductDetailModalContent: React.FC<{
  product: HydratedProduct;
  initialVariant?: HydratedProductVariant | null;
  onClose: () => void;
}> = ({ product, initialVariant, onClose }) => {
  const { addItem } = useCart();
  const { navigate } = useRouter();
  const [selectedVariant, setSelectedVariant] = useState<HydratedProductVariant>(
    initialVariant || product.variants[0]
  );
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);

  const isProductSoldOut = product.availability === 'SOLD_OUT';
  const onHand = selectedVariant.inventory ? selectedVariant.inventory.on_hand_qty : 0;
  const isOutOfStock = isProductSoldOut || onHand <= 0;
  const isLowStock = !isProductSoldOut && onHand > 0 && onHand <= (selectedVariant.min_stock_alert || 5);

  const discountPercent =
    selectedVariant.mrp > selectedVariant.selling_price
      ? Math.round(((selectedVariant.mrp - selectedVariant.selling_price) / selectedVariant.mrp) * 100)
      : 0;

  const savings = Math.max(0, selectedVariant.mrp - selectedVariant.selling_price);

  const images = selectedVariant.image_urls.length > 0
    ? selectedVariant.image_urls
    : ['https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800'];

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(selectedVariant, quantity);
    setIsAdded(true);
    setTimeout(() => {
      setIsAdded(false);
      onClose();
    }, 700);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addItem(selectedVariant, quantity);
    onClose();
    navigate('/checkout');
  };

  const handleViewFullPage = () => {
    onClose();
    navigate(`/products/${product.slug}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-sm max-w-3xl w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {product.brand.is_in_house ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-600 text-white uppercase tracking-wider flex items-center gap-1 shadow-xs">
                
                SNS In-House Brand
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-300 uppercase">
                {product.brand.name}
              </span>
            )}
            <span className="text-xs text-slate-400">|</span>
            <span className="text-xs text-slate-300">{product.category.name}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleViewFullPage}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 mr-2 transition-colors"
            >
              Full Page 
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-800">
          {/* Gallery Column */}
          <div className="space-y-4">
            <div className="aspect-square bg-slate-50 rounded-2xl overflow-hidden border border-slate-200 shadow-inner relative">
              <img
                src={images[selectedImageIndex] || images[0]}
                alt={product.name}
                className="w-full h-full object-cover transition-all duration-300"
              />
              {discountPercent > 0 && (
                <div className="absolute top-3 left-3 bg-emerald-600 text-white font-semibold text-xs px-2.5 py-1 rounded-full shadow-sm">
                  {discountPercent}% OFF
                </div>
              )}
            </div>

            {/* Thumbnails if multiple images */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
 idx === selectedImageIndex ? 'border-amber-600 shadow-xs' : 'border-slate-200 opacity-70 hover:opacity-100'
 }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Freshness & Trust Badges */}
            <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-3.5 space-y-2 text-[11px]">
              <div className="flex items-center gap-2 font-bold text-amber-950">
                
                <span>SNS Quality & Purity Assurance</span>
              </div>
              <ul className="text-slate-600 space-y-1 list-disc list-inside">
                <li>Naturally aged, sortex-cleaned grains</li>
                <li>Hygienically packed in moisture-lock food-grade bags</li>
                <li>Sourced straight from certified agricultural belts</li>
              </ul>
            </div>
          </div>

          {/* Details Column */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block mb-0.5">
                  {product.category.name}
                </span>
                <h2 className="text-xl font-semibold text-slate-900 leading-snug font-heading">
                  {product.name}
                </h2>
                <p className="text-slate-600 text-xs mt-1.5 leading-relaxed">
                  {product.description}
                </p>
              </div>

              {/* Price Display */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-baseline justify-between">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-slate-900 font-heading">
                      ₹{selectedVariant.selling_price.toLocaleString('en-IN')}
                    </span>
                    {selectedVariant.mrp > selectedVariant.selling_price && (
                      <span className="text-sm text-slate-400 line-through">
                        ₹{selectedVariant.mrp.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  {savings > 0 && (
                    <span className="text-xs font-bold text-emerald-700 block mt-0.5">
                      You Save ₹{savings.toLocaleString('en-IN')} ({discountPercent}% Discount)
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Inclusive of all taxes</span>
                  <span className="text-[10px] text-slate-400">HSN: {product.hsn_code || '1006'}</span>
                </div>
              </div>

              {/* Pack Size / Variant Selector */}
              <div className="space-y-2">
                <label className="font-bold text-slate-800 block text-xs">
                  Choose Pack Size:
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVariant(v);
                        setQuantity(1);
                        setSelectedImageIndex(0);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
 v.id === selectedVariant.id
 ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-xs ring-1 ring-amber-500 font-bold'
 : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
 }`}
                    >
                      {formatVariantPackLabel(v, product.category)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Promise */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                
                <div>
                  <span className="font-bold text-slate-900">Doorstep Delivery</span>
                  <span className="text-[11px] text-slate-500 block">
                    Dispatched within 24 hours. Free delivery on orders above ₹499.
                  </span>
                </div>
              </div>

              {/* Availability */}
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium text-xs">Availability:</span>
                {isOutOfStock ? (
                  <span className="text-rose-600 font-bold">Out of Stock</span>
                ) : isLowStock ? (
                  <span className="text-amber-600 font-bold">Only a few left in stock</span>
                ) : (
                  <span className="text-emerald-700 font-bold flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    In Stock & Ready for Dispatch
                  </span>
                )}
              </div>
            </div>

            {/* Quantity Stepper & Buttons */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded-xl bg-white p-1">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-8 h-8 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 rounded-lg text-sm"
                  >
                    -
                  </button>
                  <span className="w-10 text-center font-bold text-slate-900 text-xs">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    disabled={isOutOfStock}
                    className="w-8 h-8 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 rounded-lg text-sm disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={handleAddToCart}
                  disabled={isOutOfStock}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all ${
 isOutOfStock
 ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
 : isAdded
 ? 'bg-emerald-600 text-white'
 : 'bg-amber-600 hover:bg-amber-700 text-white '
 }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Cart!</span>
                    </>
                  ) : (
                    <>
                      
                      <span>Add to Cart • ₹{(selectedVariant.selling_price * quantity).toLocaleString('en-IN')}</span>
                    </>
                  )}
                </button>
              </div>

              <button
                onClick={handleBuyNow}
                disabled={isOutOfStock}
                className="w-full py-2.5 rounded-xl border border-amber-600 text-amber-900 font-bold text-xs hover:bg-amber-50 transition-colors flex items-center justify-center gap-1.5"
              >
                <span>Buy Now with Express Delivery</span>
                
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  initialVariant,
  onClose,
}) => {
  if (!product) return null;
  return (
    <ProductDetailModalContent
      key={product.id}
      product={product}
      initialVariant={initialVariant}
      onClose={onClose}
    />
  );
};
