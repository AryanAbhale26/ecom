import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { priceOrder } from '../../config/pricing';
import { formatPrice } from '../../components/runway/utils';
import { orderService } from '../../services/orderService';
import { apiError, loadRazorpay, paymentService, RazorpaySuccess } from '../../services/paymentService';

type Stage = 'idle' | 'creating' | 'paying' | 'verifying';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checkout asks for nothing: the buyer is the signed-in account (route is protected),
 * and Razorpay's own window takes the payment by UPI (QR / app) or debit card.
 */
const RAZORPAY_METHODS = {
  display: {
    blocks: {
      upi: { name: 'Pay with UPI', instruments: [{ method: 'upi', flows: ['qr', 'intent'] }] },
      card: { name: 'Pay with debit card', instruments: [{ method: 'card', types: ['debit'] }] },
    },
    sequence: ['block.upi', 'block.card'],
    preferences: { show_default_blocks: false },
  },
};

const Checkout: React.FC = () => {
  const { items, total, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stage, setStage] = useState<Stage>('idle');
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  // One order per bag: if the shopper closes Razorpay and tries again, re-use it.
  const placed = useRef<{ orderId: string; signature: string } | null>(null);
  const bagSignature = useMemo(() => items.map(i => `${i.lineId}x${i.quantity}`).join('|'), [items]);
  const pricing = priceOrder(total);
  const busy = stage !== 'idle';
  const unbuyable = items.filter(i => !UUID_RE.test(i.id));
  const name = user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() : '';

  const pay = async () => {
    if (busy) return;
    setMessage(null);
    if (unbuyable.length) {
      setMessage({ tone: 'error', text: `${unbuyable.map(i => i.name).join(', ')} can’t be bought yet. Remove it from your bag to continue.` });
      return;
    }

    try {
      // 1. Save the order (server prices it from the catalog and takes the buyer from the session).
      let orderId = placed.current?.signature === bagSignature ? placed.current.orderId : '';
      if (!orderId) {
        setStage('creating');
        const order = await orderService.createOrder({
          items: items.map(i => ({ productId: i.id, quantity: i.quantity, ...(i.size ? { size: i.size } : {}) })),
        });
        orderId = order.id;
        placed.current = { orderId, signature: bagSignature };
      }

      // 2. Razorpay order + script.
      const [rp] = await Promise.all([paymentService.createRazorpayOrder(orderId), loadRazorpay()]);

      // 3. Razorpay's secure window: UPI or debit card.
      setStage('paying');
      let lastFailure = '';
      const Razorpay = (window as any).Razorpay;
      const checkout = new Razorpay({
        key: rp.keyId,
        order_id: rp.razorpayOrderId,
        amount: rp.amount,
        currency: rp.currency,
        name: 'Luxury Boutique',
        description: `Order ${orderId.slice(0, 8).toUpperCase()}`,
        prefill: { name, email: user?.email ?? '' },
        notes: { orderId },
        theme: { color: '#cc785c' },
        config: RAZORPAY_METHODS,
        handler: async (response: RazorpaySuccess) => {
          // 4. Server verifies Razorpay's signature before anything is marked paid.
          setStage('verifying');
          try {
            await paymentService.verifyRazorpayPayment(orderId, response);
            clearCart();
            placed.current = null;
            navigate(`/order/${orderId}`, { replace: true });
          } catch (err) {
            setStage('idle');
            setMessage({ tone: 'error', text: apiError(err, 'We couldn’t confirm your payment. Don’t pay again — contact us with your order number.') });
          }
        },
        modal: {
          ondismiss: () => {
            setStage(s => (s === 'paying' ? 'idle' : s));
            setMessage(
              lastFailure
                ? { tone: 'error', text: `${lastFailure} Your order is saved — press Pay to try again.` }
                : { tone: 'info', text: 'Payment window closed. Your order is saved — press Pay to try again.' }
            );
          },
        },
      });
      checkout.on('payment.failed', (resp: any) => {
        lastFailure = resp?.error?.description || 'The payment didn’t go through.';
        setMessage({ tone: 'error', text: lastFailure });
      });
      checkout.open();
    } catch (err: any) {
      setStage('idle');
      setMessage({
        tone: 'error',
        text: err?.isAxiosError
          ? apiError(err, 'We couldn’t reach the store to start the payment. Check your connection and try again.')
          : err?.message || 'Something went wrong starting the payment. Try again.',
      });
    }
  };

  if (items.length === 0 && stage === 'idle') {
    return (
      <div className="mx-auto max-w-[560px] py-24 font-sans text-ink">
        <h1 className="m-0 font-serif text-[36px] font-normal leading-[1.15] tracking-[-0.5px]">Your bag is empty</h1>
        <p className="m-0 mt-4 text-[15px] leading-[1.55] text-muted">Add a piece from the runway or the shop, then come back to check out.</p>
        <div className="mt-8 flex gap-6 text-[14px]">
          <Link to="/" className="rounded-md bg-coral px-5 py-3 font-medium text-white no-underline hover:bg-coral-active">Try the look</Link>
          <Link to="/products" className="self-center text-ink underline underline-offset-4">Browse the shop</Link>
        </div>
      </div>
    );
  }

  const buttonLabel =
    stage === 'creating' ? 'Saving your order…' :
    stage === 'paying' ? 'Complete payment in the Razorpay window' :
    stage === 'verifying' ? 'Confirming payment…' :
    `Pay ${formatPrice(pricing.total)}`;

  return (
    <div className="mx-auto max-w-[560px] py-10 font-sans text-ink min-[750px]:py-16">
      <h1 className="m-0 font-serif text-[36px] font-normal leading-[1.15] tracking-[-0.5px] min-[750px]:text-[48px]">Checkout</h1>
      <p className="m-0 mt-3 text-[15px] text-muted">
        Paying as <span className="text-ink">{user?.email}</span>
      </p>

      <section aria-labelledby="summary-heading" className="mt-8 rounded-lg border border-solid border-hairline p-8 max-[749px]:p-6">
        <h2 id="summary-heading" className="m-0 text-[18px] font-medium">Order summary</h2>
        <ul className="m-0 mt-5 list-none p-0">
          {items.map(item => (
            <li key={item.lineId} className="flex gap-4 border-0 border-t border-solid border-hairline-soft py-4 first:border-t-0 first:pt-0">
              <img src={item.imageUrl} alt="" className="h-20 w-16 flex-none rounded-sm bg-surface-card object-cover" />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[14px] font-medium leading-snug">{item.name}</p>
                <p className="m-0 mt-1 text-[13px] text-muted">
                  {item.size ? `Size ${item.size} · ` : ''}Qty {item.quantity}
                </p>
              </div>
              <p className="m-0 text-[14px] tabular-nums">{formatPrice(Number(item.price) * item.quantity)}</p>
            </li>
          ))}
        </ul>

        <dl className="m-0 mt-2 grid grid-cols-[1fr_auto] gap-y-2 border-0 border-t border-solid border-hairline pt-4 text-[14px]">
          <dt className="text-muted">Subtotal</dt>
          <dd className="m-0 text-right tabular-nums">{formatPrice(pricing.subtotal)}</dd>
          <dt className="text-muted">Shipping</dt>
          <dd className="m-0 text-right tabular-nums">{pricing.shipping === 0 ? 'Free' : formatPrice(pricing.shipping)}</dd>
          <dt className="text-muted">Tax (8%)</dt>
          <dd className="m-0 text-right tabular-nums">{formatPrice(pricing.tax)}</dd>
          <dt className="mt-2 text-[17px] font-medium">Total</dt>
          <dd className="m-0 mt-2 text-right text-[17px] font-medium tabular-nums">{formatPrice(pricing.total)}</dd>
        </dl>

        <button
          type="button"
          onClick={pay}
          disabled={busy}
          className="mt-6 flex min-h-[52px] w-full cursor-pointer appearance-none items-center justify-center rounded-md border-0 bg-coral px-4 font-sans text-[15px] font-medium text-white transition-colors hover:bg-coral-active disabled:cursor-wait disabled:bg-coral-active focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-coral"
        >
          {buttonLabel}
        </button>

        <p
          role={message?.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`m-0 mt-4 text-[13px] leading-relaxed ${message ? '' : 'hidden'} ${message?.tone === 'error' ? 'text-error' : 'text-ink'}`}
        >
          {message?.text}
        </p>
        <p className="m-0 mt-4 text-[13px] leading-relaxed text-muted">
          Pay by UPI (scan the QR or use your UPI app) or debit card in Razorpay’s secure window. Card details never touch this site.
        </p>
      </section>

      <Link to="/cart" className="mt-4 inline-block text-[13px] text-ink underline underline-offset-4">
        Edit bag
      </Link>
    </div>
  );
};

export default Checkout;
