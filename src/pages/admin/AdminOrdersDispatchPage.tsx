// SNS Commerce OS — Simplified Orders & Delivery Management Dashboard
import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from '../../context/RouterContext';
import { db } from '../../services/db';
import { transactionEngine } from '../../services/transactionEngine';
import {
  HydratedOrder,
  Shipment,
  ShipmentException,
} from '../../types/database';
import { Search, Plus, X, ChevronRight, ChevronLeft, Settings } from 'lucide-react';
import { CreateShipmentModal } from '../../components/admin/orders/CreateShipmentModal';
import { OrderDetailDrawer } from '../../components/admin/orders/OrderDetailDrawer';
import { DeliveryIssuesTab } from '../../components/admin/orders/DeliveryIssuesTab';
import { ShipmentsTab } from '../../components/admin/orders/ShipmentsTab';
import { ShippingLabelModal } from '../../components/admin/shipping/ShippingLabelModal';
import { PickupManifestModal } from '../../components/admin/shipping/PickupManifestModal';
import { ReturnQCModal } from '../../components/admin/shipping/ReturnQCModal';
import { ShippingSettingsTab } from '../../components/admin/shipping/ShippingSettingsTab';

function isOrderWithinDateFilter(createdAt: string, dateFilter: string): boolean {
  if (dateFilter === 'ALL') return true;
  const orderDate = new Date(createdAt).getTime();
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  if (dateFilter === 'TODAY' && now - orderDate > oneDay) return false;
  if (dateFilter === 'LAST_7' && now - orderDate > 7 * oneDay) return false;
  if (dateFilter === 'LAST_30' && now - orderDate > 30 * oneDay) return false;
  return true;
}

