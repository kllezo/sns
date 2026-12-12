import React, { useState } from 'react';
import { db } from '../../services/db';
import { transactionEngine } from '../../services/transactionEngine';
import { Customer, CustomerLedger, CustomerTier, PaymentMethod } from '../../types/database';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { MoneyInput } from '../../components/common/MoneyInput';
import { Phone, Plus, X, Trash2, Search, Filter } from 'lucide-react';

export const CustomersCreditPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>(() => db.getCustomers());
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  
  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [creditFilter, setCreditFilter] = useState<'ALL' | 'DUE' | 'CLEAR' | 'INACTIVE'>('ALL');

  // Modals state
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isCreditLimitModalOpen, setIsCreditLimitModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  // New Customer Form state
  const [newFullName, setNewFullName] = useState('');
  const [newBusinessName, setNewBusinessName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newTier, setNewTier] = useState<CustomerTier>('STANDARD');
  const [newCreditEnabled, setNewCreditEnabled] = useState(true);
  const [newCreditLimit, setNewCreditLimit] = useState(50000);

  // Credit Limit Edit state
  const [editedCreditLimit, setEditedCreditLimit] = useState<number>(0);
  const [creditLimitReason, setCreditLimitReason] = useState('');

  // Payment Collection Form state
  const [paymentAmount, setPaymentAmount] = useState<number>(10000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  
  // Feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const refreshCustomers = (newSelectedId?: string) => {
    const fresh = db.getCustomers();
    setCustomers(fresh);
    if (newSelectedId) {
      setSelectedCustomerId(newSelectedId);
    } else if (!fresh.some((c) => c.id === selectedCustomerId) && fresh.length > 0) {
      setSelectedCustomerId(fresh[0].id);
    }
  };

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0];
  const ledgerEntries = selectedCustomer ? db.getCustomerLedger(selectedCustomer.id) : [];

  // Filter logic
  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.business_name && c.business_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      c.phone.includes(searchQuery) ||
      (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesTier = tierFilter === 'ALL' || c.customer_tier === tierFilter;

    let matchesCredit = true;
    if (creditFilter === 'DUE') matchesCredit = c.outstanding_balance > 0;
    if (creditFilter === 'CLEAR') matchesCredit = c.outstanding_balance === 0;
    if (creditFilter === 'INACTIVE') matchesCredit = !c.is_active;

    return matchesSearch && matchesTier && matchesCredit;
  });

  // Handle Record Payment
  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    try {
      transactionEngine.recordCustomerPayment(
        selectedCustomer.id,
        paymentAmount,
        paymentMethod,
        paymentRef
      );

      setSuccessMessage(
        `Recorded ₹${paymentAmount.toLocaleString('en-IN')} payment for ${selectedCustomer.business_name || selectedCustomer.full_name}. Running balance updated.`
      );
      setIsPaymentModalOpen(false);
      setPaymentRef('');
      refreshCustomers();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Handle Create New Customer
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newPhone.trim()) {
      alert('Please provide full name and phone number');
      return;
    }

    try {
      const created = db.addCustomer({
        full_name: newFullName.trim(),
        business_name: newBusinessName.trim() || undefined,
        phone: newPhone.trim(),
        email: newEmail.trim() || undefined,
        address: newAddress.trim() || undefined,
        customer_tier: newTier,
        credit_limit: newCreditEnabled ? Number(newCreditLimit) || 0 : 0,
        is_active: true,
      });

      setSuccessMessage(`Customer ${created.full_name} created successfully.`);
      setIsNewCustomerModalOpen(false);
      // Reset form
      setNewFullName('');
      setNewBusinessName('');
      setNewPhone('');
      setNewEmail('');
      setNewAddress('');
      setNewTier('STANDARD');
      setNewCreditEnabled(true);
      setNewCreditLimit(50000);
      refreshCustomers(created.id);
    } catch (err: any) {
      alert(err.message || 'Failed to create customer');
    }
  };

  // Handle Edit Credit Limit
  const handleSaveCreditLimit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    try {
      db.updateCustomerCreditLimit(
        selectedCustomer.id,
        Number(editedCreditLimit) || 0,
        creditLimitReason.trim() || 'Credit limit revision'
      );

      setSuccessMessage(
        `Credit limit for ${selectedCustomer.business_name || selectedCustomer.full_name} updated to ₹${Number(editedCreditLimit).toLocaleString('en-IN')}. Logged to audit ledger.`
      );
      setIsCreditLimitModalOpen(false);
      setCreditLimitReason('');
      refreshCustomers();
    } catch (err: any) {
      alert(err.message || 'Failed to update credit limit');
    }
  };

  // Handle Delete / Archive
  const handleArchiveCustomer = () => {
    if (!customerToDelete) return;
    db.archiveCustomer(customerToDelete.id);
    setSuccessMessage(`Customer ${customerToDelete.full_name} archived.`);
    setCustomerToDelete(null);
    refreshCustomers();
  };

  const handlePermanentDeleteCustomer = () => {
    if (!customerToDelete) return;
    db.deleteCustomer(customerToDelete.id);
    setSuccessMessage(`Customer ${customerToDelete.full_name} permanently removed.`);
    setCustomerToDelete(null);
    refreshCustomers();
  };

  const totalOutstandingAll = customers.reduce((sum, c) => sum + (c.outstanding_balance || 0), 0);
  const totalCreditLimitAll = customers.reduce((sum, c) => sum + (c.credit_limit || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight font-heading">
              Customers &amp; Credit
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">
              {customers.length} Accounts
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Customer directory, credit limit management, payment receipt, and running account ledgers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 bg-amber-50/70 border border-amber-200/60 rounded-2xl text-right">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">
              Total Outstanding Balance:
            </span>
            <span className="text-lg font-semibold text-amber-950 font-heading">
              ₹{totalOutstandingAll.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            onClick={() => setIsNewCustomerModalOpen(true)}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Customer</span>
          </button>
        </div>
      </div>

      {successMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Two-Column Layout: Customer Directory (Left) & Active Profile + Ledger (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Customer Directory (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          {/* Filter Bar */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search name, store, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 font-semibold"
              >
                <option value="ALL">All Customer Tiers</option>
                <option value="STANDARD">Standard</option>
                <option value="RETAIL">Retail</option>
                <option value="WHOLESALE_GOLD">Wholesale Gold</option>
                <option value="VIP">VIP</option>
              </select>

              <select
                value={creditFilter}
                onChange={(e) => setCreditFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 font-semibold"
              >
                <option value="ALL">All Balance Status</option>
                <option value="DUE">Outstanding Due (&gt; ₹0)</option>
                <option value="CLEAR">Clear Balance (₹0)</option>
                <option value="INACTIVE">Archived / Inactive</option>
              </select>
            </div>
          </div>

          {/* Customer Cards List */}
          <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                No customers match the current search filters.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                const utilization = c.credit_limit > 0 ? (c.outstanding_balance / c.credit_limit) * 100 : 0;

                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCustomerId(c.id)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
 isSelected
 ? 'border-amber-500 bg-amber-50/30 shadow-xs ring-1 ring-amber-500'
 : 'border-slate-200 bg-white hover:border-slate-300'
 }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 text-sm block truncate">
                          {c.business_name || c.full_name}
                        </span>
                        <span className="text-xs text-slate-500 truncate block">
                          {c.business_name ? `${c.full_name} • ` : ''}{c.phone}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!c.is_active && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-500">
                            Archived
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider ${
 c.customer_tier === 'VIP'
 ? 'bg-amber-100 text-amber-900'
 : c.customer_tier === 'WHOLESALE_GOLD'
 ? 'bg-blue-100 text-blue-900'
 : 'bg-slate-100 text-slate-700'
 }`}
                        >
                          {c.customer_tier.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Credit Utilization Bar */}
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                      <div className="flex justify-between items-baseline">
                        <span className="text-slate-500 text-[11px]">Outstanding Due:</span>
                        <span
                          className={`font-semibold text-sm ${
 c.outstanding_balance > 0 ? 'text-rose-700' : 'text-emerald-700'
 }`}
                        >
                          ₹{c.outstanding_balance.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
 utilization > 85 ? 'bg-rose-500' : utilization > 50 ? 'bg-amber-500' : 'bg-emerald-600'
 }`}
                          style={{ width: `${Math.min(100, utilization)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Limit: ₹{c.credit_limit.toLocaleString('en-IN')}</span>
                        <span>{utilization.toFixed(0)}% Utilized</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Customer's Account, Credit Limit Control & Ledger (7 cols) */}
        {selectedCustomer ? (
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-6">
            {/* Customer Summary & Action Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 font-heading">
                    {selectedCustomer.business_name || selectedCustomer.full_name}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
 selectedCustomer.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
 }`}
                  >
                    {selectedCustomer.is_active ? 'Active' : 'Archived'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                  <span>Contact: {selectedCustomer.full_name}</span>
                  <span>•</span>
                  <span>Phone: {selectedCustomer.phone}</span>
                  {selectedCustomer.email && (
                    <>
                      <span>•</span>
                      <span>{selectedCustomer.email}</span>
                    </>
                  )}
                  {selectedCustomer.gstin && (
                    <>
                      <span>•</span>
                      <span>GST: {selectedCustomer.gstin}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setEditedCreditLimit(selectedCustomer.credit_limit);
                    setCreditLimitReason('');
                    setIsCreditLimitModalOpen(true);
                  }}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  
                  <span>Edit Credit Limit</span>
                </button>

                <button
                  onClick={() => {
                    setPaymentAmount(Math.min(10000, selectedCustomer.outstanding_balance || 5000));
                    setIsPaymentModalOpen(true);
                  }}
                  disabled={selectedCustomer.outstanding_balance <= 0}
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Payment</span>
                </button>

                <button
                  onClick={() => setCustomerToDelete(selectedCustomer)}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                  title="Archive or Delete Customer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Financial Status Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 text-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 block text-[11px] font-semibold">Credit Limit:</span>
                  <button
                    onClick={() => {
                      setEditedCreditLimit(selectedCustomer.credit_limit);
                      setCreditLimitReason('');
                      setIsCreditLimitModalOpen(true);
                    }}
                    className="text-[10px] text-amber-700 hover:underline font-bold"
                  >
                    Edit
                  </button>
                </div>
                <span className="font-semibold text-slate-900 text-base">
                  ₹{selectedCustomer.credit_limit.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Approved ceiling</span>
              </div>

              <div>
                <span className="text-slate-500 block text-[11px] font-semibold">Used / Outstanding:</span>
                <span className="font-semibold text-rose-700 text-base">
                  ₹{selectedCustomer.outstanding_balance.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Current dues</span>
              </div>

              <div>
                <span className="text-slate-500 block text-[11px] font-semibold">Available Credit:</span>
                <span className="font-semibold text-emerald-700 text-base">
                  ₹{Math.max(0, selectedCustomer.credit_limit - selectedCustomer.outstanding_balance).toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Remaining cushion</span>
              </div>
            </div>

            {/* Running Ledger Entries Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  
                  <span>Running Transaction &amp; Audit Ledger ({ledgerEntries.length})</span>
                </h4>
                <span className="text-[11px] text-slate-400">All debit / credit logs</span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100/70 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Entry Type</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Debit (+)</th>
                      <th className="py-2.5 px-3 text-right">Credit (-)</th>
                      <th className="py-2.5 px-3 text-right">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerEntries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No transactions recorded yet for this customer account.
                        </td>
                      </tr>
                    ) : (
                      ledgerEntries.map((l) => {
                        const isDebit = l.amount > 0;
                        const isAdjustment = l.entry_type === 'ADJUSTMENT';

                        return (
                          <tr key={l.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                              {new Date(l.created_at).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${
 l.entry_type === 'INVOICE_DEBIT'
 ? 'bg-rose-100 text-rose-900'
 : l.entry_type === 'PAYMENT_CREDIT'
 ? 'bg-emerald-100 text-emerald-900'
 : 'bg-purple-100 text-purple-900'
 }`}
                              >
                                {l.entry_type.replace(/_/g, ' ')}
                              </span>
                            </td>

                            <td className="py-2.5 px-3 text-slate-700">
                              {l.description || '—'}
                            </td>

                            <td className="py-2.5 px-3 text-right font-bold text-rose-700 whitespace-nowrap">
                              {isDebit ? `₹${l.amount.toLocaleString('en-IN')}` : isAdjustment ? '₹0' : '—'}
                            </td>

                            <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {!isDebit && !isAdjustment ? `₹${Math.abs(l.amount).toLocaleString('en-IN')}` : '—'}
                            </td>

                            <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                              ₹{l.balance_after.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-xs">
            Select a customer from the directory to review their statement and ledger.
          </div>
        )}
      </div>

      {/* MODAL 1: Create New Customer */}
      {isNewCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-sm max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Add New Customer Account</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Create customer contact record and establish credit limits.
                </p>
              </div>
              <button
                onClick={() => setIsNewCustomerModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4 text-xs text-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Contact / Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Reddy"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Store / Business Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Balaji Supermarket"
                    value={newBusinessName}
                    onChange={(e) => setNewBusinessName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98480 12345"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="ramesh@balaji.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Billing / Delivery Address
                </label>
                <textarea
                  rows={2}
                  placeholder="Plot 42, Market Yard Road, Guntur, AP"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Customer Tier
                  </label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-semibold"
                  >
                    <option value="STANDARD">Standard</option>
                    <option value="RETAIL">Retail</option>
                    <option value="WHOLESALE_GOLD">Wholesale Gold</option>
                    <option value="VIP">VIP</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Initial Credit Limit (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    disabled={!newCreditEnabled}
                    value={newCreditLimit}
                    onChange={(e) => setNewCreditLimit(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-bold disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-amber-950 block">Enable Credit Purchases</span>
                  <span className="text-[11px] text-amber-800">
                    Allows customer to place orders on credit against the allocated limit.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={newCreditEnabled}
                  onChange={(e) => setNewCreditEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsNewCustomerModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs"
                >
                  Create Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Credit Limit */}
      {isCreditLimitModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-sm max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Update Credit Limit</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {selectedCustomer.business_name || selectedCustomer.full_name}
                </p>
              </div>
              <button
                onClick={() => setIsCreditLimitModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCreditLimit} className="p-6 space-y-4 text-xs text-slate-800">
              {/* Credit Status Snapshot */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Current Credit Limit:</span>
                  <span className="font-bold text-slate-900">
                    ₹{selectedCustomer.credit_limit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Current Outstanding (Used):</span>
                  <span className="font-bold text-rose-700">
                    ₹{selectedCustomer.outstanding_balance.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Available Cushion:</span>
                  <span className="font-semibold text-emerald-700">
                    ₹{Math.max(0, selectedCustomer.credit_limit - selectedCustomer.outstanding_balance).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  New Approved Credit Limit (₹) *
                </label>
                <MoneyInput
                  value={editedCreditLimit}
                  onChange={setEditedCreditLimit}
                  min={0}
                  step={1000}
                  className="w-full text-sm font-bold text-slate-900"
                  ariaLabel="Approved credit limit"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Reason for Adjustment *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Prompt repayment history / high turnover"
                  value={creditLimitReason}
                  onChange={(e) => setCreditLimitReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900"
                />
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-[11px] flex items-start gap-2">
                
                <span>
                  This change is logged to the customer running ledger as an audited credit adjustment with timestamp.
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreditLimitModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs"
                >
                  Update &amp; Audit Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Record Payment Collection */}
      {isPaymentModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-sm max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Record Payment Collection</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {selectedCustomer.business_name || selectedCustomer.full_name}
                </p>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4 text-xs text-slate-800">
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl flex justify-between items-center">
                <span className="text-slate-600">Current Outstanding Balance:</span>
                <span className="text-base font-semibold text-rose-700">
                  ₹{selectedCustomer.outstanding_balance.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Amount Received (₹) *</label>
                <input
                  type="number"
                  min="1"
                  max={selectedCustomer.outstanding_balance}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Payment Mode *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <option value="UPI">UPI / GooglePay / PhonePe</option>
                  <option value="NET_BANKING">RTGS / NEFT Direct Bank Transfer</option>
                  <option value="CHEQUE">Banker Cheque</option>
                  <option value="CASH">Counter Cash</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Bank UTR / Cheque Ref / Notes:</label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. Axis Bank UTR 998234812"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs"
                >
                  Confirm &amp; Credit Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Safe Delete / Archive Customer */}
      {customerToDelete && (() => {
        const check = db.checkCustomerDependencies(customerToDelete.id);
        return (
          <ConfirmDeleteModal
            isOpen={true}
            title={check.hasDependencies ? 'Archive Customer Account' : 'Delete Customer Account'}
            entityName={customerToDelete.business_name || customerToDelete.full_name}
            entityType="Customer"
            hasDependencies={check.hasDependencies}
            reasons={check.reasons}
            onConfirmArchive={handleArchiveCustomer}
            onConfirmDelete={handlePermanentDeleteCustomer}
            onClose={() => setCustomerToDelete(null)}
          />
        );
      })()}
    </div>
  );
};
