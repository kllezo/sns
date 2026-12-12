import { db } from '../../services/db';
import React, { useState } from 'react';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { transactionEngine } from '../../services/transactionEngine';
import { PaymentMethod, Sale } from '../../types/database';
import { CreditCard, Banknote } from 'lucide-react';
import { formatVariantPackLabel } from '../../utils/formatters';

export const CheckoutPage: React.FC = () => {
  const { items, subtotal, totalMrp, totalSavings, clearCart } = useCart();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [pincode, setPincode] = useState('500072');
  const [deliverySlot, setDeliverySlot] = useState('Tomorrow Morning (7:00 AM – 11:00 AM)');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  const deliveryFee = subtotal >= 499 ? 0 : 49;
  const finalTotal = subtotal + deliveryFee;

  if (completedSale) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-6">
        

        <div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 uppercase tracking-wider">
            Order Placed Successfully
          </span>
          <h1 className="text-3xl font-semibold text-slate-900 mt-2 font-heading">
            Thank You for Your Order!
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Order Invoice ID: <strong className="text-slate-800">{completedSale.sale_number}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-left space-y-3 text-xs text-slate-700 shadow-xs">
          <div className="flex justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500">Delivery Address:</span>
            <span className="font-semibold text-slate-900 text-right">{addressLine || 'Home Address'}, {city} - {pincode}</span>
          </div>
          <div className="flex justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500">Estimated Delivery:</span>
            <span className="font-semibold text-emerald-700">{deliverySlot}</span>
          </div>
          <div className="flex justify-between pb-2 border-b border-slate-100">
            <span className="text-slate-500">Payment Mode:</span>
            <span className="font-semibold text-slate-900">{paymentMethod === 'CASH' ? 'Cash on Delivery (COD)' : paymentMethod}</span>
          </div>
          <div className="flex justify-between pt-1 text-sm font-semibold text-slate-900">
            <span>Amount Paid:</span>
            <span className="text-amber-800 font-heading">₹{completedSale.total_amount.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => navigate('/orders')}
            className="px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl shadow-sm transition-all cursor-pointer"
          >
            Track in My Orders
          </button>
          <button
            onClick={() => navigate('/groceries')}
            className="px-6 py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-2xl shadow-sm transition-all cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Your Cart is Empty</h2>
        <p className="text-xs text-slate-500">Add products to your cart before proceeding to checkout.</p>
        <button
          onClick={() => navigate('/groceries')}
          className="px-5 py-2.5 bg-amber-600 text-white rounded-xl text-xs font-bold"
        >
          Browse Groceries
        </button>
      </div>
    );
  }

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim() || !phone.trim() || !addressLine.trim() || !pincode.trim()) {
      setErrorMessage('Please fill in your full name, phone number, address, and pincode.');
      return;
    }

    setIsSubmitting(true);

    try {
      const lineItems = items.map((i) => ({
        variant_id: i.variant.id,
        quantity: i.quantity,
        unit_price: i.variant.selling_price,
        unit_mrp: i.variant.mrp,
      }));

      // Link the order to a customer record (matched by phone) so it shows up in Orders and Customers.
      const digits = phone.replace(/\D/g, '').slice(-10);
      const existing = db.getCustomers().find((c) => c.phone.replace(/\D/g, '').slice(-10) === digits);
      const customer =
        existing ??
        db.addCustomer({
          full_name: fullName.trim(),
          phone: phone.trim(),
          address: `${addressLine}, ${city} - ${pincode}`,
          customer_tier: 'STANDARD',
          credit_limit: 0,
          is_active: true,
        });

      const sale = transactionEngine.processSale({
        channel: 'ONLINE',
        customer_id: customer.id,
        items: lineItems,
        payment_method: paymentMethod,
        notes: `Customer: ${fullName}, Phone: ${phone}, Address: ${addressLine}, ${city} - ${pincode}, Slot: ${deliverySlot}`,
      });

      clearCart();
      setIsSubmitting(false);
      setCompletedSale(sale);
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMessage(err.message || 'Failed to place order. Please check stock or try again.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight font-heading">
          Checkout
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Where should we deliver, and how would you like to pay?
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs flex items-center gap-2">
          
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form: Customer Details & Delivery (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Contact & Address */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              
              <h2 className="font-semibold text-sm text-slate-900 font-heading">
                1. Delivery Details
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Phone Number (10 Digits) *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  placeholder="+91 98490 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white transition-all text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">
                  Complete Street Address / Flat No *
                </label>
                <input
                  type="text"
                  autoComplete="street-address"
                  required
                  placeholder="e.g. Flat 402, Sai Residency, Main Road"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white transition-all text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  City *
                </label>
                <input
                  type="text"
                  autoComplete="address-level2"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white transition-all text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Pincode *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="postal-code"
                  required
                  placeholder="500072"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-amber-500 focus:bg-white transition-all text-xs"
                />
              </div>
            </div>
          </div>

          {/* 2. Delivery Time Slot */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              
              <h2 className="font-semibold text-sm text-slate-900 font-heading">
                2. Select Delivery Slot
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                'Today Evening (5:00 PM – 9:00 PM)',
                'Tomorrow Morning (7:00 AM – 11:00 AM)',
                'Tomorrow Evening (5:00 PM – 9:00 PM)',
              ].map((slot) => (
                <label
                  key={slot}
                  className={`p-3.5 rounded-2xl border cursor-pointer flex items-center gap-2.5 transition-all ${
 deliverySlot === slot
 ? 'border-amber-600 bg-amber-50/80 text-amber-950 font-bold shadow-xs'
 : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
 }`}
                >
                  <input
                    type="radio"
                    name="deliverySlot"
                    checked={deliverySlot === slot}
                    onChange={() => setDeliverySlot(slot)}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  <span>{slot}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 3. Payment Method */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              
              <h2 className="font-semibold text-sm text-slate-900 font-heading">
                3. Choose Payment Method
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { id: 'UPI', label: 'UPI / Google Pay / PhonePe', icon: CreditCard },
                { id: 'CARD', label: 'Credit / Debit Card', icon: CreditCard },
                { id: 'CASH', label: 'Cash on Delivery (COD)', icon: Banknote },
              ].map((m) => {
                const Icon = m.icon;
                const isSelected = paymentMethod === m.id;
                return (
                  <label
                    key={m.id}
                    className={`p-4 rounded-2xl border cursor-pointer flex flex-col justify-between h-28 transition-all ${
 isSelected
 ? 'border-amber-600 bg-amber-50 text-amber-950 font-bold shadow-xs'
 : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
 }`}
                  >
                    <div className="flex justify-between items-start">
                      <Icon className={`w-5 h-5 ${isSelected ? 'text-amber-700' : 'text-slate-400'}`} />
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={isSelected}
                        onChange={() => setPaymentMethod(m.id as any)}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                    </div>
                    <span className="text-xs leading-snug">{m.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Summary: Order Items & Place Button (5 cols) */}
        <div className="lg:col-span-5 space-y-4 sticky top-24">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-semibold text-base text-slate-900 font-heading">
                Order Review
              </h2>
              <span className="text-xs text-slate-500 font-semibold">{items.length} {items.length === 1 ? 'item' : 'items'}</span>
            </div>

            {/* Compact items list */}
            <div className="max-h-60 overflow-y-auto space-y-3 pr-1 divide-y divide-slate-100 text-xs">
              {items.map(({ variant, quantity }) => (
                <div key={variant.id} className="pt-2 first:pt-0 flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{variant.product.name}</p>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">{formatVariantPackLabel(variant, (variant.product as any)?.category)}</span>
                      {variant.variant_name && variant.variant_name !== formatVariantPackLabel(variant, (variant.product as any)?.category) && (
                        <span className="text-slate-400 ml-1">({variant.variant_name})</span>
                      )}
                      <span className="text-slate-400 mx-1.5">•</span>
                      <span>Quantity: {quantity}</span>
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900 shrink-0">
                    ₹{(variant.selling_price * quantity).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Total MRP:</span>
                <span className="line-through">₹{totalMrp.toLocaleString('en-IN')}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Total Discount Savings:</span>
                  <span>-₹{totalSavings.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery:</span>
                <span className={deliveryFee === 0 ? 'text-emerald-700 font-bold' : 'text-slate-800 font-semibold'}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-200">
                <span>Final Payable:</span>
                <span className="text-amber-800 font-heading">₹{finalTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <span>Confirming Order...</span>
              ) : (
                <>
                  <span>Place Order • ₹{finalTotal.toLocaleString('en-IN')}</span>
                  
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              
              <span>Pay on delivery or online · GST invoice included</span>
            </div>
          </div>
        </div>

        {/* Sticky Mobile Checkout Bar (Visible on mobile viewports above bottom nav) */}
        <div className="fixed bottom-14 left-0 right-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3 border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] lg:hidden flex items-center justify-between gap-3 animate-in slide-in-from-bottom duration-200">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">Total Amount:</span>
            <span className="text-base font-semibold text-slate-900 font-heading tabular-nums block">
              ₹{finalTotal.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Placing Order...</span>
            ) : (
              <>
                <span>Place Order</span>
                
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
