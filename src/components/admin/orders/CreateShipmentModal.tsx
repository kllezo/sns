import React, { useState, useEffect } from 'react';
import {
  HydratedOrder,
  ShipmentPackage,
  ShippingRateQuote,
  Shipment,
} from '../../../types/database';
import { shippingService } from '../../../services/shipping/shippingService';
import { transactionEngine } from '../../../services/transactionEngine';
import { db } from '../../../services/db';
import { X, Package, Plus, Trash2, ChevronRight, ArrowLeft } from 'lucide-react';

interface CreateShipmentModalProps {
  order: HydratedOrder;
  isOpen: boolean;
  onClose: () => void;
  onShipmentCreated?: (shipment: Shipment, awb: string) => void;
  onNotify?: (msg: string) => void;
  onOpenLabelModal?: () => void;
}

export const CreateShipmentModal: React.FC<CreateShipmentModalProps> = ({
  order,
  isOpen,
  onClose,
  onShipmentCreated,
  onNotify,
  onOpenLabelModal,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1); // 1: Package, 2: Partner, 3: Confirm, 4: Success
  const [packages, setPackages] = useState<ShipmentPackage[]>([]);
  const [quoteRates, setQuoteRates] = useState<ShippingRateQuote[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<ShippingRateQuote | null>(null);
  const [isLoadingQuotes, setIsLoadingQuotes] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdAwb, setCreatedAwb] = useState<string>('');
  const [createdShipment, setCreatedShipment] = useState<Shipment | null>(null);

  const shippingSettings = db.getShippingSettings();

  // Initialize packages and estimated weight on open
  useEffect(() => {
    if (isOpen && order) {
      setStep(1);
      setErrorMsg(null);
      setCreatedAwb('');
      setCreatedShipment(null);

      const estimatedWeight = shippingService.calculateEstimatedPackageWeight(order.items);
      setPackages([
        {
          id: `pkg-${order.id}-1`,
          package_number: 1,
          weight_kg: estimatedWeight,
          length_cm: 40,
          width_cm: 30,
          height_cm: 25,
        },
      ]);
      setQuoteRates([]);
      setSelectedQuote(null);
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const totalWeight = packages.reduce((sum, p) => sum + (Number(p.weight_kg) || 0), 0);
  const isCod = order.payment_method === 'CASH';

  // Package builder actions
  const handleAddPackage = () => {
    const nextNum = packages.length + 1;
    setPackages((prev) => [
      ...prev,
      {
        id: `pkg-${order.id}-${Date.now()}-${nextNum}`,
        package_number: nextNum,
        weight_kg: 5.0,
        length_cm: 35,
        width_cm: 25,
        height_cm: 20,
      },
    ]);
  };

  const handleUpdatePackage = (index: number, updates: Partial<ShipmentPackage>) => {
    setPackages((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...updates };
      return copy;
    });
  };

  const handleRemovePackage = (index: number) => {
    if (packages.length <= 1) return;
    setPackages((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Step 1 -> Step 2: Fetch Rate Quotes
  const handleProceedToStep2 = async () => {
    if (totalWeight <= 0) {
      setErrorMsg('Please specify a valid package weight.');
      return;
    }
    setErrorMsg(null);
    setIsLoadingQuotes(true);
    setStep(2);

    try {
      const quotes = await shippingService.getRates({
        origin_pincode: '503001',
        destination_pincode: order.shipping_address?.pincode || '500001',
        weight_kg: totalWeight,
        package_count: packages.length,
        payment_type: isCod ? 'COD' : 'PREPAID',
        cod_amount: isCod ? order.total_amount : 0,
      });

      setQuoteRates(quotes);
      if (quotes.length > 0) {
        setSelectedQuote(quotes[0]); // default to lowest price
      }
    } catch {
      setErrorMsg('Unable to retrieve live rates. Please try again.');
    } finally {
      setIsLoadingQuotes(false);
    }
  };

  // Step 2 -> Step 3
  const handleProceedToStep3 = () => {
    if (!selectedQuote) {
      setErrorMsg('Please select a shipping partner to proceed.');
      return;
    }
    setErrorMsg(null);
    setStep(3);
  };

  // Step 3: Create Shipment
  const handleConfirmCreateShipment = async () => {
    if (!selectedQuote) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const result = await transactionEngine.createOrderShipment({
        orderId: order.id,
        courier_id: selectedQuote.courier_id,
        courier_name: selectedQuote.courier_name,
        provider: selectedQuote.provider,
        packages,
        total_weight_kg: totalWeight,
        shipping_cost: selectedQuote.rate,
        pickup_location: shippingSettings.pickup_locations[0]?.name || 'SNS Central Mill & Warehouse',
        actor: 'Logistics Admin',
      });

      setCreatedAwb(result.shipment.awb);
      setCreatedShipment(result.shipment);
      setStep(4);
      onShipmentCreated?.(result.shipment, result.shipment.awb);
      onNotify?.(`Shipment manifested! AWB: ${result.shipment.awb} allocated.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create shipment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pickup scheduling helper on success
  const handleSchedulePickup = async () => {
    if (!createdShipment) return;
    try {
      const res = await transactionEngine.scheduleShipmentPickup({
        shipmentId: createdShipment.id,
        actor: 'Logistics Admin',
      });
      onNotify?.(`Carrier pickup scheduled! Manifest #${res.manifestNumber} generated.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Pickup scheduling failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-sm border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* MODAL HEADER */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                Shipping Logistics
              </span>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-xs font-bold text-slate-700">
                {order.order_number}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 font-heading">
              {step === 4 ? 'Shipment Created' : 'Create Carrier Shipment'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP PROGRESS INDICATOR (Steps 1 to 3) */}
        {step !== 4 && (
          <div className="px-6 py-3 bg-white border-b border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <div className={`flex items-center gap-2 font-bold ${step >= 1 ? 'text-amber-600' : 'text-slate-400'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
 step >= 1 ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-500'
 }`}>
                  1
                </span>
                <span>Package</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />

              <div className={`flex items-center gap-2 font-bold ${step >= 2 ? 'text-amber-600' : 'text-slate-400'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
 step >= 2 ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-500'
 }`}>
                  2
                </span>
                <span>Delivery Partner</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />

              <div className={`flex items-center gap-2 font-bold ${step >= 3 ? 'text-amber-600' : 'text-slate-400'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
 step >= 3 ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-500'
 }`}>
                  3
                </span>
                <span>Confirm</span>
              </div>
            </div>
          </div>
        )}

        {/* ERROR NOTIFICATION */}
        {errorMsg && (
          <div className="mx-4 mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800">
            
            <span>{errorMsg}</span>
          </div>
        )}

        {/* MODAL BODY */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* ──────────────── STEP 1: PACKAGE ──────────────── */}
          {step === 1 && (
            <div className="space-y-4 text-xs">
              {/* Auto weight suggestion prompt */}
              <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  
                  <div>
                    <span className="font-bold text-slate-900 block">Suggested Dead Weight</span>
                    <span className="text-[11px] text-slate-500">
                      Calculated from {order.items.length} ordered line item(s) pack specs.
                    </span>
                  </div>
                </div>
                <span className="font-semibold text-sm font-mono text-amber-900">
                  {totalWeight.toFixed(1)} kg
                </span>
              </div>

              {/* Package list */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Consignment Packages ({packages.length})</label>
                  <button
                    type="button"
                    onClick={handleAddPackage}
                    className="text-amber-600 hover:text-amber-700 font-bold flex items-center gap-1 cursor-pointer text-[11px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Box</span>
                  </button>
                </div>

                {packages.map((pkg, idx) => (
                  <div key={pkg.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[11px]">
                        Box #{idx + 1}
                      </span>
                      {packages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePackage(idx)}
                          className="text-rose-600 hover:text-rose-800 text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-0.5">Weight (kg)</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={pkg.weight_kg}
                          onChange={(e) => handleUpdatePackage(idx, { weight_kg: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-900 text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-0.5">Length (cm)</span>
                        <input
                          type="number"
                          value={pkg.length_cm}
                          onChange={(e) => handleUpdatePackage(idx, { length_cm: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-0.5">Width (cm)</span>
                        <input
                          type="number"
                          value={pkg.width_cm}
                          onChange={(e) => handleUpdatePackage(idx, { width_cm: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-0.5">Height (cm)</span>
                        <input
                          type="number"
                          value={pkg.height_cm}
                          onChange={(e) => handleUpdatePackage(idx, { height_cm: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Destination preview */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 block tracking-wider">
                  Ship To Destination
                </span>
                <p className="font-bold text-slate-800">
                  {order.customer.full_name} ({order.customer.phone})
                </p>
                <p className="text-slate-600 text-[11px]">
                  {order.shipping_address?.address_line}, {order.shipping_address?.city} — PIN{' '}
                  <strong className="font-mono text-slate-900">{order.shipping_address?.pincode || '500001'}</strong>
                </p>
              </div>
            </div>
          )}

          {/* ──────────────── STEP 2: DELIVERY PARTNER ──────────────── */}
          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Select Delivery Partner</h3>
                  <span className="text-slate-500 text-[11px]">
                    Rates calculated for {totalWeight} kg consignment to PIN {order.shipping_address?.pincode}
                  </span>
                </div>

                {/* Gateway mode tag */}
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
 shippingSettings.is_mock_mode ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
 }`}>
                  {shippingSettings.is_mock_mode ? 'Demo / Sandbox Mode' : 'Production Gateway'}
                </span>
              </div>

              {isLoadingQuotes ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-slate-500 font-medium">Fetching real carrier rates & serviceability...</p>
                </div>
              ) : quoteRates.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  
                  <p className="font-bold text-slate-700">No carrier quotes returned for this pincode</p>
                  <p className="text-[11px] text-slate-500">
                    Verify destination PIN code or use internal dispatch.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {quoteRates.map((quote) => {
                    const isSelected = selectedQuote?.courier_id === quote.courier_id;
                    return (
                      <div
                        key={quote.courier_id}
                        onClick={() => setSelectedQuote(quote)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
 isSelected
 ? 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-500/30'
 : 'border-slate-200 bg-white hover:border-slate-300'
 }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs">
                              {quote.courier_name}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 text-slate-700 uppercase">
                              {quote.provider}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-500">
                            <span>Est. delivery: {quote.estimated_days} day(s)</span>
                            <span>•</span>
                            <span className={quote.cod_available ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                              {quote.cod_available ? 'COD Supported' : 'Prepaid Only'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-sm font-semibold font-heading text-slate-900 block tabular-nums">
                            ₹{quote.rate}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            Standard Surface
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ──────────────── STEP 3: CONFIRM ──────────────── */}
          {step === 3 && selectedQuote && (
            <div className="space-y-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500">
                  Consignment Confirmation Summary
                </h3>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Selected Carrier</span>
                    <span className="font-bold text-slate-900 block">{selectedQuote.courier_name}</span>
                    <span className="text-[10px] text-slate-500 uppercase">{selectedQuote.provider}</span>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Shipping Charge</span>
                    <span className="text-base font-semibold font-heading text-amber-600 tabular-nums">
                      ₹{selectedQuote.rate}
                    </span>
                    <span className="text-[10px] text-slate-500 block">Est. {selectedQuote.estimated_days} days</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Consignment Package</span>
                    <span className="font-medium text-slate-800">
                      {packages.length} box(es) • {totalWeight} kg
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Payment Mode</span>
                    <span className="font-bold text-slate-800">
                      {isCod ? `COD (₹${order.total_amount.toLocaleString('en-IN')})` : 'PREPAID'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Destination Address</span>
                  <p className="text-slate-800 font-medium text-[11px] mt-0.5">
                    {order.customer.full_name} • {order.customer.phone}
                    <br />
                    {order.shipping_address?.address_line}, {order.shipping_address?.city} — {order.shipping_address?.pincode}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ──────────────── STEP 4: SUCCESS ──────────────── */}
          {step === 4 && (
            <div className="py-6 text-center space-y-4">
              

              <div>
                <h3 className="text-base font-semibold text-slate-900 font-heading">
                  Shipment Created Successfully!
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Air Waybill allocated and carrier consignment registered.
                </p>
              </div>

              {createdAwb && (
                <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl inline-block max-w-xs w-full text-center">
                  <span className="text-[10px] font-bold uppercase text-amber-800 tracking-wider block">
                    Assigned AWB Number
                  </span>
                  <span className="text-base font-mono font-semibold text-slate-900 tracking-wider">
                    {createdAwb}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {onOpenLabelModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLabelModal();
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    
                    <span>Print 4×6 Label</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSchedulePickup}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  
                  <span>Schedule Pickup</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        {step !== 4 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/70">
            {step === 1 ? (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as any) : 1))}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {step === 1 && (
              <button
                type="button"
                onClick={handleProceedToStep2}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <span>Select Partner</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                onClick={handleProceedToStep3}
                disabled={!selectedQuote || isLoadingQuotes}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-40"
              >
                <span>Confirm Consignment</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                onClick={handleConfirmCreateShipment}
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Manifesting...</span>
                  </>
                ) : (
                  <>
                    
                    <span>Create Shipment</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
