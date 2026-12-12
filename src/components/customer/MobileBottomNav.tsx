import React from 'react';
import { useRouter } from '../../context/RouterContext';
import { useCart } from '../../context/CartContext';
import { Home } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const { path, navigate, isAdmin } = useRouter();
  const { totalItems, setIsCartOpen } = useCart();
  const [isScrolledIntoStore, setIsScrolledIntoStore] = React.useState(false);

  const isHome = path === '/';
  const isShop = path === '/grocerys' || path.startsWith('/products/');
  const isOrders = path === '/orders';

  React.useEffect(() => {
    if (!isHome) {
      setIsScrolledIntoStore(true);
      return;
    }
    const handleScroll = () => {
      // 4300px is cinematic scroll distance. Near the end (3600px), transition to light navbar
      setIsScrolledIntoStore(window.scrollY > 3600);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHome]);

  // If in admin mode, do not render consumer storefront bottom nav
  if (isAdmin) return null;

  const isTransparent = isHome && !isScrolledIntoStore;

  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className={`fixed bottom-0 left-0 right-0 z-40 pb-safe lg:hidden transition-colors duration-300 ${
 isTransparent
 ? 'bg-black/60 backdrop-blur-md border-t border-white/10 text-stone-300'
 : 'bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]'
 }`}
    >
      <div className="grid grid-cols-4 h-14 items-center px-2">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className={`flex flex-col items-center justify-center py-1 transition-transform cursor-pointer ${
 isHome
 ? isTransparent
 ? 'text-amber-400 font-bold'
 : 'text-amber-700 font-bold'
 : isTransparent
 ? 'text-stone-400 hover:text-stone-200'
 : 'text-slate-500 hover:text-slate-800'
 }`}
        >
          <div
            className={`p-1 rounded-xl transition-colors ${
 isHome
 ? isTransparent
 ? 'bg-amber-500/20 text-amber-300'
 : 'bg-amber-100 text-amber-800'
 : ''
 }`}
          >
            
          </div>
          <span className="text-[10px] tracking-tight mt-0.5">Home</span>
        </button>

        {/* 2. Shop */}
        <button
          type="button"
          onClick={() => navigate('/groceries')}
          className={`flex flex-col items-center justify-center py-1 transition-transform cursor-pointer ${
 isShop
 ? isTransparent
 ? 'text-amber-400 font-bold'
 : 'text-amber-700 font-bold'
 : isTransparent
 ? 'text-stone-400 hover:text-stone-200'
 : 'text-slate-500 hover:text-slate-800'
 }`}
        >
          <div
            className={`p-1 rounded-xl transition-colors ${
 isShop
 ? isTransparent
 ? 'bg-amber-500/20 text-amber-300'
 : 'bg-amber-100 text-amber-800'
 : ''
 }`}
          >
            
          </div>
          <span className="text-[10px] tracking-tight mt-0.5">Shop</span>
        </button>

        {/* 3. Orders */}
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className={`flex flex-col items-center justify-center py-1 transition-transform cursor-pointer ${
 isOrders
 ? isTransparent
 ? 'text-amber-400 font-bold'
 : 'text-amber-700 font-bold'
 : isTransparent
 ? 'text-stone-400 hover:text-stone-200'
 : 'text-slate-500 hover:text-slate-800'
 }`}
        >
          <div
            className={`p-1 rounded-xl transition-colors ${
 isOrders
 ? isTransparent
 ? 'bg-amber-500/20 text-amber-300'
 : 'bg-amber-100 text-amber-800'
 : ''
 }`}
          >
            
          </div>
          <span className="text-[10px] tracking-tight mt-0.5">Orders</span>
        </button>

        {/* 4. Cart Trigger with live badge */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className={`flex flex-col items-center justify-center py-1 transition-transform cursor-pointer relative ${
 isTransparent ? 'text-stone-300' : 'text-slate-600 hover:text-amber-800'
 }`}
          aria-label="Open Cart"
        >
          <div className="relative p-1 rounded-xl">
            
            {totalItems > 0 && (
              <span
                data-cart-badge="true"
                className="absolute -top-1 -right-1.5 bg-amber-600 text-white font-semibold text-[10px] w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-xs tabular-nums"
              >
                {totalItems}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] font-bold tracking-tight mt-0.5 ${
 isTransparent ? 'text-stone-300' : 'text-amber-800'
 }`}
          >
            Cart
          </span>
        </button>
      </div>
    </nav>
  );
};
