import React, { useState, useMemo, useEffect } from 'react';
import { db } from '../../services/db';
import { useRouter } from '../../context/RouterContext';
import { transactionEngine } from '../../services/transactionEngine';
import {
  Supplier,
  HydratedProductVariant,
  HydratedPurchase,
  SupplierPaymentMethod,
} from '../../types/database';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { QuantityInput } from '../../components/common/QuantityInput';
import { MoneyInput } from '../../components/common/MoneyInput';
import { Plus, Phone, X, Search, Trash2, Check } from 'lucide-react';

import { enumLabel } from '../../utils/formatters';
interface PurchaseCartItem {
  id: string; // unique draft item id
  variant: HydratedProductVariant;
  quantity: number; // ordered quantity
  received_quantity: number; // actually received quantity
  unit_cost: number;
  batch_number: string;
  manufacturing_date: string;
  expiry_date: string;
}

const getNowDateTimeLocal = () => new Date().toISOString().slice(0, 16);

export const ProcurementPage: React.FC = () => {
  const { path, navigate } = useRouter();

  // State subscription to db changes
  const [, setTick] = useState(0);
  const reRender = () => setTick((t) => t + 1);

  useEffect(() => {
    return db.subscribe(reRender);
  }, []);

  const suppliers = db.getSuppliers();
  const products = db.getHydratedProducts();
  const hydratedPurchases = db.getHydratedPurchases();

  const activeTab: 'PURCHASES' | 'SUPPLIERS' = path === '/admin/suppliers' ? 'SUPPLIERS' : 'PURCHASES';

  const [searchTerm, setSearchTerm] = useState('');
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState<string>('ALL');

  // Flatten all variants for the Variant Catalogue
  const allCatalogueVariants = useMemo(() => {
    const list: HydratedProductVariant[] = [];
    products.forEach((p) => {
      p.variants.forEach((v) => list.push(v));
    });
    return list;
  }, [products]);

  // ==========================================
  // PURCHASE BUILDER & CART STATE (WORKFLOW)
  // ==========================================
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [purchaseStep, setPurchaseStep] = useState<'CATALOGUE' | 'REVIEW_RECEIVING'>('CATALOGUE');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [purchaseCart, setPurchaseCart] = useState<PurchaseCartItem[]>([]);
  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number>(0);
  const [purchaseNotes, setPurchaseNotes] = useState('');

  // Catalogue search & filter inside the PO Builder
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueBrandFilter, setCatalogueBrandFilter] = useState('ALL');

  // Popover / Modal state for adding a specific variant to cart
  const [activeAddingVariant, setActiveAddingVariant] = useState<HydratedProductVariant | null>(null);
  const [addingQuantity, setAddingQuantity] = useState<number>(50);
  const [addingUnitCost, setAddingUnitCost] = useState<number>(1150);

  // ==========================================
  // PARTIAL RECEIVING PENDING ITEMS MODAL
  // ==========================================
  const [isReceivePendingModalOpen, setIsReceivePendingModalOpen] = useState(false);
  const [receivingPendingPO, setReceivingPendingPO] = useState<HydratedPurchase | null>(null);
  const [pendingReceives, setPendingReceives] = useState<{
    purchase_item_id: string;
    variant_name: string;
    ordered: number;
    already_received: number;
    pending: number;
    new_receive_qty: number;
    batch_number: string;
    expiry_date: string;
  }[]>([]);

  // ==========================================
  // SUPPLIER SETTLEMENT MODAL STATE
  // ==========================================
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settleSupplier, setSettleSupplier] = useState<Supplier | null>(null);
  const [settleAmount, setSettleAmount] = useState<number>(0);
  const [settleMethod, setSettleMethod] = useState<SupplierPaymentMethod>('UPI');
  const [settleReference, setSettleReference] = useState('');
  const [settleDateTime, setSettleDateTime] = useState(getNowDateTimeLocal);
  const [settleNotes, setSettleNotes] = useState('');
  const [settleLinkedPOId, setSettleLinkedPOId] = useState('');

  // ==========================================
  // SUPPLIER AUDITED LEDGER & HISTORY DRAWER
  // ==========================================
  const [selectedLedgerSupplier, setSelectedLedgerSupplier] = useState<Supplier | null>(null);
  const [ledgerSubTab, setLedgerSubTab] = useState<'LEDGER' | 'PAYMENTS' | 'PURCHASES'>('LEDGER');

  // ==========================================
  // HISTORICAL PO DETAIL MODAL
  // ==========================================
  const [viewingPurchase, setViewingPurchase] = useState<HydratedPurchase | null>(null);

  // ==========================================
  // NEW SUPPLIER MODAL STATE
  // ==========================================
  const [isNewSupplierModalOpen, setIsNewSupplierModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [creditPeriodDays, setCreditPeriodDays] = useState(15);

  // Safe Delete / Archive Modal
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    supplierId: string;
    supplierName: string;
    hasDependencies: boolean;
    reasons: string[];
  }>({
    isOpen: false,
    supplierId: '',
    supplierName: '',
    hasDependencies: false,
    reasons: [],
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filtered variants in the Variant Catalogue
  const filteredCatalogueVariants = useMemo(() => {
    return allCatalogueVariants.filter((variant) => {
      if (catalogueBrandFilter !== 'ALL' && variant.brand?.name !== catalogueBrandFilter) {
        return false;
      }
      if (catalogueSearch.trim()) {
        const q = catalogueSearch.toLowerCase();
        const matchTitle = variant.product?.name?.toLowerCase().includes(q);
        const matchVariant = variant.variant_name?.toLowerCase().includes(q);
        const matchSku = variant.sku?.toLowerCase().includes(q);
        const matchBrand = variant.brand?.name?.toLowerCase().includes(q);
        if (!matchTitle && !matchVariant && !matchSku && !matchBrand) {
          return false;
        }
      }
      return true;
    });
  }, [allCatalogueVariants, catalogueSearch, catalogueBrandFilter]);

  // Unique brands in catalogue
  const brandsList = useMemo(() => {
    const set = new Set<string>();
    allCatalogueVariants.forEach((v) => {
      if (v.brand?.name) set.add(v.brand.name);
    });
    return Array.from(set);
  }, [allCatalogueVariants]);

  // Filtered Purchases list
  const filteredPurchases = useMemo(() => {
    return hydratedPurchases.filter((po) => {
      if (purchaseStatusFilter !== 'ALL' && po.status !== purchaseStatusFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchPo = po.purchase_number.toLowerCase().includes(q);
        const matchSup = po.supplier?.company_name.toLowerCase().includes(q);
        const matchItem = po.items.some((i) =>
          i.variant?.variant_name.toLowerCase().includes(q) ||
          i.variant?.sku.toLowerCase().includes(q)
        );
        if (!matchPo && !matchSup && !matchItem) return false;
      }
      return true;
    });
  }, [hydratedPurchases, purchaseStatusFilter, searchTerm]);

  // Open New Purchase Builder
  const handleOpenPurchaseBuilder = () => {
    setSelectedSupplierId(suppliers[0]?.id || '');
    setPurchaseCart([]);
    setInitialPaymentAmount(0);
    setPurchaseNotes('');
    setPurchaseStep('CATALOGUE');
    setCatalogueSearch('');
    setCatalogueBrandFilter('ALL');
    setActiveAddingVariant(null);
    setIsPurchaseModalOpen(true);
  };

  // Open Add Popover for a specific variant
  const handleOpenAddVariant = (variant: HydratedProductVariant) => {
    setActiveAddingVariant(variant);
    setAddingQuantity(50);
    setAddingUnitCost(variant.purchase_cost);
  };

  // Add configured variant into persistent purchase cart
  const handleConfirmAddToCart = () => {
    if (!activeAddingVariant || addingQuantity <= 0) return;

    // Check if variant already in cart; if so, add quantity
    const existingIndex = purchaseCart.findIndex((i) => i.variant.id === activeAddingVariant.id);
    if (existingIndex !== -1) {
      setPurchaseCart((prev) =>
        prev.map((item, idx) =>
          idx === existingIndex
            ? {
                ...item,
                quantity: item.quantity + addingQuantity,
                received_quantity: item.received_quantity + addingQuantity,
                unit_cost: addingUnitCost,
              }
            : item
        )
      );
    } else {
      const now = new Date();
      const defaultExp = new Date();
      defaultExp.setFullYear(defaultExp.getFullYear() + 2);

      const newItem: PurchaseCartItem = {
        id: `draft-${Date.now()}-${activeAddingVariant.id}`,
        variant: activeAddingVariant,
        quantity: addingQuantity,
        received_quantity: addingQuantity, // defaults to full receiving
        unit_cost: addingUnitCost,
        batch_number: `SNS-B${now.getFullYear().toString().slice(-2)}-${Math.floor(100 + Math.random() * 900)}`,
        manufacturing_date: now.toISOString().split('T')[0],
        expiry_date: defaultExp.toISOString().split('T')[0],
      };
      setPurchaseCart((prev) => [...prev, newItem]);
    }

    setActiveAddingVariant(null);
    showToast(`Added ${activeAddingVariant.variant_name} (Qty: ${addingQuantity}) to purchase cart.`);
  };

  // Remove cart item
  const handleRemoveCartItem = (draftId: string) => {
    setPurchaseCart((prev) => prev.filter((i) => i.id !== draftId));
  };

  // Update cart item quantity
  const handleUpdateCartQuantity = (draftId: string, qty: number) => {
    if (qty <= 0) {
      handleRemoveCartItem(draftId);
      return;
    }
    setPurchaseCart((prev) =>
      prev.map((i) =>
        i.id === draftId
          ? {
              ...i,
              quantity: qty,
              received_quantity: Math.min(i.received_quantity, qty),
            }
          : i
      )
    );
  };

  // Update cart item cost
  const handleUpdateCartCost = (draftId: string, cost: number) => {
    setPurchaseCart((prev) =>
      prev.map((i) => (i.id === draftId ? { ...i, unit_cost: cost } : i))
    );
  };

  // Update cart item received quantity
  const handleUpdateCartReceivedQuantity = (draftId: string, receivedQty: number) => {
    setPurchaseCart((prev) =>
      prev.map((i) =>
        i.id === draftId ? { ...i, received_quantity: Math.max(0, receivedQty) } : i
      )
    );
  };

  // Update cart item batch & expiry info
  const handleUpdateCartBatchInfo = (draftId: string, updates: Partial<PurchaseCartItem>) => {
    setPurchaseCart((prev) =>
      prev.map((i) => (i.id === draftId ? { ...i, ...updates } : i))
    );
  };

  // Cart financial totals
  const totalCartValue = useMemo(() => {
    return purchaseCart.reduce((sum, item) => sum + item.quantity * item.unit_cost, 0);
  }, [purchaseCart]);

  const totalCartUnits = useMemo(() => {
    return purchaseCart.reduce((sum, item) => sum + item.quantity, 0);
  }, [purchaseCart]);

  // Execute Final Purchase Order Submission
  const handleCommitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (purchaseCart.length === 0) {
      showToast('Please add at least one variant to the purchase cart.');
      return;
    }

    try {
      const po = transactionEngine.processPurchase({
        supplier_id: selectedSupplierId,
        items: purchaseCart.map((item) => ({
          variant_id: item.variant.id,
          batch_number: item.batch_number,
          manufacturing_date: item.manufacturing_date,
          expiry_date: item.expiry_date,
          quantity: item.quantity,
          received_quantity: item.received_quantity,
          unit_cost: item.unit_cost,
        })),
        paid_amount: initialPaymentAmount,
        notes: purchaseNotes,
      });

      setIsPurchaseModalOpen(false);
      showToast(`Purchase Order ${po.purchase_number} processed successfully! Status: ${enumLabel(po.status)}`);
    } catch (err: any) {
      alert(`Error processing purchase: ${err.message}`);
    }
  };

  // Open Receive Remaining Stock Modal for partially received PO
  const handleOpenReceivePending = (po: HydratedPurchase) => {
    setReceivingPendingPO(po);
    const pendings = po.items
      .map((item) => {
        const alreadyReceived = item.received_quantity || 0;
        const pending = Math.max(0, item.quantity - alreadyReceived);
        return {
          purchase_item_id: item.id,
          variant_name: item.variant?.variant_name || 'Variant',
          ordered: item.quantity,
          already_received: alreadyReceived,
          pending,
          new_receive_qty: pending, // defaults to receiving all remaining
          batch_number: `SNS-B26-${Math.floor(100 + Math.random() * 900)}`,
          expiry_date: item.expiry_date || '2028-10-09',
        };
      })
      .filter((i) => i.pending > 0);

    setPendingReceives(pendings);
    setIsReceivePendingModalOpen(true);
  };

  // Commit Subsequent Receiving
  const handleCommitPendingReceive = () => {
    if (!receivingPendingPO) return;

    try {
      transactionEngine.receivePurchasePendingItems({
        purchase_id: receivingPendingPO.id,
        items: pendingReceives.map((p) => ({
          purchase_item_id: p.purchase_item_id,
          received_quantity: p.new_receive_qty,
          batch_number: p.batch_number,
          expiry_date: p.expiry_date,
        })),
      });

      setIsReceivePendingModalOpen(false);
      showToast(`Remaining stock received and credited to warehouse inventory!`);
    } catch (err: any) {
      alert(`Error receiving stock: ${err.message}`);
    }
  };

  // Open Settlement Modal
  const handleOpenSettleModal = (supplier: Supplier) => {
    setSettleSupplier(supplier);
    setSettleAmount(supplier.outstanding_balance);
    setSettleMethod('UPI');
    setSettleReference('');
    setSettleDateTime(getNowDateTimeLocal());
    setSettleNotes(`Settlement against outstanding balance`);
    setSettleLinkedPOId('');
    setIsSettleModalOpen(true);
  };

  // Commit Supplier Settlement
  const handleCommitSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleSupplier) return;
    if (settleAmount <= 0) {
      showToast('Settlement amount must be greater than zero.');
      return;
    }

    try {
      const payment = transactionEngine.recordSupplierPayment({
        supplier_id: settleSupplier.id,
        amount: settleAmount,
        payment_method: settleMethod,
        reference_number: settleReference || undefined,
        purchase_id: settleLinkedPOId || undefined,
        payment_date: new Date(settleDateTime).toISOString(),
        notes: settleNotes || undefined,
      });

      setIsSettleModalOpen(false);
      showToast(`Payment of ₹${settleAmount.toLocaleString('en-IN')} settled. Remaining: ₹${payment.balance_after.toLocaleString('en-IN')}`);
    } catch (err: any) {
      alert(`Error recording settlement: ${err.message}`);
    }
  };

  // View Supplier Audited Ledger
  const handleOpenSupplierLedger = (supplier: Supplier) => {
    setSelectedLedgerSupplier(supplier);
    setLedgerSubTab('LEDGER');
  };

  // New Supplier Creation
  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !phone.trim()) {
      showToast('Company name and phone number are required.');
      return;
    }

    db.addSupplier({
      company_name: companyName,
      contact_person: contactPerson,
      phone,
      email,
      gstin,
      address,
      credit_period_days: creditPeriodDays,
      is_active: true,
    });

    setIsNewSupplierModalOpen(false);
    setCompanyName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setGstin('');
    setAddress('');
    showToast(`Supplier ${companyName} added successfully.`);
  };

  // Safe Archive/Delete Supplier
  const handleArchiveSupplier = (supplierId: string) => {
    const deps = db.checkSupplierDependencies(supplierId);
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup) return;

    if (deps.hasDependencies) {
      setDeleteModalState({
        isOpen: true,
        supplierId,
        supplierName: sup.company_name,
        hasDependencies: true,
        reasons: deps.reasons,
      });
    } else {
      setDeleteModalState({
        isOpen: true,
        supplierId,
        supplierName: sup.company_name,
        hasDependencies: false,
        reasons: [],
      });
    }
  };

  const handleConfirmArchiveSupplier = () => {
    if (deleteModalState.hasDependencies) {
      db.archiveSupplier(deleteModalState.supplierId);
      showToast(`Supplier archived safely.`);
    } else {
      db.deleteSupplier(deleteModalState.supplierId);
      showToast(`Supplier deleted permanently.`);
    }
    setDeleteModalState((prev) => ({ ...prev, isOpen: false }));
  };

  // Selected supplier ledger and payments
  const currentSupplierLedger = useMemo(() => {
    if (!selectedLedgerSupplier) return [];
    return db.getSupplierLedger(selectedLedgerSupplier.id);
  }, [selectedLedgerSupplier]);

  const currentSupplierPayments = useMemo(() => {
    if (!selectedLedgerSupplier) return [];
    return db.getSupplierPayments(selectedLedgerSupplier.id);
  }, [selectedLedgerSupplier]);

  const currentSupplierPOs = useMemo(() => {
    if (!selectedLedgerSupplier) return [];
    return hydratedPurchases.filter((p) => p.supplier_id === selectedLedgerSupplier.id);
  }, [selectedLedgerSupplier, hydratedPurchases]);

  return (
    <div className="space-y-6 pb-12 font-sans text-slate-800">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-lg shadow-sm border border-slate-700 animate-in fade-in slide-in-from-top-2">
          
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
          </div>
          <h1 className="text-2xl font-semibold text-slate-950 tracking-tight">Suppliers &amp; purchases</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Raise purchase orders, receive stock in batches and settle supplier dues.</p>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2.5">
          {activeTab === 'PURCHASES' ? (
            <button
              onClick={handleOpenPurchaseBuilder}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Record Inbound Purchase
            </button>
          ) : (
            <button
              onClick={() => setIsNewSupplierModalOpen(true)}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Supplier
            </button>
          )}
        </div>
      </div>

      {/* Primary Tab Navigation */}
      <div className="flex items-center gap-3 border-b border-slate-200">
        <button
          onClick={() => navigate('/admin/purchases')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${
 activeTab === 'PURCHASES'
 ? 'border-amber-600 text-amber-900'
 : 'border-transparent text-slate-500 hover:text-slate-800'
 }`}
        >
          
          Purchase Orders ({hydratedPurchases.length})
        </button>
        <button
          onClick={() => navigate('/admin/suppliers')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${
 activeTab === 'SUPPLIERS'
 ? 'border-amber-600 text-amber-900'
 : 'border-transparent text-slate-500 hover:text-slate-800'
 }`}
        >
          
          Suppliers & Accounts ({suppliers.length})
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: PURCHASES WORKFLOW & AUDITED HISTORY              */}
      {/* ======================================================== */}
      {activeTab === 'PURCHASES' && (
        <div className="space-y-5">
          {/* Top Operational Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Purchase Orders</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">{hydratedPurchases.length}</p>
              <span className="text-[10px] text-slate-500">All inbound shipments</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Procurement Value</p>
              <p className="text-2xl font-semibold text-amber-900 mt-1 tabular-nums">
                ₹{hydratedPurchases.reduce((sum, p) => sum + p.total_amount, 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-500">Inward inventory investment</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Partially Received POs</p>
              <p className="text-2xl font-semibold text-amber-600 mt-1 tabular-nums">
                {hydratedPurchases.filter((p) => p.status === 'PARTIALLY_RECEIVED').length}
              </p>
              <span className="text-[10px] text-slate-500">Pending warehouse intake</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Outstanding Payables</p>
              <p className="text-2xl font-semibold text-red-600 mt-1 tabular-nums">
                ₹{suppliers.reduce((sum, s) => sum + s.outstanding_balance, 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-500">Owed to suppliers</span>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[240px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search PO #, Supplier, Variant..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-semibold">Receiving Status:</span>
              <select
                value={purchaseStatusFilter}
                onChange={(e) => setPurchaseStatusFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800"
              >
                <option value="ALL">All ({hydratedPurchases.length})</option>
                <option value="RECEIVED">Fully Received ({hydratedPurchases.filter((p) => p.status === 'RECEIVED').length})</option>
                <option value="PARTIALLY_RECEIVED">Partially Received ({hydratedPurchases.filter((p) => p.status === 'PARTIALLY_RECEIVED').length})</option>
                <option value="ORDERED">Ordered / Pending Intake ({hydratedPurchases.filter((p) => p.status === 'ORDERED').length})</option>
              </select>
            </div>
          </div>

          {/* Mobile Purchase Record Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredPurchases.map((po) => {
              const isPartial = po.status === 'PARTIALLY_RECEIVED';
              return (
                <div key={po.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-900 text-xs block">{po.purchase_number}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(po.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-semibold text-sm text-slate-900 font-heading tabular-nums block">
                        ₹{po.total_amount.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-500 font-semibold">
                        {po.items.length} line item{po.items.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 pt-1 border-t border-slate-100">
                    <p className="font-bold text-slate-900">{po.supplier?.company_name}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {po.items.map((i) => `${i.variant?.variant_name} (x${i.quantity})`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5">
                      {po.status === 'RECEIVED' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Received
                        </span>
                      )}
                      {po.status === 'PARTIALLY_RECEIVED' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          Partial
                        </span>
                      )}
                      {po.status === 'ORDERED' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                          Ordered
                        </span>
                      )}

                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
 po.payment_status === 'COMPLETED'
 ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
 : po.payment_status === 'PARTIAL'
 ? 'bg-amber-100 text-amber-800 border-amber-200'
 : 'bg-red-100 text-red-800 border-red-200'
 }`}
                      >
                        {po.payment_status === 'COMPLETED' ? 'Paid' : po.payment_status === 'PARTIAL' ? 'Partial' : 'Unpaid'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isPartial && (
                        <button
                          type="button"
                          onClick={() => handleOpenReceivePending(po)}
                          className="px-2.5 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                        >
                          Receive
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setViewingPurchase(po)}
                        className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-300 transition-colors cursor-pointer"
                      >
                        View PO
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredPurchases.length === 0 && (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
                No purchase records matching current filter
              </div>
            )}
          </div>

          {/* Desktop Purchases Table (hidden md:block) */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-3">PO Number</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Supplier</th>
                    <th className="py-3 px-3">Items & Quantities</th>
                    <th className="py-3 px-3 text-right">PO Total</th>
                    <th className="py-3 px-3">Receiving Status</th>
                    <th className="py-3 px-3">Payment Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPurchases.map((po) => {
                    const isPartial = po.status === 'PARTIALLY_RECEIVED';
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {po.purchase_number}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {new Date(po.created_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{po.supplier?.company_name}</p>
                          <p className="text-[10px] text-slate-500">{po.supplier?.phone}</p>
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          <span className="font-bold">{po.items.length} line(s)</span>
                          <span className="text-[10px] text-slate-500 block truncate max-w-[220px]">
                            {po.items.map((i) => `${i.variant?.variant_name} (x${i.quantity})`).join(', ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-950 tabular-nums">
                          ₹{po.total_amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          {po.status === 'RECEIVED' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Received in Stock
                            </span>
                          )}
                          {po.status === 'PARTIALLY_RECEIVED' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              Partially Received
                            </span>
                          )}
                          {po.status === 'ORDERED' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                              Draft / Ordered
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
 po.payment_status === 'COMPLETED'
 ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
 : po.payment_status === 'PARTIAL'
 ? 'bg-amber-100 text-amber-800 border-amber-200'
 : 'bg-red-100 text-red-800 border-red-200'
 }`}
                          >
                            {po.payment_status === 'COMPLETED'
                              ? 'Paid'
                              : po.payment_status === 'PARTIAL'
                              ? 'Partially Paid'
                              : 'Unpaid'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                          {isPartial && (
                            <button
                              onClick={() => handleOpenReceivePending(po)}
                              className="px-2.5 py-1 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded shadow-xs transition-colors"
                            >
                              Receive Remaining
                            </button>
                          )}
                          <button
                            onClick={() => setViewingPurchase(po)}
                            className="px-2.5 py-1 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors"
                          >
                            View PO
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPurchases.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-xs text-slate-400">
                        No purchase records matching current filter
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: SUPPLIERS, ACCOUNTS & AUDITED LEDGER             */}
      {/* ======================================================== */}
      {activeTab === 'SUPPLIERS' && (
        <div className="space-y-5">
          {/* Supplier Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suppliers.map((supplier) => {
              const hasDue = supplier.outstanding_balance > 0;
              return (
                <div
                  key={supplier.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-950">{supplier.company_name}</h3>
                        <p className="text-xs text-slate-500">{supplier.contact_person || 'Commercial Depot'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {supplier.credit_period_days} Days Credit
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-2">
                        
                        <span>{supplier.phone}</span>
                      </p>
                      {supplier.email && (
                        <p className="flex items-center gap-2">
                          
                          <span className="truncate">{supplier.email}</span>
                        </p>
                      )}
                      {supplier.gstin && (
                        <p className="text-[11px] text-slate-500 font-medium">
                          GSTIN: <span className="font-bold text-slate-700">{supplier.gstin}</span>
                        </p>
                      )}
                      {supplier.address && (
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {supplier.address}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Financial Balance & Action Buttons */}
                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">Outstanding Payable:</span>
                      <span
                        className={`text-base font-semibold tabular-nums ${
 hasDue ? 'text-red-600' : 'text-emerald-600'
 }`}
                      >
                        ₹{supplier.outstanding_balance.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => handleOpenSettleModal(supplier)}
                        className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        Settle Payment
                      </button>
                      <button
                        onClick={() => handleOpenSupplierLedger(supplier)}
                        className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 border border-slate-300"
                      >
                        
                        Audited Ledger
                      </button>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        onClick={() => handleArchiveSupplier(supplier.id)}
                        className="text-[10px] text-slate-400 hover:text-red-600 transition-colors"
                      >
                        Archive Supplier
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: MULTI-ITEM PURCHASE BUILDER & CATALOGUE           */}
      {/* ======================================================== */}
      {isPurchaseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-sm max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                
                <div>
                  <h3 className="font-semibold text-base">Inbound Purchase Order Builder</h3>
                  <p className="text-xs text-slate-400">
                    {purchaseStep === 'CATALOGUE'
                      ? 'Browse product variants, set individual quantities, and build purchase cart'
                      : 'Review purchase order line totals and verify received warehouse intake'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPurchaseModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step 1: Catalogue & Variant Selection */}
            {purchaseStep === 'CATALOGUE' && (
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Supplier Selector Top Bar */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-[280px]">
                    
                    <div className="w-full">
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Select Inbound Supplier <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={selectedSupplierId}
                        onChange={(e) => setSelectedSupplierId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 focus:ring-1 focus:ring-amber-500"
                      >
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.company_name} — Outstanding Payable: ₹{s.outstanding_balance.toLocaleString('en-IN')}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Cart Status</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {purchaseCart.length} Variant(s) Selected
                    </p>
                  </div>
                </div>

                {/* Catalogue Search & Filter */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={catalogueSearch}
                      onChange={(e) => setCatalogueSearch(e.target.value)}
                      placeholder="Search variants by name, pack size, SKU, brand..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-500 font-medium"
                    />
                  </div>

                  <select
                    value={catalogueBrandFilter}
                    onChange={(e) => setCatalogueBrandFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="ALL">All Brands</option>
                    {brandsList.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Variant Cards Catalogue Grid (EVERY VARIANT INDIVIDUALLY) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                      Available Product Variants ({filteredCatalogueVariants.length})
                    </h4>
                    <span className="text-[11px] text-slate-400">Click [+ ADD] on each variant to input quantity</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredCatalogueVariants.map((variant) => {
                      const inv = db.getState().inventory.find((i) => i.variant_id === variant.id);
                      const currentStock = inv?.on_hand_qty || 0;
                      const isInCart = purchaseCart.some((i) => i.variant.id === variant.id);

                      return (
                        <div
                          key={variant.id}
                          className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
 isInCart
 ? 'bg-amber-50/50 border-amber-300 shadow-xs'
 : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
 }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                                {variant.brand?.name} {variant.brand?.is_in_house ? '• In-House' : ''}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                Stock: {currentStock}
                              </span>
                            </div>

                            <h5 className="font-bold text-xs text-slate-950 leading-tight">
                              {variant.product?.name}
                            </h5>
                            <p className="font-semibold text-amber-900 text-xs mt-0.5">
                              {variant.variant_name}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5">SKU: {variant.sku}</p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                            <div>
                              <p className="text-[10px] text-slate-400">Default Cost</p>
                              <p className="font-semibold text-slate-900 tabular-nums text-xs">
                                ₹{variant.purchase_cost.toLocaleString('en-IN')}
                              </p>
                            </div>

                            <button
                              onClick={() => handleOpenAddVariant(variant)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-xs"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              + ADD
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Persistent Purchase Cart Area */}
                {purchaseCart.length > 0 && (
                  <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div className="flex items-center gap-2">
                        
                        <h4 className="font-semibold text-sm tracking-wide">
                          PURCHASE CART — {purchaseCart.length} VARIANT(S)
                        </h4>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        Total Quantity: {totalCartUnits} units
                      </span>
                    </div>

                    <div className="divide-y divide-slate-800 max-h-48 overflow-y-auto pr-1">
                      {purchaseCart.map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 flex items-center justify-between gap-4 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-white truncate">
                              {item.variant.product?.name} — {item.variant.variant_name}
                            </p>
                            <p className="text-[10px] text-slate-400">SKU: {item.variant.sku}</p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-400">Qty:</span>
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateCartQuantity(item.id, parseInt(e.target.value) || 1)
                                }
                                className="w-16 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-center text-xs font-bold text-white"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-400">@ ₹:</span>
                              <input
                                type="number"
                                min={0}
                                value={item.unit_cost}
                                onChange={(e) =>
                                  handleUpdateCartCost(item.id, parseFloat(e.target.value) || 0)
                                }
                                className="w-20 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-center text-xs font-bold text-white"
                              />
                            </div>

                            <div className="text-right w-24">
                              <p className="font-semibold text-amber-400 tabular-nums">
                                ₹{(item.quantity * item.unit_cost).toLocaleString('en-IN')}
                              </p>
                            </div>

                            <button
                              onClick={() => handleRemoveCartItem(item.id)}
                              className="text-slate-500 hover:text-red-400 transition-colors p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-slate-800 pt-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase">Estimated PO Value</p>
                        <p className="text-xl font-semibold text-amber-400 tabular-nums">
                          ₹{totalCartValue.toLocaleString('en-IN')}
                        </p>
                      </div>

                      <button
                        onClick={() => setPurchaseStep('REVIEW_RECEIVING')}
                        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-colors"
                      >
                        Continue to Receiving & Review
                        
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Review PO & Confirm Receiving Quantities */}
            {purchaseStep === 'REVIEW_RECEIVING' && (
              <form onSubmit={handleCommitPurchase} className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <p className="text-slate-400 uppercase font-bold text-[10px]">Selected Supplier</p>
                    <p className="text-sm font-semibold text-slate-950">
                      {suppliers.find((s) => s.id === selectedSupplierId)?.company_name}
                    </p>
                    <p className="text-slate-500">
                      Outstanding balance before PO: ₹
                      {suppliers
                        .find((s) => s.id === selectedSupplierId)
                        ?.outstanding_balance.toLocaleString('en-IN')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPurchaseStep('CATALOGUE')}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 font-semibold"
                  >
                    ← Edit Items / Add More
                  </button>
                </div>

                {/* Receiving & Partial Quantity Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                      Verify Intake Quantities & Batch Information
                    </h4>
                    <span className="text-[11px] text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Supports Partial Receiving (Pending quantity tracked automatically)
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                          <th className="py-2.5 px-3">Variant / SKU</th>
                          <th className="py-2.5 px-3 text-center">Ordered Qty</th>
                          <th className="py-2.5 px-3 text-center">Received Qty</th>
                          <th className="py-2.5 px-3 text-center">Pending Qty</th>
                          <th className="py-2.5 px-3 text-right">Unit Cost</th>
                          <th className="py-2.5 px-3">Batch Number</th>
                          <th className="py-2.5 px-3">Expiry Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {purchaseCart.map((item) => {
                          const pending = Math.max(0, item.quantity - item.received_quantity);
                          return (
                            <tr key={item.id} className="hover:bg-slate-50/50">
                              <td className="py-3 px-3">
                                <p className="font-bold text-slate-900">{item.variant.product?.name}</p>
                                <p className="text-[11px] text-amber-900 font-semibold">{item.variant.variant_name}</p>
                                <p className="text-[10px] text-slate-400">SKU: {item.variant.sku}</p>
                              </td>
                              <td className="py-3 px-3 text-center font-bold text-slate-800 tabular-nums">
                                {item.quantity}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={item.quantity}
                                  value={item.received_quantity}
                                  onChange={(e) =>
                                    handleUpdateCartReceivedQuantity(
                                      item.id,
                                      parseInt(e.target.value) || 0
                                    )
                                  }
                                  className="w-16 px-2 py-1 text-center font-semibold text-slate-900 border border-slate-300 rounded bg-white"
                                />
                              </td>
                              <td className="py-3 px-3 text-center font-bold tabular-nums">
                                {pending > 0 ? (
                                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-semibold border border-amber-200">
                                    {pending} pending
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-semibold">0 (Full)</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                                ₹{item.unit_cost.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  value={item.batch_number}
                                  onChange={(e) =>
                                    handleUpdateCartBatchInfo(item.id, {
                                      batch_number: e.target.value,
                                    })
                                  }
                                  className="w-28 px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="date"
                                  value={item.expiry_date}
                                  onChange={(e) =>
                                    handleUpdateCartBatchInfo(item.id, {
                                      expiry_date: e.target.value,
                                    })
                                  }
                                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Immediate Settlement & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Immediate Advance / Partial Payment to Supplier (Optional)
                    </label>
                    <MoneyInput
                      value={initialPaymentAmount}
                      onChange={setInitialPaymentAmount}
                      placeholder="0"
                      className="w-full"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Unpaid amount will automatically generate an audited supplier payable balance.
                    </p>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Inbound Delivery / PO Notes</label>
                    <textarea
                      rows={2}
                      value={purchaseNotes}
                      onChange={(e) => setPurchaseNotes(e.target.value)}
                      placeholder="e.g. Delivered via lorry TS-09-XX-1122; verified at gate 2..."
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>

                {/* Final Submission Bar */}
                <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-bold">Total Inbound Order Value</p>
                    <p className="text-xl font-semibold text-slate-950 tabular-nums">
                      ₹{totalCartValue.toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPurchaseStep('CATALOGUE')}
                      className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                    >
                      Back to Catalogue
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      Confirm Inbound Intake & Update Stock
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD SPECIFIC VARIANT QUANTITY POPOVER            */}
      {/* ======================================================== */}
      {activeAddingVariant && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-sm max-w-md w-full p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeAddingVariant.brand?.name}
                </span>
                <h4 className="font-bold text-sm text-slate-950">
                  {activeAddingVariant.product?.name}
                </h4>
                <p className="font-semibold text-amber-900 text-xs mt-0.5">
                  {activeAddingVariant.variant_name} • SKU: {activeAddingVariant.sku}
                </p>
              </div>
              <button
                onClick={() => setActiveAddingVariant(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Purchase Order Quantity</label>
                <QuantityInput
                  value={addingQuantity}
                  onChange={setAddingQuantity}
                  min={1}
                  step={1}
                  className="w-full justify-between border border-slate-300 rounded-lg p-1.5"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">
                  Purchase Cost / Unit (Supplier Quoted Price)
                </label>
                <MoneyInput
                  value={addingUnitCost}
                  onChange={setAddingUnitCost}
                  className="w-full"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Default variant cost: ₹{activeAddingVariant.purchase_cost}. Custom rate does NOT overwrite permanent default.
                </span>
              </div>

              {/* Line Total Calculation */}
              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200/80 flex items-center justify-between">
                <span className="font-bold text-amber-900">Line Subtotal:</span>
                <span className="text-base font-semibold text-amber-950 tabular-nums">
                  ₹{(addingQuantity * addingUnitCost).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveAddingVariant(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddToCart}
                className="px-5 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-xs"
              >
                Add to Purchase Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: RECEIVE REMAINING STOCK (PARTIAL PO)              */}
      {/* ======================================================== */}
      {isReceivePendingModalOpen && receivingPendingPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-sm max-w-xl w-full p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">
                  Receive Pending Stock — {receivingPendingPO.purchase_number}
                </h3>
                <p className="text-xs text-slate-500">
                  Supplier: {receivingPendingPO.supplier?.company_name}
                </p>
              </div>
              <button
                onClick={() => setIsReceivePendingModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 text-[11px]">
                Enter received quantities for pending items below. Warehouse stock will increment and new FEFO batch records will be registered.
              </p>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                {pendingReceives.map((p, idx) => (
                  <div key={p.purchase_item_id} className="p-3 bg-white space-y-2">
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-slate-900">{p.variant_name}</p>
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        {p.pending} Pending (Ordered: {p.ordered}, Recv: {p.already_received})
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5">Receive Now</label>
                        <input
                          type="number"
                          min={0}
                          max={p.pending}
                          value={p.new_receive_qty}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            setPendingReceives((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, new_receive_qty: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1 border border-slate-300 rounded font-semibold text-center"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5">Batch #</label>
                        <input
                          type="text"
                          value={p.batch_number}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPendingReceives((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, batch_number: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-0.5">Expiry Date</label>
                        <input
                          type="date"
                          value={p.expiry_date}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPendingReceives((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, expiry_date: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setIsReceivePendingModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleCommitPendingReceive}
                className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-xs"
              >
                Confirm Intake of Remaining Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: SUPPLIER SETTLEMENT (# Settle Payment)            */}
      {/* ======================================================== */}
      {isSettleModalOpen && settleSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCommitSettlement}
            className="bg-white rounded-2xl shadow-sm max-w-lg w-full p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                
                <div>
                  <h3 className="font-semibold text-slate-950 text-sm">
                    Settle Supplier Payment — {settleSupplier.company_name}
                  </h3>
                  <p className="text-xs text-slate-500">Record audited settlement against supplier account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSettleModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Balances Display */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Balance Before</p>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    ₹{settleSupplier.outstanding_balance.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Payment Amount</p>
                  <p className="font-semibold text-emerald-600 tabular-nums">
                    -₹{settleAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Remaining Due</p>
                  <p className="font-semibold text-amber-900 tabular-nums">
                    ₹{Math.max(0, settleSupplier.outstanding_balance - settleAmount).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Settlement Amount <span className="text-red-500">*</span>
                </label>
                <MoneyInput
                  value={settleAmount}
                  onChange={setSettleAmount}
                  className="w-full"
                />
                <div className="flex gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={() => setSettleAmount(settleSupplier.outstanding_balance)}
                    className="text-[10px] bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded font-bold text-slate-700"
                  >
                    Full Balance (₹{settleSupplier.outstanding_balance.toLocaleString('en-IN')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettleAmount(Math.round(settleSupplier.outstanding_balance / 2))}
                    className="text-[10px] bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded font-bold text-slate-700"
                  >
                    50% Installment
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                  <select
                    value={settleMethod}
                    onChange={(e) => setSettleMethod(e.target.value as SupplierPaymentMethod)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                  >
                    <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS / IMPS)</option>
                    <option value="CASH">Cash Settlement</option>
                    <option value="CARD">Debit / Corporate Card</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="OTHER">Other Arrangement</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Date & Time</label>
                  <input
                    type="datetime-local"
                    value={settleDateTime}
                    onChange={(e) => setSettleDateTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Payment Reference (UPI Ref / UTR / Cheque # / Notes)
                </label>
                <input
                  type="text"
                  value={settleReference}
                  onChange={(e) => setSettleReference(e.target.value)}
                  placeholder="e.g. UPI123456789 or AXIS-UTR-998822"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Audited Settlement Notes</label>
                <textarea
                  rows={2}
                  value={settleNotes}
                  onChange={(e) => setSettleNotes(e.target.value)}
                  placeholder="e.g. Advance settlement against PO harvest consignment..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsSettleModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs"
              >
                Confirm Supplier Settlement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ======================================================== */}
      {/* DRAWER: SUPPLIER AUDITED LEDGER & PAYMENT HISTORY        */}
      {/* ======================================================== */}
      {selectedLedgerSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-sm max-w-4xl w-full p-6 space-y-5 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Audited Commercial Ledger
                </span>
                <h3 className="font-semibold text-lg text-slate-950">
                  {selectedLedgerSupplier.company_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Contact: {selectedLedgerSupplier.contact_person} • Tel: {selectedLedgerSupplier.phone} • GSTIN: {selectedLedgerSupplier.gstin}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Live Outstanding Due</p>
                  <p className="text-lg font-semibold text-red-600 tabular-nums">
                    ₹{selectedLedgerSupplier.outstanding_balance.toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedLedgerSupplier(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sub Tabs: Ledger vs Payment History vs POs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs">
              <button
                onClick={() => setLedgerSubTab('LEDGER')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
 ledgerSubTab === 'LEDGER'
 ? 'bg-slate-900 text-white'
 : 'text-slate-600 hover:bg-slate-100'
 }`}
              >
                Ledger Entries ({currentSupplierLedger.length})
              </button>
              <button
                onClick={() => setLedgerSubTab('PAYMENTS')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
 ledgerSubTab === 'PAYMENTS'
 ? 'bg-slate-900 text-white'
 : 'text-slate-600 hover:bg-slate-100'
 }`}
              >
                Payment History ({currentSupplierPayments.length})
              </button>
              <button
                onClick={() => setLedgerSubTab('PURCHASES')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
 ledgerSubTab === 'PURCHASES'
 ? 'bg-slate-900 text-white'
 : 'text-slate-600 hover:bg-slate-100'
 }`}
              >
                Purchase Consignments ({currentSupplierPOs.length})
              </button>
            </div>

            {/* Sub Tab Content */}
            <div className="max-h-96 overflow-y-auto">
              {ledgerSubTab === 'LEDGER' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Entry Type</th>
                      <th className="py-2.5 px-3">Description / Reference</th>
                      <th className="py-2.5 px-3 text-right">Debit (+) / Credit (-)</th>
                      <th className="py-2.5 px-3 text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentSupplierLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {new Date(entry.created_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
 entry.entry_type === 'PURCHASE_PAYABLE'
 ? 'bg-red-50 text-red-700 border border-red-200'
 : entry.entry_type === 'PAYMENT_SETTLEMENT'
 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
 : 'bg-slate-100 text-slate-700'
 }`}
                          >
                            {entry.entry_type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">
                          {entry.description}
                          {entry.reference_number && (
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Ref: {entry.reference_number}
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
 entry.amount > 0 ? 'text-red-600' : 'text-emerald-600'
 }`}
                        >
                          {entry.amount > 0 ? `+₹${entry.amount.toLocaleString('en-IN')}` : `-₹${Math.abs(entry.amount).toLocaleString('en-IN')}`}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums">
                          ₹{entry.balance_after.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                    {currentSupplierLedger.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                          No ledger transactions recorded yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {ledgerSubTab === 'PAYMENTS' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Payment #</th>
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3">Reference</th>
                      <th className="py-2.5 px-3 text-right">Amount Paid</th>
                      <th className="py-2.5 px-3 text-right">Remaining Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentSupplierPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{p.payment_number}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {new Date(p.payment_date).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-800">{enumLabel(p.payment_method)}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{p.reference_number || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 tabular-nums">
                          ₹{p.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums">
                          ₹{p.balance_after.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                    {currentSupplierPayments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                          No payments settled for this supplier
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {ledgerSubTab === 'PURCHASES' && (
                <div className="space-y-2">
                  {currentSupplierPOs.map((po) => (
                    <div
                      key={po.id}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-950">{po.purchase_number}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(po.created_at).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5">{po.items.length} line items</p>
                      </div>

                      <div className="text-right">
                        <p className="font-semibold text-slate-900 tabular-nums">
                          ₹{po.total_amount.toLocaleString('en-IN')}
                        </p>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          {enumLabel(po.status)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-end">
              <button
                onClick={() => setSelectedLedgerSupplier(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-lg"
              >
                Close Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: HISTORICAL PO DETAIL                              */}
      {/* ======================================================== */}
      {viewingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-sm max-w-2xl w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Consignment Inspection
                </span>
                <h3 className="font-semibold text-slate-900 text-base">{viewingPurchase.purchase_number}</h3>
                <p className="text-xs text-slate-500">
                  Supplier: {viewingPurchase.supplier?.company_name} • Date: {new Date(viewingPurchase.created_at).toLocaleDateString('en-IN')}
                </p>
              </div>
              <button onClick={() => setViewingPurchase(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-[10px] text-slate-600">
                      <th className="py-2 px-3">Variant / Pack</th>
                      <th className="py-2 px-3 text-center">Ordered</th>
                      <th className="py-2 px-3 text-center">Received</th>
                      <th className="py-2 px-3 text-right">Cost</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewingPurchase.items.map((i) => (
                      <tr key={i.id}>
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-slate-900">{i.variant?.product?.name}</p>
                          <p className="text-[11px] text-slate-500">{i.variant?.variant_name}</p>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-800">{i.quantity}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-emerald-700">
                          {i.received_quantity ?? i.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">₹{i.unit_cost}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">₹{i.subtotal.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                <div>
                  <p className="text-slate-500">Receiving Status: <span className="font-bold text-slate-900">{enumLabel(viewingPurchase.status)}</span></p>
                  <p className="text-slate-500">Payment Status: <span className="font-bold text-slate-900">{enumLabel(viewingPurchase.payment_status)}</span></p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Total PO Value</p>
                  <p className="text-lg font-semibold text-slate-900 tabular-nums">
                    ₹{viewingPurchase.total_amount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-end">
              <button
                onClick={() => setViewingPurchase(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD NEW SUPPLIER                                  */}
      {/* ======================================================== */}
      {isNewSupplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateSupplier}
            className="bg-white rounded-2xl shadow-sm max-w-md w-full p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-semibold text-slate-900 text-sm">Create New Supplier Account</h3>
              <button
                type="button"
                onClick={() => setIsNewSupplierModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Supplier / Mill Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Nizamabad Paddy Aggregators"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. G. Malla Reddy"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 94401 55667"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GSTIN Number</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="36AABCP1234F1Z8"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Credit Terms (Days)</label>
                  <input
                    type="number"
                    min={0}
                    value={creditPeriodDays}
                    onChange={(e) => setCreditPeriodDays(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Depot / Yard Address</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Survey No. 142, Bodhan Road, Nizamabad..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsNewSupplierModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-xs"
              >
                Save Supplier
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete / Archive Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title={deleteModalState.hasDependencies ? 'Archive Supplier' : 'Delete Supplier'}
        entityName={deleteModalState.supplierName}
        entityType="Supplier"
        hasDependencies={deleteModalState.hasDependencies}
        reasons={deleteModalState.reasons}
        onConfirmArchive={handleConfirmArchiveSupplier}
        onConfirmDelete={handleConfirmArchiveSupplier}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
