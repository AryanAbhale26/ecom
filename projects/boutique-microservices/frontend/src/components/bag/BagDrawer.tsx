import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useBagUI } from '../../contexts/BagUIContext';
import { BTN_RESET, formatPrice, useEscapeKey } from '../runway/utils';

/** Slide-out bag. Reads and writes the app's existing CartContext — no separate cart. */
const BagDrawer: React.FC = () => {
  const { items, total, itemCount, updateQuantity, removeItem } = useCart();
  const { isBagOpen, closeBag } = useBagUI();
  const navigate = useNavigate();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeKey(isBagOpen, closeBag);

  useEffect(() => {
    if (!isBagOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isBagOpen]);

  if (!isBagOpen) return null;

  const goToCheckout = () => {
    closeBag();
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-[1400] font-sans">
      <div className="absolute inset-0 animate-fade-up bg-[#181715]/40" onClick={closeBag} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="bag-title"
        className="absolute inset-y-0 right-0 flex w-full max-w-[420px] animate-slide-in-right flex-col bg-canvas shadow-[0_0_60px_rgba(20,20,19,0.12)]"
      >
        <header className="flex items-center justify-between border-0 border-b border-solid border-hairline px-6 py-5">
          <h2 id="bag-title" className="m-0 font-serif text-[28px] font-normal tracking-[-0.01em] text-ink">
            Bag <span className="font-sans text-sm font-normal text-muted">({itemCount})</span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeBag}
            aria-label="Close bag"
            className={`${BTN_RESET} grid h-10 w-10 place-items-center rounded-full bg-transparent text-ink hover:bg-surface-card`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="m-0 font-serif text-[22px] text-ink">Your bag is empty</p>
            <p className="m-0 mt-2 text-sm text-muted">Pieces you add from a look will appear here.</p>
            <Link
              to="/"
              onClick={closeBag}
              className="mt-6 rounded-md bg-coral px-5 py-3 text-sm font-medium text-white no-underline hover:bg-coral-active"
            >
              Try the look
            </Link>
          </div>
        ) : (
          <>
            <ul className="m-0 flex-1 list-none divide-y divide-solid divide-hairline-soft overflow-y-auto px-6 py-2">
              {items.map(item => (
                <li key={item.lineId} className="flex gap-4 border-0 py-4">
                  <img src={item.imageUrl} alt="" className="h-24 w-[72px] flex-none rounded-md bg-surface-card object-cover" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <p className="m-0 line-clamp-2 text-sm font-medium leading-snug text-ink">{item.name}</p>
                      <p className="m-0 flex-none text-sm text-ink">
                        {formatPrice(Number(item.price) * item.quantity)}
                      </p>
                    </div>
                    <p className="m-0 mt-1 text-xs text-muted">
                      {item.size ? `Size ${item.size}` : 'One size'} · {formatPrice(item.price)} each
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full border border-solid border-hairline">
                        <QtyBtn
                          label={`Decrease quantity of ${item.name}`}
                          disabled={item.quantity <= 1}
                          onClick={() => updateQuantity(item.lineId, item.quantity - 1)}
                        >
                          <path d="M5 12h14" />
                        </QtyBtn>
                        <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">
                          {item.quantity}
                        </span>
                        <QtyBtn
                          label={`Increase quantity of ${item.name}`}
                          disabled={item.inventory > 0 && item.quantity >= item.inventory}
                          onClick={() => updateQuantity(item.lineId, item.quantity + 1)}
                        >
                          <path d="M12 5v14M5 12h14" />
                        </QtyBtn>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.lineId)}
                        className={`${BTN_RESET} bg-transparent text-xs text-muted underline underline-offset-4 hover:text-ink`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="border-0 border-t border-solid border-hairline px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-body">Subtotal</span>
                <span className="text-lg font-medium text-ink">{formatPrice(total)}</span>
              </div>
              <p className="m-0 mt-1 text-xs text-muted">Shipping and tax are added at checkout.</p>
              <button
                type="button"
                onClick={goToCheckout}
                className={`${BTN_RESET} mt-4 h-12 w-full rounded-md bg-coral text-sm font-medium text-white transition-colors hover:bg-coral-active active:bg-coral-active`}
              >
                Checkout
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
};

const QtyBtn: React.FC<{ label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }> = ({
  label,
  disabled,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className={`${BTN_RESET} grid h-9 w-9 place-items-center rounded-full bg-transparent text-ink hover:bg-surface-card disabled:cursor-not-allowed disabled:opacity-30`}
  >
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      {children}
    </svg>
  </button>
);

export default BagDrawer;
