import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingBag, Search, User, Menu, X, Store } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { RoleSwitcher } from './RoleSwitcher';
import { db } from '../../services/db';

export const Navbar: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { isStaff, currentProfile, staffSession } = useAuth();
  const { path, navigate, isAdmin } = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchExpanded, setIsMobileSearchExpanded] = useState(false);
  const [isScrolledIntoStore, setIsScrolledIntoStore] = useState(false);

  // Monitor scroll for full-bleed transparent header on homepage
  useEffect(() => {
    if (path !== '/') {
      setIsScrolledIntoStore(true);
      return;
    }
    // Switch to the light header once the store section reaches the top (measured at most once per frame).
    let frame = 0;
    const check = () => {
      frame = 0;
      const store = document.getElementById('store');
      setIsScrolledIntoStore(store ? store.getBoundingClientRect().top <= 90 : window.scrollY > 3600);
    };
    const handleScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [path]);

  const isTransparent = path === '/' && !isScrolledIntoStore;

  // Lock body scroll & handle Escape key when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsMobileMenuOpen(false);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isMobileMenuOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [path]);

  const categories = db.getCategories();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/groceries?q=${encodeURIComponent(searchQuery.trim())}`);
      setIsMobileMenuOpen(false);
      setIsMobileSearchExpanded(false);
    }
  };

  const handleNavClick = (href: string) => {
    if (href === '/#story') {
      if (path !== '/') {
        navigate('/');
        setTimeout(() => {
          const el = document.getElementById('story');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      } else {
        const el = document.getElementById('story');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(href);
  };

  const navLinks = [
    { label: 'Shop', href: '/groceries' },
    { label: 'Our Story', href: '/#story' },
    { label: 'Track Order', href: '/orders' },
  ];

  return (
    <header className={`${isTransparent ? 'fixed top-0 left-0 right-0 z-40 bg-transparent' : 'sticky top-0 z-40 bg-white/95 border-b border-slate-200 shadow-2xs'} transition-all duration-300`}>
      {/* 1. Top Consumer Announcement Bar (Responsive, No Overflow) */}
      <div className={`${isTransparent ? 'bg-stone-950 text-amber-200/90' : ' bg-amber-950 text-slate-300'} px-3 sm:px-4 py-1.5 text-xs flex justify-between items-center overflow-hidden transition-colors`}>
        <div className="flex items-center gap-2 truncate">
          
          <span className="text-[11px] sm:text-xs font-semibold text-amber-300 truncate">
            Free delivery on orders above ₹499
          </span>
          <span className={`hidden md:inline ${isTransparent ? 'text-white/20' : 'text-slate-600'}`}>|</span>
          <span className={`hidden md:inline text-[11px] ${isTransparent ? 'text-stone-300' : 'text-slate-400'}`}>
            Old-crop rice, unpolished dals, cold-pressed oils
          </span>
        </div>

        {/* Desktop Operations Portals */}
        <div className="hidden sm:flex items-center gap-2 shrink-0 text-xs">
          <button
            onClick={() => navigate(staffSession?.role === 'OWNER' || staffSession?.role === 'ADMIN' ? '/admin' : '/admin/login')}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium text-[11px] transition-colors cursor-pointer ${
 isTransparent
 ? 'bg-white/10 hover:bg-white/20 text-stone-200 hover:text-white border border-white/10'
 : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
 }`}
          >
            
            <span>Back office</span>
          </button>
          <button
            onClick={() => navigate(staffSession ? '/admin/pos' : '/pos/login')}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium text-[11px] transition-colors cursor-pointer ${
 isTransparent
 ? 'bg-white/10 hover:bg-white/20 text-stone-200 hover:text-white border border-white/10'
 : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
 }`}
          >
            
            <span>POS Counter</span>
          </button>
        </div>
      </div>

      {/* 2. Main Consumer Navigation Bar */}
      <div className={`${isTransparent ? 'mt-2 sm:mt-3 w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] rounded-2xl bg-stone-950/92' : 'w-full'} max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-15 sm:h-18 flex items-center justify-between gap-2 sm:gap-4 transition-all duration-300`}>
        {/* Left: Mobile Menu Toggle + Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className={`lg:hidden p-2 -ml-1 rounded-xl transition-colors touch-target cursor-pointer ${
 isTransparent ? 'text-stone-100 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'
 }`}
            aria-label="Toggle Navigation Menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Brand Logo */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 sm:gap-3 text-left group focus:outline-none cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-600 flex items-center justify-center text-white font-semibold text-base sm:text-lg shadow-sm transition-transform shrink-0">
              SNS
            </div>
            <div className="truncate">
              <div className="flex items-center gap-1.5">
                <span className={`font-semibold text-sm sm:text-lg tracking-tight font-heading ${isTransparent ? 'text-[#fbf5e9]' : 'text-slate-900'}`}>
                  SNS
                </span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${isTransparent ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-amber-100 text-amber-900'}`}>
                  FOODS
                </span>
              </div>
              <p className={`text-[10px] sm:text-[11px] font-medium tracking-tight hidden xs:block truncate ${isTransparent ? 'text-stone-300' : 'text-slate-500'}`}>
                Rice, dals and kitchen staples
              </p>
            </div>
          </button>
        </div>

        {/* Center: Desktop Navigation Links */}
        {!isAdmin && (
          <nav className="hidden lg:flex items-center gap-1 text-xs font-semibold">
            {navLinks.map((link) => {
              const isActive = path === link.href;
              return (
                <button
                  key={link.href}
                  onClick={() => handleNavClick(link.href)}
                  className={`px-3 py-2 rounded-xl transition-colors duration-150 cursor-pointer ${
 isActive
 ? isTransparent
 ? 'text-amber-300 bg-white/15 font-bold'
 : 'text-amber-900 bg-amber-50 font-bold'
 : isTransparent
 ? 'text-stone-200 hover:text-white hover:bg-white/10'
 : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
 }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Action Icons: Search, Account, Cart */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Desktop Search */}
          {!isAdmin && (
            <form onSubmit={handleSearchSubmit} className="hidden md:flex relative w-48 lg:w-60">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${isTransparent ? 'text-stone-300' : 'text-slate-400'}`} />
              <input
                type="text"
                placeholder="Search rice, dal, oil..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full text-xs rounded-lg pl-9 pr-3 py-2 transition-colors duration-150 focus:outline-2 focus:outline-amber-600 ${
 isTransparent
 ? 'bg-black/35 border border-white/20 text-white placeholder-stone-400 focus:bg-black/60 focus:border-amber-400'
 : 'bg-stone-50 border border-stone-500 focus:border-amber-600 focus:bg-white text-stone-900 placeholder-stone-500'
 }`}
              />
            </form>
          )}

          {/* Mobile Search Toggle Button */}
          {!isAdmin && (
            <button
              onClick={() => setIsMobileSearchExpanded(!isMobileSearchExpanded)}
              className={`md:hidden p-2 rounded-xl transition-colors touch-target cursor-pointer ${
 isTransparent ? 'text-stone-100 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'
 }`}
              aria-label="Search items"
            >
              <Search className={`w-5 h-5 ${isTransparent ? 'text-stone-200' : 'text-slate-600'}`} />
            </button>
          )}

          {/* Account Link */}
          {!isAdmin && (
            <button
              onClick={() => navigate('/account')}
              className={`p-2 sm:p-2.5 rounded-xl transition-[background-color,transform] duration-150 ease-out flex items-center gap-1.5 text-xs font-bold touch-target cursor-pointer ${
 path === '/account'
 ? 'bg-amber-50 text-amber-900'
 : isTransparent
 ? 'text-stone-200 hover:text-white hover:bg-white/10'
 : 'text-slate-700 hover:bg-slate-100'
 }`}
              title="My Account"
              aria-label="My Account"
            >
              <User className={`w-5 h-5 ${isTransparent ? 'text-stone-200' : 'text-slate-600'}`} />
              <span className="hidden xl:inline">Account</span>
            </button>
          )}

          {/* Cart Trigger Button */}
          {!isAdmin && (
            <button
              onClick={() => setIsCartOpen(true)}
              className={`relative p-2 sm:p-2.5 rounded-2xl transition-[background-color,transform] duration-150 ease-out flex items-center justify-center focus:outline-none cursor-pointer touch-target ${
 isTransparent
 ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
 : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
 }`}
              aria-label="Shopping Cart"
            >
              <ShoppingBag className={`w-5 h-5 ${isTransparent ? 'text-amber-400' : 'text-amber-700'}`} />
              {totalItems > 0 && (
                <span data-cart-badge="true" className="absolute -top-1 -right-1 bg-amber-600 text-white font-semibold text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-xs tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 3. Mobile Search Dropdown Bar (when toggled on mobile) */}
      {isMobileSearchExpanded && (
        <div className="md:hidden px-3 py-2 bg-slate-50 border-t border-slate-200 animate-in slide-in-from-top-1 duration-150">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              placeholder="Search rice, dal, oil..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-300 focus:border-amber-500 text-xs rounded-xl pl-9 pr-9 py-2.5 text-slate-800 placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>
        </div>
      )}

      {/* 4. Full Mobile Navigation Slide-Over Drawer (Portaled to document.body to escape header stacking context) */}
      {isMobileMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Backdrop */}
            <div
              data-drawer-backdrop="true"
              className="fixed inset-0 bg-slate-900/92 transition-opacity"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-hidden="true"
            />

            {/* Drawer Body */}
            <div data-drawer-body="true" className="relative w-[85vw] max-w-sm bg-white h-dvh max-h-screen shadow-sm flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-200 z-10 pt-safe pb-safe">
              <div className="p-4 space-y-4">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-600 text-white font-semibold text-sm flex items-center justify-center shadow-xs">
                      SNS
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-slate-900 font-heading">
                        SNS Foods
                      </h3>
                      <span className="text-[10px] text-amber-700 font-semibold">
                        Rice, dals and kitchen staples
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 touch-target cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Mobile Drawer Search */}
                <form onSubmit={handleSearchSubmit} className="relative w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search groceries..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 focus:border-amber-500 focus:bg-white text-xs rounded-xl pl-9 pr-3 py-2.5 text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </form>

                {/* Primary Store Navigation */}
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 block">
                    Storefront
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
 path === '/' ? 'bg-amber-100 text-amber-900' : 'text-slate-700 hover:bg-slate-50'
 }`}
                  >
                    
                    <span>Home</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigate('/groceries');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
 (path === '/groceries' || path === '/grocerys') ? 'bg-amber-100 text-amber-900' : 'text-slate-700 hover:bg-slate-50'
 }`}
                  >
                    <span>All groceries</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigate('/orders');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
 path === '/orders' ? 'bg-amber-100 text-amber-900' : 'text-slate-700 hover:bg-slate-50'
 }`}
                  >
                    
                    <span>Track my orders</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleNavClick('/#story');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    
                    <span>Our story</span>
                  </button>
                </div>

                {/* Categories Shortcuts */}
                <div className="space-y-1 pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 block">
                    Categories
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/rice');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
 path === '/rice'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
 }`}
                    >
                      Aged Rice
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/pulses');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
 path === '/pulses'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
 }`}
                    >
                      Dals & Pulses
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/oils');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
 path === '/oils'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
 }`}
                    >
                      Edible Oils
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/flours');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
 path === '/flours'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
 }`}
                    >
                      Chakki Atta
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/spices');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
 path === '/spices'
 ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
 : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
 }`}
                    >
                      Spices & Staples
                    </button>
                  </div>
                </div>
              </div>

              {/* Mobile Drawer Footer: Staff OS + Profile + Role Switcher */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3 pb-8">
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/admin');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-900 text-amber-400 font-semibold text-xs shadow-sm cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    
                    <span>Open back office</span>
                  </button>
                )}

                <div className="flex flex-col gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/account');
                      setIsMobileMenuOpen(false);
                    }}
                    className="font-bold text-slate-700 hover:text-amber-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{currentProfile.full_name.split(' ')[0]}'s Account</span>
                  </button>

                  <div className="pt-2 border-t border-slate-100 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/admin/login');
                        setIsMobileMenuOpen(false);
                      }}
                      className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors cursor-pointer text-center"
                    >
                      Admin Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/pos/login');
                        setIsMobileMenuOpen(false);
                      }}
                      className="flex-1 py-2 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-bold transition-colors cursor-pointer text-center"
                    >
                      POS Login
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};