export const AdminOrdersDispatchPage: React.FC = () => {
  const { path, navigate } = useRouter();

  // Reactive DB subscriptions
  const [, setTick] = useState(0);
  const reRender = () => setTick((t) => t + 1);

  useEffect(() => {
    return db.subscribe(reRender);
  }, []);

  const orders: HydratedOrder[] = db.getHydratedOrders();
  const shipments: Shipment[] = db.getShipments();
  const exceptions: ShipmentException[] = db.getShipmentExceptions();

  // Primary 3 Tabs (+ Settings when accessed via gear / URL)
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'SHIPMENTS' | 'ISSUES' | 'SETTINGS'>(
    path === '/admin/settings/shipping' ? 'SETTINGS' : 'ORDERS'
  );

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Selected Order for Slide-Over Detail Drawer
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || null;

  // Multi-Select for Bulk Actions
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  // Modals State
  const [isShipmentModalOpen, setIsShipmentModalOpen] = useState(false);
  const [orderForShipment, setOrderForShipment] = useState<HydratedOrder | null>(null);

  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [isManifestModalOpen, setIsManifestModalOpen] = useState(false);
  const [isQCModalOpen, setIsQCModalOpen] = useState(false);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ─────────────────────────────────────────────────────────────
  // 1. EXACTLY 4 COMPACT SUMMARY CARDS CALCULATION
  // ─────────────────────────────────────────────────────────────
  const summaryCards = useMemo(() => {
    // 1. New Orders: orders requiring confirmation
    const newCount = orders.filter((o) => (o.order_status || o.status) === 'NEW').length;

    // 2. To Process: confirmed orders awaiting preparation
    const toProcessCount = orders.filter((o) => {
      const s = o.order_status || o.status;
      return (
        ['CONFIRMED', 'PROCESSING', 'PICKING'].includes(s) &&
        o.fulfillment_status !== 'PACKED' &&
        o.fulfillment_status !== 'READY_TO_SHIP'
      );
    }).length;

    // 3. Ready to Ship: packed orders awaiting dispatch
    const readyToShipCount = orders.filter((o) => {
      const s = o.order_status || o.status;
      return (
        s === 'PACKED' ||
        s === 'READY_FOR_DISPATCH' ||
        o.fulfillment_status === 'PACKED' ||
        o.fulfillment_status === 'READY_TO_SHIP'
      );
    }).length;

    // 4. In Transit: shipments currently being delivered
    const inTransitCount = orders.filter((o) => {
      const s = o.order_status || o.status;
      const ss = o.shipment_status;
      return (
        s === 'OUT_FOR_DELIVERY' ||
        s === 'ASSIGNED' ||
        ss === 'IN_TRANSIT' ||
        ss === 'OUT_FOR_DELIVERY' ||
        ss === 'PICKED_UP'
      );
    }).length;

    // Delivery Exceptions / Issues Count
    const issuesCount = orders.filter((o) => {
      const s = o.order_status || o.status;
      const ss = o.shipment_status;
      return (
        s === 'FAILED_DELIVERY' ||
        ss === 'NDR' ||
        ss === 'RTO' ||
        exceptions.some((ex) => ex.order_number === o.order_number)
      );
    }).length;

    return {
      newCount,
      toProcessCount,
      readyToShipCount,
      inTransitCount,
      issuesCount,
    };
  }, [orders, exceptions]);

  // ─────────────────────────────────────────────────────────────
  // 2. FILTERED & SORTED ORDERS
  // ─────────────────────────────────────────────────────────────
  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        // Search Filter (Order ID, Customer, Phone, AWB, SKU)
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchNum = o.order_number.toLowerCase().includes(q);
          const matchCust = o.customer.full_name.toLowerCase().includes(q);
          const matchPhone = o.customer.phone.toLowerCase().includes(q);
          const matchAwb = (o.awb || o.shipment?.awb || '').toLowerCase().includes(q);
          const matchItems = o.items.some(
            (i) =>
              i.variant.product.name.toLowerCase().includes(q) ||
              i.variant.variant_name.toLowerCase().includes(q) ||
              i.variant.sku.toLowerCase().includes(q)
          );

          if (!matchNum && !matchCust && !matchPhone && !matchAwb && !matchItems) {
            return false;
          }
        }

        // Status Filter
        if (statusFilter !== 'ALL') {
          const s = o.order_status || o.status;
          if (statusFilter === 'NEW' && s !== 'NEW') return false;
          if (statusFilter === 'TO_PROCESS' && !['CONFIRMED', 'PROCESSING', 'PICKING'].includes(s)) return false;
          if (statusFilter === 'READY_TO_SHIP' && !['PACKED', 'READY_FOR_DISPATCH'].includes(s) && o.fulfillment_status !== 'PACKED') return false;
          if (statusFilter === 'IN_TRANSIT' && !['OUT_FOR_DELIVERY', 'ASSIGNED'].includes(s) && o.shipment_status !== 'IN_TRANSIT') return false;
          if (statusFilter === 'DELIVERED' && s !== 'DELIVERED') return false;
          if (statusFilter === 'ISSUE' && s !== 'FAILED_DELIVERY' && o.shipment_status !== 'NDR' && o.shipment_status !== 'RTO') return false;
          if (statusFilter === 'CANCELLED' && s !== 'CANCELLED') return false;
        }

        // Payment Filter
        if (paymentFilter !== 'ALL') {
          if (paymentFilter === 'PAID' && o.payment_status !== 'COMPLETED') return false;
          if (paymentFilter === 'PENDING' && o.payment_status !== 'PENDING') return false;
          if (paymentFilter === 'COD' && o.payment_method !== 'CASH') return false;
          if (paymentFilter === 'FAILED' && o.payment_status !== 'FAILED') return false;
        }

        // Date Filter
        if (!isOrderWithinDateFilter(o.created_at, dateFilter)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_desc') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        if (sortBy === 'date_asc') {
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        }
        if (sortBy === 'amount_desc') {
          return b.total_amount - a.total_amount;
        }
        if (sortBy === 'amount_asc') {
          return a.total_amount - b.total_amount;
        }
        return 0;
      });
  }, [orders, searchTerm, statusFilter, paymentFilter, dateFilter, sortBy]);

  // Paginated Orders
  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  // Selection handlers
  const toggleSelectAll = () => {
    if (selectedOrderIds.length === paginatedOrders.length && paginatedOrders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(paginatedOrders.map((o) => o.id));
    }
  };

  const toggleSelectOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Open Create Shipment modal
  const handleOpenCreateShipment = (order: HydratedOrder) => {
    setOrderForShipment(order);
    setIsShipmentModalOpen(true);
  };

  // Export CSV Action
  const handleExportCSV = () => {
    const csvRows = [
      ['Order ID', 'Customer', 'Phone', 'Items Count', 'Amount', 'Payment Mode', 'Status', 'AWB', 'Created Date'],
      ...filteredOrders.map((o) => [
        o.order_number,
        `"${o.customer.full_name}"`,
        o.customer.phone,
        o.items.length,
        o.total_amount,
        o.payment_method,
        o.order_status || o.status,
        o.awb || '',
        `"${new Date(o.created_at).toISOString()}"`,
      ]),
    ];
    const blob = new Blob([csvRows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-delivery-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    showToast('Orders export generated.');
  };

  // Bulk Label Print
  const handleBulkPrintLabels = () => {
    if (selectedOrderIds.length === 0) return;
    showToast(`Queueing ${selectedOrderIds.length} shipping labels for printing...`);
    setIsLabelModalOpen(true);
  };

  // Bulk Pickup Schedule
  const handleBulkSchedulePickup = () => {
    if (selectedOrderIds.length === 0) return;
    showToast(`Generating carrier pickup manifest for ${selectedOrderIds.length} orders...`);
    setIsManifestModalOpen(true);
  };

  return (
    <div className="space-y-4 font-sans text-slate-900 pb-12">
      {/* GLOBAL TOAST */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-60 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2">
          
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. HEADER (Simple Title, Subtitle, Search & Create Order)
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 font-heading tracking-tight">
            Orders & Delivery
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Manage orders, prepare packages, and track deliveries.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Search Input */}
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search order ID, customer, phone, AWB..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Primary Create Order Button */}
          <button
            type="button"
            onClick={() => navigate('/admin/pos')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-all flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create Order</span>
          </button>

          {/* Settings Shortcut */}
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'SETTINGS' ? 'ORDERS' : 'SETTINGS')}
            className={`p-2 rounded-xl border cursor-pointer transition-all ${
 activeTab === 'SETTINGS'
 ? 'border-amber-600 bg-amber-50 text-amber-800'
 : 'border-slate-200 text-slate-600 hover:bg-slate-50'
 }`}
            title="Shipping Provider Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. FOUR COMPACT SUMMARY CARDS (+ ALERT ONLY IF ISSUES EXIST)
         ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: New Orders */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ORDERS');
            setStatusFilter(statusFilter === 'NEW' ? 'ALL' : 'NEW');
          }}
          className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white shadow-2xs ${
 statusFilter === 'NEW'
 ? 'border-amber-600 ring-2 ring-amber-500/30'
 : 'border-slate-200 hover:border-slate-300'
 }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              New Orders
            </span>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <span className="text-2xl font-semibold font-heading text-slate-900 tabular-nums block">
            {summaryCards.newCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Orders requiring confirmation
          </span>
        </button>

        {/* Card 2: To Process */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ORDERS');
            setStatusFilter(statusFilter === 'TO_PROCESS' ? 'ALL' : 'TO_PROCESS');
          }}
          className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white shadow-2xs ${
 statusFilter === 'TO_PROCESS'
 ? 'border-amber-600 ring-2 ring-amber-500/30'
 : 'border-slate-200 hover:border-slate-300'
 }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              To Process
            </span>
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
          </div>
          <span className="text-2xl font-semibold font-heading text-slate-900 tabular-nums block">
            {summaryCards.toProcessCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Confirmed, awaiting preparation
          </span>
        </button>

        {/* Card 3: Ready to Ship */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ORDERS');
            setStatusFilter(statusFilter === 'READY_TO_SHIP' ? 'ALL' : 'READY_TO_SHIP');
          }}
          className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white shadow-2xs ${
 statusFilter === 'READY_TO_SHIP'
 ? 'border-amber-600 ring-2 ring-amber-500/30'
 : 'border-slate-200 hover:border-slate-300'
 }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ready to Ship
            </span>
            <span className="w-2 h-2 rounded-full bg-cyan-500" />
          </div>
          <span className="text-2xl font-semibold font-heading text-slate-900 tabular-nums block">
            {summaryCards.readyToShipCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Packed orders awaiting dispatch
          </span>
        </button>

        {/* Card 4: In Transit */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ORDERS');
            setStatusFilter(statusFilter === 'IN_TRANSIT' ? 'ALL' : 'IN_TRANSIT');
          }}
          className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all bg-white shadow-2xs ${
 statusFilter === 'IN_TRANSIT'
 ? 'border-amber-600 ring-2 ring-amber-500/30'
 : 'border-slate-200 hover:border-slate-300'
 }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              In Transit
            </span>
            <span className="w-2 h-2 rounded-full bg-sky-500" />
          </div>
          <span className="text-2xl font-semibold font-heading text-slate-900 tabular-nums block">
            {summaryCards.inTransitCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Shipments currently being delivered
          </span>
        </button>
      </div>

      {/* SMALL ALERT INDICATOR (Rendered ONLY when exceptions/issues exist) */}
      {summaryCards.issuesCount > 0 && (
        <div className="bg-amber-50 border border-amber-200/90 rounded-2xl p-3 px-4 flex items-center justify-between text-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            
            <span className="text-slate-800 font-semibold">
              <strong>{summaryCards.issuesCount} delivery exception(s)</strong> require attention
              (failed delivery, customer unavailable, or address issue).
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('ISSUES')}
            className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-2xs"
          >
            Review Issues →
          </button>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. THREE PRIMARY TABS (Orders, Shipments, Delivery Issues)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-1">
          {[
            { id: 'ORDERS', label: 'Orders', count: orders.length },
            { id: 'SHIPMENTS', label: 'Shipments', count: shipments.length },
            { id: 'ISSUES', label: 'Delivery Issues', count: summaryCards.issuesCount, highlight: summaryCards.issuesCount > 0 },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-3 text-xs font-bold border-b-2 cursor-pointer transition-all flex items-center gap-2 ${
 activeTab === tab.id
 ? 'border-amber-600 text-amber-800 bg-amber-50/40'
 : 'border-transparent text-slate-500 hover:text-slate-900'
 }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums font-bold ${
 activeTab === tab.id
 ? 'bg-amber-200 text-amber-900'
 : tab.highlight
 ? 'bg-rose-100 text-rose-800'
 : 'bg-slate-100 text-slate-600'
 }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Tab actions */}
        <div className="flex items-center gap-2 pb-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. TAB CONTENT
         ───────────────────────────────────────────────────────────── */}
      {activeTab === 'SETTINGS' ? (
        <ShippingSettingsTab onNotify={showToast} />
      ) : activeTab === 'ISSUES' ? (
        <DeliveryIssuesTab
          orders={orders}
          exceptions={exceptions}
          onSelectOrder={(ord) => setSelectedOrderId(ord.id)}
          onNotify={showToast}
        />
      ) : activeTab === 'SHIPMENTS' ? (
        <ShipmentsTab
          shipments={shipments}
          orders={orders}
          onSelectOrder={(ord) => setSelectedOrderId(ord.id)}
          onPrintLabel={(ord) => {
            setSelectedOrderId(ord.id);
            setIsLabelModalOpen(true);
          }}
          onSchedulePickup={(shipmentId) => {
            transactionEngine
              .scheduleShipmentPickup({ shipmentId, actor: 'Logistics Coordinator' })
              .then((res) => showToast(`Pickup scheduled! Manifest #${res.manifestNumber}`))
              .catch((err) => showToast(err.message || 'Pickup scheduling failed.'));
          }}
          onNotify={showToast}
        />
      ) : (
        /* ─────────────────────────────────────────────────────────────
            MAIN ORDERS TABLE VIEW
           ───────────────────────────────────────────────────────────── */
        <div className="space-y-3">
          {/* COMPACT FILTERS TOOLBAR */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {/* Order Status Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="NEW">New</option>
                  <option value="TO_PROCESS">To Process</option>
                  <option value="READY_TO_SHIP">Ready to Ship</option>
                  <option value="IN_TRANSIT">In Transit</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="ISSUE">Delivery Issue</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              {/* Payment Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Payment:</span>
                <select
                  value={paymentFilter}
                  onChange={(e) => {
                    setPaymentFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800"
                >
                  <option value="ALL">All Payments</option>
                  <option value="PAID">Paid</option>
                  <option value="COD">Cash on Delivery (COD)</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>

              {/* Date Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Date:</span>
                <select
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800"
                >
                  <option value="ALL">All Dates</option>
                  <option value="TODAY">Today</option>
                  <option value="LAST_7">Last 7 Days</option>
                  <option value="LAST_30">Last 30 Days</option>
                </select>
              </div>

              {/* Reset filter button if any active */}
              {(statusFilter !== 'ALL' || paymentFilter !== 'ALL' || dateFilter !== 'ALL' || searchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setPaymentFilter('ALL');
                    setDateFilter('ALL');
                    setSearchTerm('');
                    setCurrentPage(1);
                  }}
                  className="text-[11px] font-bold text-amber-700 hover:underline px-1.5 py-1"
                >
                  Reset Filters
                </button>
              )}
            </div>

            {/* Sort Dropdown & Count */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-medium">
                {filteredOrders.length} order(s)
              </span>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-700"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="amount_desc">Amount: High to Low</option>
                <option value="amount_asc">Amount: Low to High</option>
              </select>
            </div>
          </div>

          {/* BULK SELECTION ACTION BAR */}
          {selectedOrderIds.length > 0 && (
            <div className="p-3 bg-slate-900 text-white rounded-2xl shadow-sm flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-1 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[11px] font-semibold">
                  {selectedOrderIds.length}
                </span>
                <span>orders selected</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBulkPrintLabels}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                >
                  
                  <span>Print Labels</span>
                </button>
                <button
                  type="button"
                  onClick={handleBulkSchedulePickup}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  
                  <span>Schedule Pickup</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderIds([])}
                  className="px-2 py-1 text-slate-400 hover:text-white text-xs cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* MOBILE RESPONSIVE ORDER CARDS (< md) */}
          <div className="md:hidden space-y-3">
            {paginatedOrders.map((order) => {
              const isChecked = selectedOrderIds.includes(order.id);
              const isCod = order.payment_method === 'CASH';
              const orderStatus = order.order_status || order.status;
              const firstItem = order.items[0];
              const itemSummary =
                order.items.length === 1
                  ? `${firstItem?.variant.product.name} (${firstItem?.variant.variant_name})`
                  : `${firstItem?.variant.product.name} + ${order.items.length - 1} more`;

              let statusBadge: { label: string; bg: string } = {
                label: orderStatus,
                bg: 'bg-slate-100 text-slate-700',
              };
              if (orderStatus === 'NEW') {
                statusBadge = { label: 'New', bg: 'bg-blue-100 text-blue-800' };
              } else if (orderStatus === 'CONFIRMED' || orderStatus === 'PROCESSING' || orderStatus === 'PICKING') {
                statusBadge = { label: 'Processing', bg: 'bg-indigo-100 text-indigo-800' };
              } else if (orderStatus === 'PACKED' || orderStatus === 'READY_FOR_DISPATCH' || order.fulfillment_status === 'PACKED') {
                statusBadge = { label: 'Ready to Ship', bg: 'bg-cyan-100 text-cyan-800' };
              } else if (orderStatus === 'OUT_FOR_DELIVERY' || orderStatus === 'ASSIGNED' || order.shipment_status === 'IN_TRANSIT') {
                statusBadge = { label: 'Shipped', bg: 'bg-sky-100 text-sky-800' };
              } else if (orderStatus === 'DELIVERED') {
                statusBadge = { label: 'Delivered', bg: 'bg-emerald-100 text-emerald-800' };
              } else if (orderStatus === 'FAILED_DELIVERY' || order.shipment_status === 'NDR' || order.shipment_status === 'RTO') {
                statusBadge = { label: 'Issue', bg: 'bg-rose-100 text-rose-800' };
              } else if (orderStatus === 'CANCELLED') {
                statusBadge = { label: 'Cancelled', bg: 'bg-slate-100 text-slate-500' };
              }

              let paymentBadge: { label: string; bg: string } = {
                label: order.payment_status,
                bg: 'bg-slate-100 text-slate-700',
              };
              if (order.payment_status === 'COMPLETED') {
                paymentBadge = { label: 'Paid', bg: 'bg-emerald-100 text-emerald-800' };
              } else if (isCod) {
                paymentBadge = { label: 'COD', bg: 'bg-amber-100 text-amber-800' };
              } else if (order.payment_status === 'PENDING') {
                paymentBadge = { label: 'Pending', bg: 'bg-amber-50 text-amber-700 border border-amber-200' };
              } else if (order.payment_status === 'FAILED') {
                paymentBadge = { label: 'Failed', bg: 'bg-rose-100 text-rose-800' };
              }

              return (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`bg-white rounded-2xl border p-3.5 shadow-2xs space-y-2.5 transition-all cursor-pointer ${
 isChecked ? 'border-amber-400 bg-amber-50/20' : 'border-slate-200 hover:border-slate-300'
 }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectOrder(order.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                      <span className="font-mono font-bold text-slate-900 text-xs">
                        {order.order_number}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.bg}`}>
                        {statusBadge.label}
                      </span>
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${paymentBadge.bg}`}>
                        {paymentBadge.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start justify-between text-xs text-slate-700 pt-1 border-t border-slate-100">
                    <div className="min-w-0 flex-1 mr-2">
                      <span className="font-bold text-slate-900 block truncate">
                        {order.customer.full_name}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate block mt-0.5" title={itemSummary}>
                        {order.items.length} item{order.items.length > 1 ? 's' : ''} • {itemSummary}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-semibold text-sm text-slate-900 font-heading tabular-nums block">
                        ₹{order.total_amount.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {new Date(order.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    <span className="text-slate-400">
                      {order.awb ? `AWB: ${order.awb}` : 'No AWB assigned'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrderId(order.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Process</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredOrders.length === 0 && (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
                <p className="font-bold text-slate-600 text-xs">No orders match your filter criteria.</p>
                <p className="text-[11px] text-slate-400 mt-1">Try clearing filters or search keywords.</p>
              </div>
            )}
          </div>

          {/* DESKTOP ORDERS TABLE */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="p-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        paginatedOrders.length > 0 &&
                        selectedOrderIds.length === paginatedOrders.length
                      }
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                  </th>
                  <th className="p-3.5">Order</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Items</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Payment</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedOrders.map((order) => {
                  const isChecked = selectedOrderIds.includes(order.id);
                  const isCod = order.payment_method === 'CASH';
                  const orderStatus = order.order_status || order.status;

                  // Simplified readable item summary
                  const firstItem = order.items[0];
                  const itemSummary =
                    order.items.length === 1
                      ? `${firstItem?.variant.product.name} (${firstItem?.variant.variant_name})`
                      : `${firstItem?.variant.product.name} + ${order.items.length - 1} more`;

                  // Status badge format
                  let statusBadge: { label: string; bg: string } = {
                    label: orderStatus,
                    bg: 'bg-slate-100 text-slate-700',
                  };
                  if (orderStatus === 'NEW') {
                    statusBadge = { label: 'New', bg: 'bg-blue-100 text-blue-800' };
                  } else if (orderStatus === 'CONFIRMED' || orderStatus === 'PROCESSING' || orderStatus === 'PICKING') {
                    statusBadge = { label: 'Processing', bg: 'bg-indigo-100 text-indigo-800' };
                  } else if (orderStatus === 'PACKED' || orderStatus === 'READY_FOR_DISPATCH' || order.fulfillment_status === 'PACKED') {
                    statusBadge = { label: 'Ready to Ship', bg: 'bg-cyan-100 text-cyan-800' };
                  } else if (orderStatus === 'OUT_FOR_DELIVERY' || orderStatus === 'ASSIGNED' || order.shipment_status === 'IN_TRANSIT') {
                    statusBadge = { label: 'Shipped', bg: 'bg-sky-100 text-sky-800' };
                  } else if (orderStatus === 'DELIVERED') {
                    statusBadge = { label: 'Delivered', bg: 'bg-emerald-100 text-emerald-800' };
                  } else if (orderStatus === 'FAILED_DELIVERY' || order.shipment_status === 'NDR' || order.shipment_status === 'RTO') {
                    statusBadge = { label: 'Issue', bg: 'bg-rose-100 text-rose-800' };
                  } else if (orderStatus === 'CANCELLED') {
                    statusBadge = { label: 'Cancelled', bg: 'bg-slate-100 text-slate-500' };
                  }

                  // Payment badge format
                  let paymentBadge: { label: string; bg: string } = {
                    label: order.payment_status,
                    bg: 'bg-slate-100 text-slate-700',
                  };
                  if (order.payment_status === 'COMPLETED') {
                    paymentBadge = { label: 'Paid', bg: 'bg-emerald-100 text-emerald-800' };
                  } else if (isCod) {
                    paymentBadge = { label: 'COD', bg: 'bg-amber-100 text-amber-800' };
                  } else if (order.payment_status === 'PENDING') {
                    paymentBadge = { label: 'Pending', bg: 'bg-amber-50 text-amber-700 border border-amber-200' };
                  } else if (order.payment_status === 'FAILED') {
                    paymentBadge = { label: 'Failed', bg: 'bg-rose-100 text-rose-800' };
                  }

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`hover:bg-slate-50/70 transition-colors cursor-pointer ${
 isChecked ? 'bg-amber-50/40' : ''
 }`}
                    >
                      {/* Checkbox */}
                      <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOrder(order.id)}
                          className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                      </td>

                      {/* Order */}
                      <td className="p-3.5">
                        <span className="font-mono font-bold text-slate-900 block">
                          {order.order_number}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {new Date(order.created_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="p-3.5">
                        <span className="font-bold text-slate-900 block">
                          {order.customer.full_name}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono block">
                          {order.customer.phone}
                        </span>
                      </td>

                      {/* Items */}
                      <td className="p-3.5">
                        <span className="font-semibold text-slate-800 block">
                          {order.items.length} item{order.items.length > 1 ? 's' : ''}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate max-w-[200px] block" title={itemSummary}>
                          {itemSummary}
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="p-3.5">
                        <span className="font-semibold text-slate-900 font-heading tabular-nums block text-xs">
                          ₹{order.total_amount.toLocaleString('en-IN')}
                        </span>
                      </td>

                      {/* Payment */}
                      <td className="p-3.5">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${paymentBadge.bg}`}>
                          {paymentBadge.label}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="p-3.5">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.bg}`}>
                          {statusBadge.label}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:text-amber-700 hover:bg-slate-50 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1 transition-colors"
                        >
                          <span>Process</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-600">No orders match your filter criteria.</p>
                        <p className="text-xs text-slate-400">Try clearing filters or search keywords.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* PAGINATION CONTROLS */}
            {totalPages > 1 && (
              <div className="p-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Showing {(currentPage - 1) * pageSize + 1} to{' '}
                  {Math.min(currentPage * pageSize, filteredOrders.length)} of {filteredOrders.length}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-bold text-slate-700">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. SLIDE-OVER ORDER DETAIL DRAWER
         ───────────────────────────────────────────────────────────── */}
      <OrderDetailDrawer
        order={selectedOrder}
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        onNotify={showToast}
        onRequestCreateShipment={(ord) => handleOpenCreateShipment(ord)}
        onRequestPrintLabel={() => setIsLabelModalOpen(true)}
        onRequestSchedulePickup={(shipmentId) => {
          transactionEngine
            .scheduleShipmentPickup({ shipmentId, actor: 'Logistics Coordinator' })
            .then((res) => showToast(`Pickup scheduled! Manifest #${res.manifestNumber}`))
            .catch((err) => showToast(err.message || 'Pickup scheduling failed.'));
        }}
      />

      {/* ─────────────────────────────────────────────────────────────
          6. GUIDED CREATE SHIPMENT MODAL
         ───────────────────────────────────────────────────────────── */}
      {orderForShipment && (
        <CreateShipmentModal
          order={orderForShipment}
          isOpen={isShipmentModalOpen}
          onClose={() => {
            setIsShipmentModalOpen(false);
            setOrderForShipment(null);
          }}
          onShipmentCreated={(_shipment, awb) => {
            showToast(`Shipment created with AWB: ${awb}`);
          }}
          onNotify={showToast}
        />
      )}

      {/* SHIPPING LABELS MODAL */}
      <ShippingLabelModal
        isOpen={isLabelModalOpen}
        onClose={() => setIsLabelModalOpen(false)}
        order={selectedOrder || orders[0]}
        shipment={selectedOrder?.shipment || shipments[0]}
      />

      {/* PICKUP MANIFEST MODAL */}
      <PickupManifestModal
        isOpen={isManifestModalOpen}
        onClose={() => setIsManifestModalOpen(false)}
        shipments={shipments.filter((s) => selectedOrderIds.includes(s.order_id))}
        orders={orders.filter((o) => selectedOrderIds.includes(o.id))}
      />

      {/* RETURN QC MODAL */}
      {selectedOrder && (
        <ReturnQCModal
          isOpen={isQCModalOpen}
          onClose={() => setIsQCModalOpen(false)}
          order={selectedOrder}
          onConfirm={() => {
            setIsQCModalOpen(false);
            showToast('Return QC recorded successfully.');
          }}
        />
      )}
    </div>
  );
};
