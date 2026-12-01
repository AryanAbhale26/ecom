import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { BagUIProvider, useBagUI } from '../../contexts/BagUIContext';
import BagDrawer from '../bag/BagDrawer';

const navLink = ({ isActive }: { isActive: boolean }) =>
  `py-3 text-[#151413] no-underline underline-offset-4 hover:underline max-[749px]:py-[15px] ${isActive ? 'underline' : ''}`;

const LayoutInner: React.FC = () => {
  const { isAuthenticated, logout } = useAuth();
  const { itemCount } = useCart();
  const { openBag } = useBagUI();
  const { pathname } = useLocation();
  // The runway is full-bleed; every other page keeps its usual padding.
  const fullBleed = pathname === '/';

  return (
    <div className="min-h-screen bg-white">
      <header className="relative z-50 flex h-[88px] items-center gap-8 border-0 border-b border-solid border-[#e4e4e4] bg-white px-10 font-rw text-[#151413] max-[749px]:h-[68px] max-[749px]:gap-[18px] max-[749px]:px-5">
        <Link
          to="/"
          aria-label="Luxury Boutique home"
          className="mr-auto whitespace-nowrap text-[15px] font-medium tracking-[0.02em] text-[#151413] no-underline max-[749px]:text-[13px]"
        >
          Luxury Boutique
        </Link>

        <nav aria-label="Main navigation" className="flex gap-7 font-nav text-sm font-semibold max-[749px]:gap-3.5 max-[749px]:text-[11px]">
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
              <Link to="/profile" aria-label="Your profile" className="grid h-11 w-11 place-items-center text-[#151413]">
                <AccountIcon />
              </Link>
              <button
                type="button"
                onClick={logout}
                className="h-11 cursor-pointer appearance-none border-0 bg-transparent px-2 font-rw text-xs text-[#66625c] underline-offset-4 hover:text-[#151413] hover:underline max-[749px]:hidden"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" aria-label="Sign in" className="grid h-11 w-11 place-items-center text-[#151413]">
              <AccountIcon />
            </Link>
          )}
          <button
            type="button"
            onClick={openBag}
            aria-label={`Open bag, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer appearance-none items-center justify-center gap-[5px] border-0 bg-transparent p-0 text-[#151413] max-[749px]:ml-2"
          >
            <svg width="22" height="24" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
              <path d="M4 8h16l1 16H3L4 8zM8 8V6a4 4 0 0 1 8 0v2" />
            </svg>
            <span className="font-rw text-[10px] tabular-nums">{itemCount}</span>
          </button>
        </div>
      </header>

      <main className={fullBleed ? '' : 'p-6'}>
        <Outlet />
      </main>
      <BagDrawer />
    </div>
  );
};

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
