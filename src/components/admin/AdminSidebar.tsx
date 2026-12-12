import React from 'react';
import { db } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { ChevronRight, X, Search } from 'lucide-react';
import { openCommandPalette } from './CommandPalette';

export type AdminTab =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'expiry'
  | 'orders'
  | 'sales'
  | 'procurement'
  | 'customers'
  | 'analytics';

interface NavSection {
  title: string;
  items: {
    href: string;
    label: string;
    badge?: number;
    badgeColor?: string;
    isAccent?: boolean;
  }[];
}

interface AdminSidebarProps {
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const { currentProfile, currentRole, logoutStaff } = useAuth();
  const { path, navigate } = useRouter();

  const valuation = db.getInventoryValuation();
  const expiring = db.getExpiringBatches();
  const criticalExpiryCount = expiring.filter((e) => e.urgency === 'CRITICAL').length;

  const SECTIONS: NavSection[] = [
    {
      title: 'OVERVIEW',
      items: [
        { href: '/admin', label: 'Dashboard' },
      ],
    },
    {
      title: 'SALES',
      items: [
        { href: '/admin/pos', label: 'Point of sale' },
        { href: '/admin/orders', label: 'Orders & delivery' },
        { href: '/admin/sales', label: 'Sales & invoices' },
      ],
    },
    {
      title: 'CATALOG',
      items: [
        { href: '/admin/products', label: 'Products' },
        { href: '/admin/products/new', label: 'New product', isAccent: true },
      ],
    },
    {
      title: 'INVENTORY',
      items: [
        {
          href: '/admin/inventory',
          label: 'Stock',
          badge: valuation.lowStockCount > 0 ? valuation.lowStockCount : undefined,
          badgeColor: 'bg-rose-500 text-white',
        },
        {
          href: '/admin/expiry',
          label: 'Expiry',
          badge: criticalExpiryCount > 0 ? criticalExpiryCount : undefined,
          badgeColor: 'bg-amber-500 text-white',
        },
        { href: '/admin/reorder', label: 'Reorder' },
      ],
    },
    {
      title: 'PROCUREMENT',
      items: [
        { href: '/admin/suppliers', label: 'Suppliers' },
        { href: '/admin/purchases', label: 'Purchases' },
      ],
    },
    {
      title: 'CUSTOMERS',
      items: [
        { href: '/admin/customers', label: 'Customers & credit' },
        { href: '/admin/ledger', label: 'Ledger' },
      ],
    },
    {
      title: 'ANALYTICS',
      items: [
        { href: '/admin/analytics', label: 'Profit & loss' },
        { href: '/admin/activity', label: 'Activity' },
      ],
    },
  ];

  const handleNavigate = (href: string) => {
    navigate(href);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const renderNavContent = (isMobileView: boolean) => (
    <>
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center text-white font-semibold text-xs shadow-sm shrink-0">
            SNS
          </div>
          <div>
            <h2 className="font-semibold text-white text-xs tracking-tight font-heading">
              SNS FOODS
            </h2>
            <span className="text-[9px] text-amber-400 font-bold tracking-wider uppercase block">
              Back office
            </span>
          </div>
        </div>

        {isMobileView && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors touch-target cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Staff Profile Card */}
      <div className="px-3 py-2.5 mx-3 my-2 bg-slate-800/70 rounded-xl border border-slate-700/60 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-amber-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
          {currentProfile.full_name.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <span className="font-bold text-xs text-white truncate block">
            {currentProfile.full_name}
          </span>
          <span className="text-[9px] text-amber-400 font-semibold uppercase tracking-wider block">
            {currentRole.replace(/_/g, ' ')}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => { onCloseMobile?.(); openCommandPalette(); }}
        className="mx-3 mb-1 px-3 py-2 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs text-slate-400 hover:text-white flex items-center gap-2 cursor-pointer"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="flex-1 text-left">Search</span>
        <kbd className="text-[10px] text-slate-500">⌘K</kbd>
      </button>

      {/* Grouped Navigation List */}
      <nav className="flex-1 px-3 space-y-4 overflow-y-auto py-2">
        {SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2.5 py-1">
              {section.title}
            </h3>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isExact = path === item.href;
                const isSubPath =
                  item.href !== '/admin' &&
                  item.href !== '/admin/products' &&
                  path.startsWith(`${item.href}/`);
                const isProductSub =
                  item.href === '/admin/products' &&
                  (path === '/admin/categories' ||
                    path === '/admin/brands' ||
                    (path.startsWith('/admin/products/') && path !== '/admin/products/new'));
                const isOrderSub =
                  item.href === '/admin/orders' &&
                  (path === '/admin/shipments' ||
                    path === '/admin/dispatch' ||
                    path === '/admin/exceptions' ||
                    path === '/admin/returns' ||
                    path === '/admin/settings/shipping' ||
                    path.startsWith('/admin/orders/'));
                const isActive = isExact || isSubPath || isProductSub || isOrderSub;

                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleNavigate(item.href)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
 isActive
 ? 'bg-amber-600 text-white shadow-xs font-bold'
 : item.isAccent
 ? 'text-amber-400 hover:text-white hover:bg-slate-800 font-bold'
 : 'text-slate-400 hover:text-white hover:bg-slate-800'
 }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
 item.badgeColor || 'bg-slate-700 text-white'
 }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Return & Logout Links */}
      <div className="p-3 border-t border-slate-800 space-y-1">
        <button
          type="button"
          onClick={() => handleNavigate('/')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            
            <span>Return to Storefront</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={async () => {
            await logoutStaff();
            handleNavigate('/admin/login');
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-950/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            
            <span>Sign out</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-rose-400/60" />
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-900 text-slate-300 flex-col shrink-0 h-full border-r border-slate-800 font-sans z-30">
        {renderNavContent(false)}
      </aside>

      {/* 2. Mobile Slide-Over Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-900 text-slate-300 flex flex-col shrink-0 h-full shadow-sm z-10 animate-in slide-in-from-left duration-200">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
