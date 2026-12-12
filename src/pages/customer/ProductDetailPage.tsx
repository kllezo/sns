import React, { useState } from 'react';
import { db } from '../../services/db';
import { HydratedProductVariant } from '../../types/database';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { ProductCard } from '../../components/customer/ProductCard';
import { formatVariantPackLabel } from '../../utils/formatters';
import { Check, ChevronRight, EyeOff } from 'lucide-react';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const products = db.getHydratedProducts();
  const { addItem } = useCart();
  const { navigate } = useRouter();

  const product = products.find((p) => p.slug === slug);

  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!product || product.availability === 'HIDDEN') {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
          <EyeOff className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">This Product Is Currently Unavailable</h2>
        <p className="text-sm text-slate-500">
          The item you are looking for is currently not visible in the storefront or has been hidden by store administration.
        </p>
        <button
          onClick={() => navigate('/groceries')}
          className="px-5 py-2.5 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition-colors cursor-pointer"
        >
          Explore Available Groceries
        </button>
      </div>
    );
  }

  const selectedVariant: HydratedProductVariant =
    product.variants[selectedVariantIndex] || product.variants[0];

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
    : ['https://images.unsplash.com/photo-1586201375761-83865001e31c?w=1000'];

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(selectedVariant, quantity);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 1200);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addItem(selectedVariant, quantity);
    navigate('/checkout');
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Related products from same category (excluding hidden products)
  const relatedProducts = products
    .filter((p) => p.category_id === product.category_id && p.id !== product.id && p.availability !== 'HIDDEN')
    .slice(0, 4);

  return (
    <div className="space-y-12 pb-20 max-w-7xl mx-auto">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-slate-500 pt-2">
        <button onClick={() => navigate('/')} className="hover:text-amber-700">Home</button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <button onClick={() => navigate('/groceries')} className="hover:text-amber-700">Groceries</button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-400">{product.category.name}</span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-800 truncate max-w-xs">{product.name}</span>
      </nav>

      {/* Main Product Showcase Section */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
        {/* Media Gallery (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-square bg-slate-50 rounded-2xl overflow-hidden border border-slate-200/80 shadow-inner relative group">
            <img
              src={images[selectedImageIndex] || images[0]}
              alt={product.name}
              className="w-full h-full object-cover transition-all duration-300"
            />
            {discountPercent > 0 && (
              <div className="absolute top-4 left-4 bg-emerald-600 text-white font-semibold text-xs px-3 py-1 rounded-full shadow-sm">
                {discountPercent}% OFF
              </div>
            )}
            {product.food_type === 'VEG' && (
              <div className="absolute top-4 right-4 w-5 h-5 rounded-sm border border-emerald-600 bg-white p-0.5 flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`w-16 h-16 rounded-2xl overflow-hidden border-2 transition-all shrink-0 ${
 idx === selectedImageIndex
 ? 'border-amber-600 shadow-sm ring-2 ring-amber-500/20'
 : 'border-slate-200 opacity-70 hover:opacity-100'
 }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Sourcing & Trust Box */}
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-2 text-xs text-slate-700">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              
              <span>SNS Quality Sourcing Pledge</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Every pack is sourced from certified regional agro-farms, aged to optimal moisture levels, and packaged under stringent food-safety protocols.
            </p>
          </div>
        </div>

        {/* Product Information & Purchase Column (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            {/* Brand & Title */}
            <div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  {product.brand.is_in_house ? (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-600 text-white uppercase tracking-wider flex items-center gap-1 shadow-xs">
                      
                      SNS In-House Brand
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900 text-white uppercase">
                      {product.brand.name}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-500">
                    Category: {product.category.name}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleShare}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors text-xs flex items-center gap-1"
                    title="Share product"
                  >
                    
                    <span>{copiedLink ? 'Copied!' : 'Share'}</span>
                  </button>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight font-heading mt-3 leading-snug">
                {product.name}
              </h1>

              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Price Box */}
            <div className="p-4 sm:p-5 bg-slate-50/80 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-semibold text-slate-900 font-heading">
                    ₹{selectedVariant.selling_price.toLocaleString('en-IN')}
                  </span>
                  {selectedVariant.mrp > selectedVariant.selling_price && (
                    <span className="text-base text-slate-400 line-through">
                      ₹{selectedVariant.mrp.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>

                {savings > 0 && (
                  <div className="text-xs font-bold text-emerald-700 mt-1">
                    Special Offer: You save ₹{savings.toLocaleString('en-IN')} ({discountPercent}% Discount)
                  </div>
                )}
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Inclusive of all taxes & GST ({product.gst_rate}%)
                </span>
              </div>

              {/* Stock Status Badge */}
              <div>
                {isOutOfStock ? (
                  <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200 block text-center">
                    {isProductSoldOut ? 'Sold Out' : 'Out of Stock'}
                  </span>
                ) : isLowStock ? (
                  <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 block text-center">
                    Only a few left in stock!
                  </span>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    In Stock & Ready for Dispatch
                  </span>
                )}
              </div>
            </div>

            {/* Variant / Pack Size Selector */}
            <div className="space-y-2.5">
              <label className="font-bold text-slate-900 block text-xs tracking-wide uppercase">
                Available Pack Sizes:
              </label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v, idx) => {
                  const packLabel = formatVariantPackLabel(v, product.category);
                  return (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVariantIndex(idx);
                        setQuantity(1);
                        setSelectedImageIndex(0);
                      }}
                      className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
 idx === selectedVariantIndex
 ? 'border-amber-600 bg-amber-50 text-amber-950 shadow-xs ring-2 ring-amber-500/30'
 : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
 }`}
                    >
                      <span className="tabular-nums">{packLabel}</span>
                      {v.variant_name && v.variant_name !== packLabel && (
                        <span className="text-slate-400 text-[10px] font-normal block truncate max-w-[120px]">
                          {v.variant_name}
                        </span>
                      )}
                      <span className="text-slate-600 text-[11px] font-semibold block mt-0.5 tabular-nums">
                        ₹{v.selling_price}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delivery Features */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                
                <div>
                  <span className="font-bold text-slate-900 block">Fast Home Delivery</span>
                  <span className="text-[11px] text-slate-500">
                    Dispatched from local hub within 24 hours.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                
                <div>
                  <span className="font-bold text-slate-900 block">Sourced direct from mills</span>
                  <span className="text-[11px] text-slate-500">
                    Direct brand packaging with sealed tamper seal.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Stepper + Actions */}
          <div className="pt-6 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center justify-between sm:justify-start border border-slate-300 rounded-2xl bg-white p-1 shadow-xs w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-10 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 rounded-xl text-base touch-target cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  -
                </button>
                <span className="w-12 text-center font-bold text-slate-900 text-sm tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  disabled={isOutOfStock}
                  className="w-10 h-10 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 rounded-xl text-base disabled:opacity-40 touch-target cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock}
                  className={`w-full py-3.5 px-4 sm:px-6 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
 isOutOfStock
 ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
 : isAdded
 ? 'bg-emerald-600 text-white '
 : 'bg-amber-600 hover:bg-amber-700 text-white '
 }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-5 h-5 shrink-0" />
                      <span>Added to Cart!</span>
                    </>
                  ) : (
                    <>
                      
                      <span className="truncate">Add to Cart • ₹{(selectedVariant.selling_price * quantity).toLocaleString('en-IN')}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-sm transition-all disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related / Similar Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight font-heading">
              Frequently Bought Together &amp; Related Grains
            </h2>
            <button
              onClick={() => navigate('/groceries')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800"
            >
              View All Groceries
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
            {relatedProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onOpenDetails={(prod) => navigate(`/products/${prod.slug}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Add to Cart Bar (Visible on mobile viewports above bottom nav) */}
      <div className="fixed bottom-14 left-0 right-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3 border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] lg:hidden flex items-center justify-between gap-3 animate-in slide-in-from-bottom duration-200">
        <div>
          <span className="text-[10px] text-slate-500 font-semibold block">Total Price:</span>
          <span className="text-base font-semibold text-slate-900 font-heading tabular-nums block">
            ₹{(selectedVariant.selling_price * quantity).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
 isOutOfStock
 ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
 : isAdded
 ? 'bg-emerald-600 text-white'
 : 'bg-amber-600 hover:bg-amber-700 text-white'
 }`}
          >
            {isAdded ? (
              <>
                <Check className="w-4 h-4" />
                <span>Added</span>
              </>
            ) : (
              <>
                
                <span>Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleBuyNow}
            disabled={isOutOfStock}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-40 cursor-pointer"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
};
