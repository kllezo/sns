import React, { useState } from 'react';
import { useCart } from '../../context/CartContext';
import { db } from '../../services/db';
import { transactionEngine } from '../../services/transactionEngine';
import { Sale, PaymentMethod } from '../../types/database';
import { X } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderSuccess: (sale: Sale) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  onOrderSuccess,
}) => {
  const { items, subtotal, clearCart } = useCart();
  const customers = db.getCustomers();

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  const [deliveryType, setDeliveryType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine, setAddressLine] = useState('Door 12-4, Market Yard, KPHB');
  const [pincode, setPincode] = useState('500072');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      // 1. Prepare checkout line items
      const lineItems = items.map((i) => {
        const isWholesaleTier = i.quantity >= 10;
        const effectivePrice = isWholesaleTier
          ? i.variant.wholesale_price
          : i.variant.selling_price;
        return {
          variant_id: i.variant.id,
          quantity: i.quantity,
          unit_price: effectivePrice,
          unit_mrp: i.variant.mrp,
        };
      });

      // 2. Process transaction through the Unified Transaction Engine
      const sale = transactionEngine.processSale({
        channel: 'ONLINE',
        items: lineItems,
        payment_method: paymentMethod,
        customer_id: selectedCustomer ? selectedCustomer.id : undefined,
        notes,
      });

      // 3. Clear cart and notify parent
      clearCart();
      setIsSubmitting(false);
      onOrderSuccess(sale);
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMessage(err.message || 'Failed to complete order.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-sm max-w-xl w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              SNS
            </div>
            <div>
              <h3 className="font-bold text-base">Wholesale Order Checkout</h3>
              <p className="text-xs text-slate-400">Direct Mill Supply & Invoice Billing</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmitOrder} className="p-6 space-y-5 text-xs text-slate-800">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2">
              
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Account Selection: B2B Wholesale vs Retail Walk-in */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 flex justify-between items-center">
              <span>Ordering Account (B2B Wholesale / Retail):</span>
              <span className="text-amber-700 font-normal">Registered Wholesale Partner</span>
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name || c.full_name} — (Tier: {enumLabel(c.customer_tier)}, Credit Limit: ₹{c.credit_limit.toLocaleString('en-IN')})
                </option>
              ))}
            </select>
          </div>

          {/* Credit balance display if B2B account */}
          {selectedCustomer && (
            <div className="p-3 bg-amber-50/60 border border-amber-200/70 rounded-xl flex justify-between items-center text-xs">
              <div>
                <span className="font-bold text-slate-800">
                  {selectedCustomer.business_name || selectedCustomer.full_name}
                </span>
                <span className="block text-[11px] text-slate-500">
                  GSTIN: {selectedCustomer.gstin || 'Unregistered'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-500 block">Current Balance:</span>
                <span className="font-semibold text-slate-900">
                  ₹{selectedCustomer.outstanding_balance.toLocaleString('en-IN')} / Limit: ₹{selectedCustomer.credit_limit.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {/* Fulfillment Type */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700">Fulfillment Method:</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryType('DELIVERY')}
                className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
 deliveryType === 'DELIVERY'
 ? 'border-amber-600 bg-amber-50/50 text-amber-900'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                
                <div>
                  <span className="font-bold block">Wholesale Delivery</span>
                  <span className="text-[10px] text-slate-500">
                    Dispatched from Nizamabad Depot
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryType('PICKUP')}
                className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
 deliveryType === 'PICKUP'
 ? 'border-amber-600 bg-amber-50/50 text-amber-900'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                
                <div>
                  <span className="font-bold block">Mill Depot Pickup</span>
                  <span className="text-[10px] text-slate-500">
                    Bodhan Road Mill Gate No. 2
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Delivery Address fields (if delivery) */}
          {deliveryType === 'DELIVERY' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="font-bold text-slate-700">Delivery Address:</label>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="Street / Market Yard / Shop No."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Pincode:</label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="500072"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  required
                />
              </div>
            </div>
          )}

          {/* Payment Method */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700">Payment Option:</label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition-all ${
 paymentMethod === 'UPI'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                
                <span className="text-[11px]">UPI / Razorpay</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition-all ${
 paymentMethod === 'CASH'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                
                <span className="text-[11px]">Cash on Delivery</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('CREDIT_ACCOUNT')}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition-all ${
 paymentMethod === 'CREDIT_ACCOUNT'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
 }`}
              >
                
                <span className="text-[11px]">B2B Credit Ledger</span>
              </button>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700">Special Instructions / Transport Note:</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Unload at godown back door, dispatch before 11 AM"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          {/* Summary & Submit */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-slate-500 block text-[11px]">Total Payable:</span>
              <span className="text-lg font-semibold text-slate-900 font-heading">
                ₹{subtotal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-slate-300 text-slate-700 font-medium rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-sm transition-all flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    
                    <span>Confirm Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
