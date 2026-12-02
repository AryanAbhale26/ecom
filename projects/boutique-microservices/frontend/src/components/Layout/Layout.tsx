import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { BagUIProvider, useBagUI } from '../../contexts/BagUIContext';
import BagDrawer from '../bag/BagDrawer';

const navLink = ({ isActive }: { isActive: boolean }) =>
  `py-3 text-[#141413] no-underline underline-offset-4 hover:underline max-[749px]:py-[15px] ${isActive ? 'underline' : ''}`;

const LayoutInner: React.FC = () => {
  const { isAuthenticated, logout } = useAuth();
  const { itemCount } = useCart();
  const { openBag } = useBagUI();
  const { pathname } = useLocation();
  // The runway is full-bleed; every other page keeps its usual padding.
  const fullBleed = pathname === '/';

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="relative z-50 flex h-[88px] items-center gap-8 border-0 border-b border-solid border-[#ebe6df] bg-canvas px-10 font-rw text-[#141413] max-[749px]:h-[68px] max-[749px]:gap-[18px] max-[749px]:px-5">
        <Link
          to="/"
          aria-label="Luxury Boutique home"
          className="mr-auto whitespace-nowrap font-serif text-[24px] font-normal leading-none tracking-[-0.01em] text-ink no-underline max-[749px]:text-[19px]"
        >
          Luxury Boutique
        </Link>

        <nav aria-label="Main navigation" className="flex gap-7 font-nav text-sm font-medium max-[749px]:gap-3.5 max-[749px]:text-[11px]">
          <NavLink to="/" end className={navLink}>
            Home
          </NavLink>
          <NavLink to="/products" className={navLink}>
            Shop
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/orders" className={args => `${navLink(args)} max-[749px]:hidden`}>
              Orders
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-1">
          {isAuthenticated ? (
            <>
              <Link to="/profile" aria-label="Your profile" className="grid h-11 w-11 place-items-center text-[#141413]">
                <AccountIcon />
              </Link>
              <button
                type="button"
                onClick={logout}
                className="h-11 cursor-pointer appearance-none border-0 bg-transparent px-2 font-rw text-xs text-[#6c6a64] underline-offset-4 hover:text-[#141413] hover:underline max-[749px]:hidden"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" aria-label="Sign in" className="grid h-11 w-11 place-items-center text-[#141413]">
              <AccountIcon />
            </Link>
          )}
          <button
            type="button"
            onClick={openBag}
            aria-label={`Open bag, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer appearance-none items-center justify-center gap-[5px] border-0 bg-transparent p-0 text-[#141413] max-[749px]:ml-2"
          >
            <svg width="22" height="24" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
              <path d="M4 8h16l1 16H3L4 8zM8 8V6a4 4 0 0 1 8 0v2" />
            </svg>
            <span className="font-rw text-[10px] tabular-nums">{itemCount}</span>
          </button>
        </div>
      </header>

      <main className={`flex-1 ${fullBleed ? '' : 'p-6'}`}>
        <Outlet />
      </main>
      <SiteFooter />
      <BagDrawer />
    </div>
  );
};

const footerLink = 'text-[14px] text-on-dark-soft no-underline hover:text-on-dark';

const SiteFooter: React.FC = () => (
  <footer className="bg-surface-dark px-10 py-16 font-sans text-on-dark-soft max-[749px]:px-5 max-[749px]:py-12">
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-start justify-between gap-10">
      <div className="max-w-[32ch]">
        <p className="m-0 font-serif text-[28px] leading-[1.2] tracking-[-0.3px] text-on-dark">Luxury Boutique</p>
        <p className="m-0 mt-3 text-[14px] leading-[1.55]">Complete looks, styled piece by piece.</p>
      </div>
      <nav aria-label="Footer" className="flex gap-16 max-[749px]:gap-10">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[12px] font-medium uppercase tracking-[1.5px] text-on-dark">Shop</p>
          <Link to="/" className={footerLink}>Try the look</Link>
          <Link to="/products" className={footerLink}>All pieces</Link>
          <Link to="/cart" className={footerLink}>Your bag</Link>
        </div>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[12px] font-medium uppercase tracking-[1.5px] text-on-dark">Account</p>
          <Link to="/profile" className={footerLink}>Profile</Link>
          <Link to="/orders" className={footerLink}>Orders</Link>
        </div>
      </nav>
    </div>
  </footer>
);

const AccountIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6" />
  </svg>
);

const Layout: React.FC = () => (
  <BagUIProvider>
    <LayoutInner />
  </BagUIProvider>
);

export default Layout;
