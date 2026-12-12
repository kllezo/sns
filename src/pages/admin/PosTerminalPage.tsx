import React, { useState, useEffect, useRef } from 'react';
import { db } from '../../services/db';
import { transactionEngine, CheckoutLineItem } from '../../services/transactionEngine';
import {
  HydratedProduct,
  HydratedProductVariant,
  PaymentMethod,
  HydratedSale,
} from '../../types/database';
import { Barcode, Search, Camera, Trash2, Plus, Minus, X, Receipt } from 'lucide-react';
import { ThermalReceiptModal } from '../../components/common/ThermalReceiptModal';
import { QuantityInput } from '../../components/common/QuantityInput';
import { MoneyInput } from '../../components/common/MoneyInput';
import { formatVariantPackLabel, enumLabel } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';

export interface VariantConfigState {
  quantity: number;
  isOpen: boolean;
  committed?: boolean;
}

export const PosTerminalPage: React.FC = () => {
  const [barcodeInput, setBarcodeInput] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  // Cart in POS terminal
  const [posCart, setPosCart] = useState<
    {
      variant: HydratedProductVariant;
      quantity: number;
      unit_price: number;
    }[]
  >([]);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [completedSale, setCompletedSale] = useState<HydratedSale | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Variant Selection Modal State (Product grouping with per-variant configuration)
  const [variantSelectorProduct, setVariantSelectorProduct] = useState<HydratedProduct | null>(null);
  const [variantConfigs, setVariantConfigs] = useState<Record<string, VariantConfigState>>({});

  // Mobile POS view switcher (Catalog vs Register)
  const [mobileActiveView, setMobileActiveView] = useState<'catalog' | 'cart'>('catalog');
  const { logoutStaff, currentProfile } = useAuth();
  const { navigate } = useRouter();

  const barcodeInputRef = useRef<HTMLInputElement>(null);

  const categories = db.getCategories();
  const customers = db.getCustomers();
  const products = db.getHydratedProducts();

  // Flatten all active variants (for barcode gun lookup)
  const allVariants: HydratedProductVariant[] = [];
  products.forEach((p) => {
    p.variants.forEach((v) => {
      allVariants.push(v);
    });
  });

  // Keep barcode input focused for rapid USB scanner guns
  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  // Filtered Products for Manual Selection Grid (grouped by product)
  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== 'ALL' && p.category_id !== selectedCategory) {
      return false;
    }
    if (productSearch.trim()) {
      const q = productSearch.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchBrand = p.brand.name.toLowerCase().includes(q);
      const matchCat = p.category.name.toLowerCase().includes(q);
      const matchVar = p.variants.some((v) =>
        v.variant_name.toLowerCase().includes(q) ||
        v.sku.toLowerCase().includes(q) ||
        v.barcode?.toLowerCase().includes(q)
      );
      if (!matchName && !matchBrand && !matchCat && !matchVar) return false;
    }
    return true;
  });

  const handleOpenVariantSelector = (product: HydratedProduct) => {
    setVariantSelectorProduct(product);
    setVariantConfigs({});
  };

  const handleAddVariant = (variant: HydratedProductVariant) => {
    if (variant.product.availability === 'SOLD_OUT') {
      setErrorMessage(`Cannot add "${variant.product.name}" — Marked as Sold Out by Store Admin.`);
      return;
    }

    const onHand = variant.inventory?.on_hand_qty || 0;
    const inCart = posCart.find((i) => i.variant.id === variant.id)?.quantity || 0;
    const availableRemaining = Math.max(0, onHand - inCart);

    if (availableRemaining <= 0) {
      setErrorMessage(`Stock limit reached for ${variant.variant_name}. Available: ${onHand}, in cart: ${inCart}`);
      return;
    }

    setVariantConfigs((prev) => ({
      ...prev,
      [variant.id]: {
        quantity: 1,
        isOpen: true,
      },
    }));
  };

  const handleIncrementVariant = (variant: HydratedProductVariant, maxStock: number) => {
    setVariantConfigs((prev) => {
      const current = prev[variant.id]?.quantity || 0;
      if (current >= maxStock) {
        setErrorMessage(`Cannot exceed available stock of ${maxStock} units for ${variant.variant_name}.`);
        return prev;
      }
      return {
        ...prev,
        [variant.id]: {
          quantity: current + 1,
          isOpen: true,
        },
      };
    });
  };

  const handleDecrementVariant = (variantId: string) => {
    setVariantConfigs((prev) => {
      const current = prev[variantId]?.quantity || 0;
      if (current <= 1) {
        // If quantity reaches 0, replace stepper with + ADD button
        const updated = { ...prev };
        delete updated[variantId];
        return updated;
      }
      return {
        ...prev,
        [variantId]: {
          quantity: current - 1,
          isOpen: true,
        },
      };
    });
  };

  const handleQuantityInputChange = (variantId: string, rawVal: string, maxStock: number) => {
    if (rawVal === '') {
      // Allow clearing input temporarily while typing
      setVariantConfigs((prev) => ({
        ...prev,
        [variantId]: {
          quantity: 0,
          isOpen: true,
        },
      }));
      return;
    }
    const parsed = parseInt(rawVal, 10);
    if (isNaN(parsed) || parsed <= 0) {
      // Revert to + ADD button if 0 or invalid
      setVariantConfigs((prev) => {
        const updated = { ...prev };
        delete updated[variantId];
        return updated;
      });
      return;
    }

    if (parsed > maxStock) {
      setErrorMessage(`Cannot exceed available stock of ${maxStock} units.`);
    }
    const clamped = Math.max(1, Math.min(parsed, maxStock));
    setVariantConfigs((prev) => ({
      ...prev,
      [variantId]: {
        quantity: clamped,
        isOpen: true,
      },
    }));
  };

  const handleQuantityInputBlur = (variantId: string) => {
    // If left at 0 or empty on blur, revert to + ADD button
    setVariantConfigs((prev) => {
      const current = prev[variantId]?.quantity || 0;
      if (current <= 0) {
        const updated = { ...prev };
        delete updated[variantId];
        return updated;
      }
      return prev;
    });
  };

  const handleCommitAllConfigured = () => {
    if (!variantSelectorProduct) return;
    const configuredItems = Object.entries(variantConfigs)
      .filter(([, cfg]) => cfg.isOpen && cfg.quantity > 0)
      .map(([vid, cfg]) => {
        const v = variantSelectorProduct.variants.find((item) => item.id === vid);
        return v ? { variant: v, quantity: cfg.quantity } : null;
      })
      .filter((item): item is { variant: HydratedProductVariant; quantity: number } => item !== null);

    if (configuredItems.length === 0) return;

    configuredItems.forEach((item) => {
      addItemToPosCart(item.variant, item.quantity);
    });
    setVariantSelectorProduct(null);
    setVariantConfigs({});
  };

  const addItemToPosCart = (variant: HydratedProductVariant, quantity = 1) => {
    setErrorMessage(null);
    if (variant.product.availability === 'SOLD_OUT') {
      setErrorMessage(`Cannot add "${variant.product.name}" — Marked as Sold Out by Store Admin.`);
      return;
    }
    const onHand = variant.inventory?.on_hand_qty || 0;
    if (onHand <= 0) {
      setErrorMessage(`Cannot add "${variant.product.name} (${variant.variant_name})" — Out of Stock.`);
      return;
    }

    setPosCart((prev) => {
      const existing = prev.find((item) => item.variant.id === variant.id);
      if (existing) {
        if (existing.quantity + quantity > onHand) {
          setErrorMessage(`Stock limit reached for ${variant.variant_name}. Available: ${onHand}`);
          return prev;
        }
        return prev.map((item) =>
          item.variant.id === variant.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          variant,
          quantity,
          unit_price: variant.selling_price,
        },
      ];
    });
  };

  const updateCartItemQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setPosCart((prev) => prev.filter((i) => i.variant.id !== variantId));
      return;
    }
    const variant = allVariants.find((v) => v.id === variantId);
    const onHand = variant?.inventory?.on_hand_qty || 999;
    if (quantity > onHand) {
      setErrorMessage(`Max stock available is ${onHand}.`);
      return;
    }
    setPosCart((prev) =>
      prev.map((i) => (i.variant.id === variantId ? { ...i, quantity } : i))
    );
  };

  const updateCartItemPrice = (variantId: string, price: number) => {
    setPosCart((prev) =>
      prev.map((i) => (i.variant.id === variantId ? { ...i, unit_price: price } : i))
    );
  };

  // Handle USB Hardware Barcode Scan (Enter key submits code)
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;

    const matchedVariant = allVariants.find(
      (v) => v.barcode === code || v.sku.toLowerCase() === code.toLowerCase()
    );

    if (matchedVariant) {
      addItemToPosCart(matchedVariant, 1);
      setLastScannedCode(code);
      setBarcodeInput('');
    } else {
      setErrorMessage(`No product found matching barcode "${code}".`);
    }
  };

  // Subtotal calculations
  const subtotal = posCart.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);
  const totalAmount = Math.max(0, subtotal - discountAmount);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Cash change calculation
  const cashNum = parseFloat(cashReceived) || 0;
  const changeDue = Math.max(0, cashNum - totalAmount);

  // Complete POS Sale
  const handleCompleteSale = () => {
    setErrorMessage(null);
    if (posCart.length === 0) {
      setErrorMessage('POS cart is empty. Scan an item or select a product.');
      return;
    }

    try {
      const lineItems: CheckoutLineItem[] = posCart.map((i) => ({
        variant_id: i.variant.id,
        quantity: i.quantity,
        unit_price: i.unit_price,
        unit_mrp: i.variant.mrp,
      }));

      const sale = transactionEngine.processSale({
        channel: 'POS',
        items: lineItems,
        payment_method: paymentMethod,
        customer_id: selectedCustomer ? selectedCustomer.id : undefined,
        discount_amount: discountAmount,
      });

      // Hydrate sale for receipt modal
      const hydrated = db.getHydratedSales().find((s) => s.id === sale.id) || null;
      setCompletedSale(hydrated);

      // Reset POS cart
      setPosCart([]);
      setCashReceived('');
      setDiscountAmount(0);
      setMobileActiveView('catalog');
      barcodeInputRef.current?.focus();
    } catch (err: any) {
      setErrorMessage(err.message || 'Transaction failed.');
    }
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Thermal Receipt Modal when sale is finished */}
      <ThermalReceiptModal
        sale={completedSale}
        onClose={() => setCompletedSale(null)}
      />

      {/* Top Scanner & Barcode Bar */}
      <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Hardware Barcode Scanner Listener */}
        <form onSubmit={handleBarcodeSubmit} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            
            <input
              ref={barcodeInputRef}
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Scan Barcode / Enter SKU (USB Scanner auto-reads here)..."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-11 pr-24 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-medium"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition-colors"
            >
              Scan [Enter]
            </button>
          </div>

          {/* Camera Scanner Toggle */}
          <button
            type="button"
            onClick={() => setIsCameraActive(!isCameraActive)}
            className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
 isCameraActive
 ? 'bg-amber-500 text-slate-950 border-amber-400'
 : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
 }`}
          >
            
            <span className="hidden sm:inline">Camera Scanner</span>
          </button>
        </form>

        {/* Quick Scan Stats */}
        <div className="flex items-center gap-3 text-xs text-slate-400">
          {lastScannedCode && (
            <span className="text-emerald-400 font-mono text-[11px] bg-emerald-950/60 px-2 py-1 rounded border border-emerald-800">
              Scanned: {lastScannedCode}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
            POS Terminal #01
          </span>
          <button
            type="button"
            onClick={async () => {
              await logoutStaff();
              navigate('/pos/login');
            }}
            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-rose-950/80 text-rose-300 hover:text-white font-bold border border-rose-900/60 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="End shift and sign out from POS terminal"
          >
            
            <span>End Shift / Logout</span>
          </button>
        </div>
      </div>

      {/* Simulated Live Camera Scanner Window (when toggled) */}
      {isCameraActive && (
        <div className="bg-slate-950 p-4 rounded-2xl border border-amber-500/40 text-white space-y-3 relative overflow-hidden">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-amber-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              Live Optical Camera Scanner Active
            </span>
            <button
              onClick={() => setIsCameraActive(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-44 bg-slate-900 rounded-xl relative flex items-center justify-center border border-dashed border-slate-700 overflow-hidden">
            {/* Visual Laser Guide */}
            <div className="w-full h-0.5 bg-red-500 absolute scanner-laser shadow-sm" />
            <div className="w-56 h-32 border-2 border-amber-400/80 rounded-lg flex items-center justify-center flex-col gap-1 p-2 bg-slate-900/40">
              
              <span className="text-[10px] text-slate-300 text-center font-mono">
                Align barcode within box to auto-read
              </span>
            </div>
          </div>

          {/* Quick simulation buttons to trigger scanner */}
          <div className="flex flex-wrap gap-2 text-[10px]">
            <span className="text-slate-400 font-semibold self-center">Simulate Quick Scan:</span>
            <button
              onClick={() => {
                const v = allVariants.find((v) => v.sku === 'SNS-SM-25KG');
                if (v) addItemToPosCart(v);
              }}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-amber-300 font-mono"
            >
              SNS Sona Masoori 25kg (890123456701)
            </button>
            <button
              onClick={() => {
                const v = allVariants.find((v) => v.sku === 'SNS-BAS-25KG');
                if (v) addItemToPosCart(v);
              }}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-amber-300 font-mono"
            >
              SNS Biryani Basmati 25kg (890123456711)
            </button>
            <button
              onClick={() => {
                const v = allVariants.find((v) => v.sku === 'FT-OIL-15L');
                if (v) addItemToPosCart(v);
              }}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-amber-300 font-mono"
            >
              Fortune 15L Tin (890123456781)
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-600 font-bold">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Mode Switcher (< lg) */}
      <div className="lg:hidden flex bg-slate-100 p-1 rounded-2xl border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => setMobileActiveView('catalog')}
          className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
 mobileActiveView === 'catalog'
 ? 'bg-white text-slate-900 shadow-xs'
 : 'text-slate-600 hover:text-slate-900'
 }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Product Catalog</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileActiveView('cart')}
          className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
 mobileActiveView === 'cart'
 ? 'bg-amber-600 text-white shadow-xs'
 : 'text-slate-600 hover:text-slate-900'
 }`}
        >
          
          <span>Register ({posCart.length}) • ₹{totalAmount.toLocaleString('en-IN')}</span>
        </button>
      </div>

      {/* Main Terminal Split: Catalog/Keypad (Left) & Active POS Register (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Product Matrix & Quick Tap Pad (7 cols) */}
        <div className={`lg:col-span-7 space-y-4 ${mobileActiveView === 'cart' ? 'hidden lg:block' : 'block'}`}>
          {/* Filter & Search Bar */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search by product, SKU, or pack size..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={() => setSelectedCategory('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
 selectedCategory === 'ALL'
 ? 'bg-amber-600 text-white'
 : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
 selectedCategory === c.id
 ? 'bg-amber-600 text-white'
 : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
 }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Grouped Product Grid (1 card per product) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[560px] overflow-y-auto p-1">
            {filteredProducts.map((p) => {
              const totalStock = p.variants.reduce((sum, v) => sum + (v.inventory?.on_hand_qty || 0), 0);
              const isOut = totalStock <= 0;
              const minPrice = Math.min(...p.variants.map((v) => v.selling_price));
              const primaryImg = p.variants[0]?.image_urls[0] || 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=100';

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleOpenVariantSelector(p)}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-[border-color,box-shadow,transform] duration-150 group cursor-pointer ${
 isOut
 ? 'bg-slate-50 border-slate-200 opacity-60'
 : 'bg-white border-slate-200/90 hover:border-amber-400 hover:shadow-sm '
 }`}
                >
                  <div className="space-y-2">
                    <div className="aspect-square w-full rounded-xl bg-slate-50 border border-slate-100 overflow-hidden relative">
                      <img src={primaryImg} alt="" className="w-full h-full object-cover transition-transform" />
                      <span className="absolute top-1.5 left-1.5 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-slate-900/80 text-white backdrop-blur-xs">
                        {p.brand.name}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-amber-700">
                        {p.name}
                      </h4>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-0.5">
                        <span className="font-semibold text-amber-800">
                          {p.variants.length} pack size{p.variants.length > 1 ? 's' : ''}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-bold tabular-nums ${
 isOut
 ? 'bg-rose-100 text-rose-800'
 : 'bg-emerald-100 text-emerald-800'
 }`}
                        >
                          {totalStock} in stock
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">From</span>
                      <span className="text-xs font-semibold text-slate-900 font-heading tabular-nums">
                        ₹{minPrice.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 font-bold text-[10px] group-hover:bg-amber-600 group-hover:text-white transition-colors duration-150">
                      Select Pack
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-3 py-12 text-center text-slate-400 text-xs">
                No products match the search or category filter.
              </div>
            )}
          </div>
        </div>

        {/* Variant Selection Modal (Per-Variant [ + ADD ] + Inline Quantity UX) */}
        {variantSelectorProduct && (() => {
          const configuredItems = Object.entries(variantConfigs)
            .filter(([, cfg]) => cfg.isOpen && cfg.quantity > 0 && !cfg.committed)
            .map(([vid, cfg]) => {
              const v = variantSelectorProduct.variants.find((item) => item.id === vid);
              return v ? { variant: v, quantity: cfg.quantity } : null;
            })
            .filter((item): item is { variant: HydratedProductVariant; quantity: number } => item !== null);

          const totalConfiguredUnits = configuredItems.reduce((acc, i) => acc + i.quantity, 0);
          const totalConfiguredSubtotal = configuredItems.reduce((acc, i) => acc + (i.variant.selling_price * i.quantity), 0);

          return (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full shadow-sm border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                      <span>{variantSelectorProduct.brand.name}</span>
                      <span>•</span>
                      <span>{variantSelectorProduct.category.name}</span>
                    </div>
                    <h3 className="font-semibold text-sm text-slate-900 font-heading mt-0.5">
                      {variantSelectorProduct.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVariantSelectorProduct(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Subtitle / Instructions */}
                <div className="text-[11px] text-slate-500 font-medium">
                  Configure pack sizes individually. You can configure multiple variants before adding to the sale.
                </div>

                {/* Variant list (scrollable) */}
                <div className="space-y-2.5 overflow-y-auto pr-1 flex-1 py-1">
                  {variantSelectorProduct.variants.map((v: HydratedProductVariant) => {
                    const isProductSoldOut = variantSelectorProduct.availability === 'SOLD_OUT';
                    const onHand = v.inventory?.on_hand_qty || 0;
                    const inCart = posCart.find((i) => i.variant.id === v.id)?.quantity || 0;
                    const isOutOfStock = isProductSoldOut || onHand <= 0;
                    const availableRemaining = Math.max(0, onHand - inCart);
                    const cfg = variantConfigs[v.id];
                    const isOpen = Boolean(cfg?.isOpen);
                    const qty = cfg?.quantity || 0;
                    const isConfigured = isOpen && qty > 0;
                    const lineTotal = v.selling_price * qty;
                    const packLabel = formatVariantPackLabel(v, variantSelectorProduct.category);

                    return (
                      <div
                        key={v.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
 isOutOfStock
 ? 'border-slate-200 bg-slate-50 opacity-60'
 : isConfigured
 ? 'border-amber-500 bg-amber-50/40 shadow-2xs ring-1 ring-amber-500/20'
 : 'border-slate-200 hover:border-slate-300 bg-white'
 }`}
                      >
                        {/* Variant Info Row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-slate-900 block font-heading tabular-nums">
                                {packLabel}
                              </span>
                              {v.variant_name && v.variant_name !== packLabel && (
                                <span className="text-slate-500 text-[11px] font-medium truncate">
                                  ({v.variant_name})
                                </span>
                              )}
                              {inCart > 0 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">
                                  In Cart: {inCart}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                              <span>SKU: {v.sku}</span>
                              {v.barcode && <span>• Barcode: {v.barcode}</span>}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-semibold text-sm text-slate-900 font-heading block tabular-nums">
                              ₹{v.selling_price.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`text-[10px] font-bold tabular-nums block ${
 isOutOfStock
 ? 'text-rose-600'
 : onHand <= (v.min_stock_alert || 5)
 ? 'text-amber-600'
 : 'text-emerald-700'
 }`}
                            >
                              {isOutOfStock ? (isProductSoldOut ? 'Sold Out' : 'Out of stock') : `${onHand} in stock`}
                            </span>
                          </div>
                        </div>

                        {/* Action Row: Replaces + ADD with Stepper in-place */}
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                          <div>
                            {isConfigured ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Line Total:</span>
                                <span className="text-xs font-semibold text-slate-900 font-heading tabular-nums">
                                  ₹{lineTotal.toLocaleString('en-IN')}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 tabular-nums">
                                {isOutOfStock ? 'Unavailable' : `${availableRemaining} available to add`}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-end">
                            {isConfigured ? (
                              <div className="inline-flex items-center border border-amber-600/40 rounded-xl bg-white shadow-2xs overflow-hidden h-7.5 animate-in fade-in duration-100">
                                <button
                                  type="button"
                                  onClick={() => handleDecrementVariant(v.id)}
                                  aria-label={`Decrease ${v.variant_name} quantity`}
                                  className="w-7 h-7.5 flex items-center justify-center text-slate-600 hover:text-amber-700 hover:bg-amber-50 active:bg-amber-100 cursor-pointer transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  value={qty}
                                  onChange={(e) => handleQuantityInputChange(v.id, e.target.value, availableRemaining)}
                                  onBlur={() => handleQuantityInputBlur(v.id)}
                                  aria-label={`${v.variant_name} quantity`}
                                  className="w-10 text-center font-bold text-xs text-slate-900 font-heading focus:outline-hidden focus:bg-amber-50/50 tabular-nums py-0.5"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleIncrementVariant(v, availableRemaining)}
                                  disabled={qty >= availableRemaining}
                                  aria-label={`Increase ${v.variant_name} quantity`}
                                  className="w-7 h-7.5 flex items-center justify-center text-slate-600 hover:text-amber-700 hover:bg-amber-50 active:bg-amber-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isOutOfStock || availableRemaining <= 0}
                                onClick={() => handleAddVariant(v)}
                                className="px-4 py-1.5 rounded-xl border border-amber-600/40 text-amber-700 hover:bg-amber-50 hover:border-amber-600 font-bold text-xs shadow-2xs flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>ADD</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Modal Summary & Bulk Commit Action */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 block">
                      {configuredItems.length} variant{configuredItems.length !== 1 ? 's' : ''} configured ({totalConfiguredUnits} units)
                    </span>
                    <span className="text-sm font-semibold text-slate-900 font-heading tabular-nums">
                      Subtotal: ₹{totalConfiguredSubtotal.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVariantSelectorProduct(null)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={configuredItems.length === 0}
                      onClick={handleCommitAllConfigured}
                      className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs disabled:opacity-40 cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Selected to Sale</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Right Side: Active Register & Checkout Terminal (5 cols) */}
        <div className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4 flex flex-col ${mobileActiveView === 'catalog' ? 'hidden lg:flex' : 'flex'}`}>
          {/* Customer Lookup & Ledger Badging */}
          <div className="space-y-1.5">
            <label className="font-bold text-xs text-slate-700 flex justify-between items-center">
              <span>Customer Account:</span>
              <span className="text-[10px] text-slate-500">Walk-in or B2B Ledger</span>
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="">Counter Walk-in Retail Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name || c.full_name} — (Due: ₹{c.outstanding_balance.toLocaleString('en-IN')})
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] flex justify-between items-center text-slate-800">
                <div>
                  <span className="font-bold block">
                    {selectedCustomer.business_name || selectedCustomer.full_name}
                  </span>
                  <span className="text-slate-500 text-[10px]">Tier: {enumLabel(selectedCustomer.customer_tier)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 text-[10px] block">Credit Outstanding:</span>
                  <span className="font-semibold text-rose-700">
                    ₹{selectedCustomer.outstanding_balance.toLocaleString('en-IN')} / Limit: ₹{selectedCustomer.credit_limit.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Active Cart Line Items Table */}
          <div className="space-y-2 flex-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-700">
                Register Items ({posCart.length})
              </span>
              {posCart.length > 0 && (
                <button
                  onClick={() => setPosCart([])}
                  className="text-[11px] text-rose-600 hover:underline font-semibold"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto border border-slate-200 rounded-xl">
              {posCart.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Scan barcode gun or tap items from the grid.
                </div>
              ) : (
                posCart.map((item) => {
                  const lineTotal = item.quantity * item.unit_price;
                  const onHand = item.variant.inventory?.on_hand_qty || 999;
                  return (
                    <div key={item.variant.id} className="p-3 text-xs bg-white space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h5 className="font-bold text-slate-900 truncate">
                            {item.variant.product.name}
                          </h5>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <span className="font-semibold text-amber-800 tabular-nums">
                              {formatVariantPackLabel(item.variant, (item.variant.product as any)?.category)}
                            </span>
                            {item.variant.variant_name && item.variant.variant_name !== formatVariantPackLabel(item.variant, (item.variant.product as any)?.category) && (
                              <span className="text-slate-400 text-[10px]">({item.variant.variant_name})</span>
                            )}
                            <span>•</span>
                            <span className="font-mono text-[10px] text-slate-400">SKU: {item.variant.sku}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateCartItemQuantity(item.variant.id, 0)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove from cart"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-50">
                        {/* Independent Quantity Control */}
                        <QuantityInput
                          value={item.quantity}
                          onChange={(qty) => updateCartItemQuantity(item.variant.id, qty)}
                          min={1}
                          max={onHand}
                          size="sm"
                          ariaLabel={`${item.variant.variant_name} quantity`}
                        />

                        {/* Rate / Unit Price Input */}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-semibold">Rate:</span>
                          <MoneyInput
                            value={item.unit_price}
                            onChange={(price) => updateCartItemPrice(item.variant.id, price)}
                            className="w-20"
                          />
                        </div>

                        {/* Line Total */}
                        <div className="text-right pl-1">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">Line Total</span>
                          <span className="font-semibold text-xs text-slate-900 font-heading tabular-nums">
                            ₹{lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Discounts & Totals */}
          <div className="space-y-2 pt-2 border-t border-slate-200 text-xs">
            <div className="flex justify-between items-center text-slate-600">
              <span>Subtotal:</span>
              <span className="font-bold text-slate-900">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>

            <div className="flex justify-between items-center text-slate-600">
              <span>Special Discount (₹):</span>
              <MoneyInput
                value={discountAmount}
                onChange={setDiscountAmount}
                className="w-24"
                ariaLabel="Special discount"
              />
            </div>

            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
              <span className="font-semibold text-slate-900 text-sm">TOTAL AMOUNT:</span>
              <span className="text-2xl font-semibold text-amber-800 font-heading">
                ₹{totalAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5 pt-1">
            <span className="font-bold text-xs text-slate-700 block">Payment Tender:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`py-3 px-2 rounded-xl border text-center text-xs font-bold transition-all min-h-[44px] cursor-pointer touch-target ${
 paymentMethod === 'CASH'
 ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs ring-1 ring-amber-500/20'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                Cash
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`py-3 px-2 rounded-xl border text-center text-xs font-bold transition-all min-h-[44px] cursor-pointer touch-target ${
 paymentMethod === 'UPI'
 ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs ring-1 ring-amber-500/20'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                UPI QR
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('CARD')}
                className={`py-3 px-2 rounded-xl border text-center text-xs font-bold transition-all min-h-[44px] cursor-pointer touch-target ${
 paymentMethod === 'CARD'
 ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs ring-1 ring-amber-500/20'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                Card
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('CREDIT_ACCOUNT')}
                className={`py-3 px-2 rounded-xl border text-center text-xs font-bold transition-all min-h-[44px] cursor-pointer touch-target ${
 paymentMethod === 'CREDIT_ACCOUNT'
 ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-2xs ring-1 ring-amber-500/20'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                B2B Credit
              </button>
            </div>
          </div>

          {/* Cash Tender Calculation (if cash selected) */}
          {paymentMethod === 'CASH' && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700">Cash Received (₹):</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={String(totalAmount)}
                  className="w-28 bg-white border border-slate-300 rounded px-2 py-1 text-right font-bold text-sm"
                />
              </div>
              {cashNum > 0 && (
                <div className="flex justify-between items-center font-bold text-emerald-800 pt-1">
                  <span>Change to Return:</span>
                  <span className="text-sm">₹{changeDue.toLocaleString('en-IN')}</span>
                </div>
              )}
            </div>
          )}

          {/* Complete Transaction Button */}
          <button
            type="button"
            onClick={handleCompleteSale}
            disabled={posCart.length === 0}
            className={`w-full py-3.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all min-h-[48px] cursor-pointer ${
 posCart.length === 0
 ? 'bg-slate-300 cursor-not-allowed'
 : 'bg-amber-600 hover:bg-amber-700 '
 }`}
          >
            
            <span>Complete Sale &amp; Print Thermal Slip</span>
          </button>
        </div>
      </div>

      {/* Sticky Mobile Floating Cart Bar */}
      {mobileActiveView === 'catalog' && posCart.length > 0 && (
        <div className="fixed bottom-3 left-3 right-3 z-30 lg:hidden bg-slate-900 text-white p-3.5 rounded-2xl shadow-sm border border-slate-800 flex items-center justify-between animate-in slide-in-from-bottom duration-200">
          <div>
            <span className="text-[10px] text-slate-400 block font-semibold">Active Register:</span>
            <div className="font-semibold text-sm flex items-center gap-1.5">
              <span className="tabular-nums font-heading text-amber-400">₹{totalAmount.toLocaleString('en-IN')}</span>
              <span className="text-slate-400 text-xs">({posCart.length} {posCart.length === 1 ? 'item' : 'items'})</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileActiveView('cart')}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer min-h-[40px]"
          >
            <span>Review Register</span>
            
          </button>
        </div>
      )}
    </div>
  );
};
