import React, { useState } from 'react';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { AdminDashboardPage } from './AdminDashboardPage';
import { PosTerminalPage } from './PosTerminalPage';
import { ProductsManagementPage } from './ProductsManagementPage';
import { NewProductPage } from './NewProductPage';
import { CategoriesManagementPage } from './CategoriesManagementPage';
import { BrandsManagementPage } from './BrandsManagementPage';
import { InventoryManagementPage } from './InventoryManagementPage';
import { ExpiryTrackerPage } from './ExpiryTrackerPage';
import { ProcurementPage } from './ProcurementPage';
import { CustomersCreditPage } from './CustomersCreditPage';
import { SalesInvoicesPage } from './SalesInvoicesPage';
import { LedgerManagementPage } from './LedgerManagementPage';
import { AnalyticsPage } from './AnalyticsPage';
import { AdminOrdersDispatchPage } from './AdminOrdersDispatchPage';
import { HydratedSale } from '../../types/database';
import { ThermalReceiptModal } from '../../components/common/ThermalReceiptModal';
import { WholesaleInvoiceModal } from '../../components/common/WholesaleInvoiceModal';
import { Menu, Search } from 'lucide-react';
import { ReorderPlannerPage } from './ReorderPlannerPage';
import { ActivityLogPage } from './ActivityLogPage';
import { CommandPalette, openCommandPalette } from '../../components/admin/CommandPalette';

const KNOWN_ADMIN_PATHS = new Set(['/admin', '/admin/pos', '/admin/products', '/admin/products/new', '/admin/categories', '/admin/brands', '/admin/inventory', '/admin/expiry', '/admin/reorder', '/admin/activity', '/admin/orders', '/admin/shipments', '/admin/dispatch', '/admin/exceptions', '/admin/returns', '/admin/settings/shipping', '/admin/sales', '/admin/ledger', '/admin/purchases', '/admin/suppliers', '/admin/procurement', '/admin/customers', '/admin/analytics']);

function getAdminPageTitle(path: string): string {
  if (path === '/admin') return 'Dashboard';
  if (path === '/admin/pos') return 'Point of sale';
  if (path === '/admin/products') return 'Products';
  if (path === '/admin/products/new') return 'New product';
  if (path === '/admin/categories') return 'Categories';
  if (path === '/admin/brands') return 'Brands';
  if (path === '/admin/inventory') return 'Stock';
  if (path === '/admin/expiry') return 'Expiry';
  if (path === '/admin/reorder') return 'Reorder';
  if (path === '/admin/activity') return 'Activity';
  if (path.startsWith('/admin/orders') || path === '/admin/shipments' || path === '/admin/dispatch')
    return 'Orders & delivery';
  if (path === '/admin/sales') return 'Sales & invoices';
  if (path === '/admin/ledger') return 'Ledger';
  if (path === '/admin/purchases') return 'Purchases';
  if (path === '/admin/suppliers') return 'Suppliers';
  if (path === '/admin/customers') return 'Customers & credit';
  if (path === '/admin/analytics') return 'Profit & loss';
  return 'Operations';
}

export const AdminLayout: React.FC = () => {
  const { path, navigate } = useRouter();
  const { currentProfile } = useAuth();
  const [activeReceiptSale, setActiveReceiptSale] = useState<HydratedSale | null>(null);
  const [activeInvoiceSale, setActiveInvoiceSale] = useState<HydratedSale | null>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-slate-100 flex flex-col md:flex-row font-sans">
      <CommandPalette />
      {/* Receipts Modals */}
      <ThermalReceiptModal
        sale={activeReceiptSale}
        onClose={() => setActiveReceiptSale(null)}
      />
      <WholesaleInvoiceModal
        sale={activeInvoiceSale}
        onClose={() => setActiveInvoiceSale(null)}
      />

      {/* Mobile Top Operations Header (< md) */}
      <header className="md:hidden bg-slate-900 text-white px-3 h-14 flex items-center justify-between border-b border-slate-800 sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileNavOpen(true)}
            className="p-2 -ml-1 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors touch-target cursor-pointer"
            aria-label="Open operations menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-amber-500 flex items-center justify-center text-white font-semibold text-xs shadow-xs shrink-0">
              SNS
            </div>
            <div className="truncate">
              <span className="font-semibold text-xs text-white tracking-tight font-heading block truncate">
                SNS FOODS
              </span>
              <span className="text-[10px] text-amber-400 font-bold block truncate">
                {getAdminPageTitle(path)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openCommandPalette}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            
            <span>Store</span>
          </button>

          <div className="w-7 h-7 rounded-lg bg-amber-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
            {currentProfile.full_name.charAt(0)}
          </div>
        </div>
      </header>

      {/* Operations Sidebar (Persistent on desktop, Drawer on mobile) */}
      <AdminSidebar
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      {/* Main Operations Content View */}
      <main className="flex-1 p-3 sm:p-6 lg:p-8 md:h-full md:overflow-y-auto w-full min-w-0 pb-safe">
        {path === '/admin' && (
          <AdminDashboardPage
            onNavigateTab={(tab) => {
              if (tab === 'dashboard') navigate('/admin');
              else if (tab === 'pos') navigate('/admin/pos');
              else if (tab === 'products') navigate('/admin/products');
              else if (tab === 'inventory') navigate('/admin/inventory');
              else if (tab === 'expiry') navigate('/admin/expiry');
              else if (tab === 'orders') navigate('/admin/orders');
              else if (tab === 'sales') navigate('/admin/sales');
              else if (tab === 'procurement') navigate('/admin/purchases');
              else if (tab === 'customers') navigate('/admin/customers');
              else if (tab === 'analytics') navigate('/admin/analytics');
            }}
            onViewSaleReceipt={setActiveReceiptSale}
            onViewSaleInvoice={setActiveInvoiceSale}
          />
        )}
        {path === '/admin/pos' && <PosTerminalPage />}
        {path === '/admin/products' && <ProductsManagementPage />}
        {path === '/admin/products/new' && <NewProductPage />}
        {path === '/admin/categories' && <CategoriesManagementPage />}
        {path === '/admin/brands' && <BrandsManagementPage />}
        {path === '/admin/inventory' && <InventoryManagementPage />}
        {path === '/admin/expiry' && <ExpiryTrackerPage />}
        {(path === '/admin/orders' ||
          path.startsWith('/admin/orders/') ||
          path === '/admin/shipments' ||
          path === '/admin/dispatch' ||
          path === '/admin/exceptions' ||
          path === '/admin/returns' ||
          path === '/admin/settings/shipping') && <AdminOrdersDispatchPage />}
        {path === '/admin/sales' && <SalesInvoicesPage />}
        {path === '/admin/ledger' && <LedgerManagementPage />}
        {(path === '/admin/purchases' || path === '/admin/suppliers' || path === '/admin/procurement') && <ProcurementPage />}
        {path === '/admin/customers' && <CustomersCreditPage />}
        {path === '/admin/analytics' && <AnalyticsPage />}
        {path === '/admin/reorder' && <ReorderPlannerPage />}
        {path === '/admin/activity' && <ActivityLogPage />}
        {!KNOWN_ADMIN_PATHS.has(path) && !path.startsWith('/admin/orders/') && (
          <div className="max-w-md mx-auto mt-16 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <h1 className="text-base font-bold text-slate-900">Page not found</h1>
            <p className="text-xs text-slate-500">{path} isn't a page in the back office.</p>
            <button type="button" onClick={() => navigate('/admin')} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer">Back to dashboard</button>
          </div>
        )}
      </main>
    </div>
  );
};
