import React, { useState, useEffect } from 'react';
import { db } from './services/db';
import { RouterProvider, useRouter } from './context/RouterContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/customer/HomePage';
import { CatalogPage } from './pages/customer/CatalogPage';
import { ProductDetailPage } from './pages/customer/ProductDetailPage';
import { CartPage } from './pages/customer/CartPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { OrdersPage } from './pages/customer/OrdersPage';
import { AccountPage } from './pages/customer/AccountPage';
import { LoginPage } from './pages/customer/LoginPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { PosLoginPage } from './pages/admin/PosLoginPage';
import { CartDrawer } from './components/customer/CartDrawer';
import { ProductDetailModal } from './components/customer/ProductDetailModal';
import { MobileBottomNav } from './components/customer/MobileBottomNav';
import { HydratedProduct, HydratedProductVariant } from './types/database';
import { useAuth } from './context/AuthContext';
import { ShieldAlert } from 'lucide-react';

function AppContent() {
  const { path, isAdmin, activeSlug, navigate } = useRouter();
  const { canAccessPath } = useAuth();

  // Modals state for quick-view
  const [selectedProductForModal, setSelectedProductForModal] = useState<HydratedProduct | null>(null);
  const [selectedVariantForModal, setSelectedVariantForModal] = useState<HydratedProductVariant | null>(null);

  // Subscribe to db state updates for reactivity
  const [, setDbVersion] = useState(0);
  useEffect(() => {
    const unsub = db.subscribe(() => {
      setDbVersion((v) => v + 1);
    });
    return () => unsub();
  }, []);

  // Redirect away from admin routes the current session can't open.
  const guardRedirect =
    isAdmin && path !== '/admin/login' && path !== '/pos/login' ? canAccessPath(path).redirectPath : undefined;
  useEffect(() => {
    if (guardRedirect) navigate(guardRedirect, { replace: true });
  }, [guardRedirect, navigate]);

  const handleOpenProductDetails = (product: HydratedProduct, variant: HydratedProductVariant) => {
    setSelectedProductForModal(product);
    setSelectedVariantForModal(variant);
  };

  // Dedicated Route 1: Admin Login
  if (path === '/admin/login') {
    return <AdminLoginPage />;
  }

  // Dedicated Route 2: Employee POS Login
  if (path === '/pos/login') {
    return <PosLoginPage />;
  }

  // If in Admin view, evaluate role-based route guard
  if (isAdmin) {
    const accessCheck = canAccessPath(path);

    if (!accessCheck.allowed) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-white font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold font-heading">Access Restricted</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {accessCheck.reason || 'Authorizing credentials...'}
            </p>
          </div>
        </div>
      );
    }

    return <AdminLayout />;
  }

  // Otherwise, render 100% pure B2C Consumer Storefront
  return (
    <div className={`min-h-screen flex flex-col font-sans selection:bg-amber-500 selection:text-white ${path === '/' ? 'bg-[#040e0a] text-stone-100' : 'bg-slate-50/60 text-slate-900'}`}>
      {/* Top Navbar */}
      <Navbar />

      {/* Cart Drawer */}
      <CartDrawer onProceedCheckout={() => navigate('/checkout')} />

      {/* Quick View Modal */}
      <ProductDetailModal
        product={selectedProductForModal}
        initialVariant={selectedVariantForModal}
        onClose={() => {
          setSelectedProductForModal(null);
          setSelectedVariantForModal(null);
        }}
      />

      {/* Storefront Main Routing Container */}
      <main className={`flex-1 w-full ${path === '/' ? '' : 'max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-20 lg:pb-8'}`}>
        {path === '/' && (
          <HomePage onOpenDetails={handleOpenProductDetails} />
        )}

        {(path === '/grocerys' || path === '/groceries' || path === '/grocery' || path === '/products' || path === '/catalog') && (
          <CatalogPage pageTitle="Groceries" onOpenDetails={handleOpenProductDetails} />
        )}

        {path === '/rice' && (
          <CatalogPage
            initialCategorySlug="rice-grains"
            pageTitle="Aged Rice Collection"
            onOpenDetails={handleOpenProductDetails}
          />
        )}

        {path === '/pulses' && (
          <CatalogPage
            initialCategorySlug="dals-pulses"
            pageTitle="Unpolished Dals & Pulses"
            onOpenDetails={handleOpenProductDetails}
          />
        )}

        {path === '/oils' && (
          <CatalogPage
            initialCategorySlug="edible-oils-ghee"
            pageTitle="Edible Oils & Pure Ghee"
            onOpenDetails={handleOpenProductDetails}
          />
        )}

        {path === '/flours' && (
          <CatalogPage
            initialCategorySlug="atta-flours"
            pageTitle="Chakki Fresh Atta & Flours"
            onOpenDetails={handleOpenProductDetails}
          />
        )}

        {path === '/spices' && (
          <CatalogPage
            initialCategorySlug="sugar-spices"
            pageTitle="Pure Spices & Staples"
            onOpenDetails={handleOpenProductDetails}
          />
        )}

        {activeSlug && (
          <ProductDetailPage slug={activeSlug} />
        )}

        {path === '/cart' && (
          <CartPage />
        )}

        {path === '/checkout' && (
          <CheckoutPage />
        )}

        {path === '/orders' && (
          <OrdersPage />
        )}

        {path === '/account' && (
          <AccountPage />
        )}

        {path === '/login' && (
          <LoginPage />
        )}

        {/* Fallback for unknown customer routes */}
        {path !== '/' &&
          path !== '/grocerys' &&
          path !== '/groceries' &&
          path !== '/grocery' &&
          path !== '/rice' &&
          path !== '/pulses' &&
          path !== '/oils' &&
          path !== '/flours' &&
          path !== '/spices' &&
          !activeSlug &&
          path !== '/cart' &&
          path !== '/checkout' &&
          path !== '/orders' &&
          path !== '/account' &&
          path !== '/login' && (
            <HomePage onOpenDetails={handleOpenProductDetails} />
          )}
      </main>

      {/* Consumer Footer */}
      <Footer />

      {/* Mobile Bottom Navigation Bar (Consumer Storefront) */}
      <MobileBottomNav />
    </div>
  );
}

export function App() {
  return (
    <RouterProvider>
      <AppContent />
    </RouterProvider>
  );
}

export default App;
