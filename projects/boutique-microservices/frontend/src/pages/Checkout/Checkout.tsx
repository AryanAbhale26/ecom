import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { priceOrder } from '../../config/pricing';
import { formatPrice } from '../../components/runway/utils';
import { CheckoutAddress, orderService } from '../../services/orderService';
import { apiError, loadRazorpay, paymentService, RazorpaySuccess } from '../../services/paymentService';

type Field = keyof CheckoutAddress;
type Stage = 'idle' | 'creating' | 'paying' | 'verifying';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELDS: { name: Field; label: string; autoComplete: string; type?: string; half?: boolean; inputMode?: 'tel' | 'email' | 'numeric' }[] = [
  { name: 'email', label: 'Email', autoComplete: 'email', type: 'email', inputMode: 'email' },
  { name: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel', inputMode: 'tel' },
  { name: 'fullName', label: 'Full name', autoComplete: 'name' },
  { name: 'street', label: 'Street address', autoComplete: 'street-address' },
  { name: 'city', label: 'City', autoComplete: 'address-level2', half: true },
  { name: 'state', label: 'State', autoComplete: 'address-level1', half: true },
  { name: 'zipCode', label: 'Postal code', autoComplete: 'postal-code', half: true },
  { name: 'country', label: 'Country', autoComplete: 'country-name', half: true },
];

const validate = (a: CheckoutAddress): Partial<Record<Field, string>> => {
  const e: Partial<Record<Field, string>> = {};
  if (!EMAIL_RE.test(a.email.trim())) e.email = 'Enter an email like name@example.com.';
  if (a.phone.replace(/\D/g, '').length < 7) e.phone = 'Enter a phone number we can call about delivery.';
  if (!a.fullName.trim()) e.fullName = 'Enter the name for delivery.';
  if (!a.street.trim()) e.street = 'Enter your street address.';
  if (!a.city.trim()) e.city = 'Enter your city.';
  if (!a.state.trim()) e.state = 'Enter your state.';
  if (!a.zipCode.trim()) e.zipCode = 'Enter your postal code.';
  if (!a.country.trim()) e.country = 'Enter your country.';
  return e;
};

const Checkout: React.FC = () => {
  const { items, total, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [address, setAddress] = useState<CheckoutAddress>(() => ({
    fullName: user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() : '',
    email: user?.email ?? '',
    phone: '',
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'India',
  }));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [stage, setStage] = useState<Stage>('idle');
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // One order per bag: if the shopper closes Razorpay and tries again, re-use it.
  const placed = useRef<{ orderId: string; signature: string } | null>(null);
  const bagSignature = useMemo(() => items.map(i => `${i.lineId}x${i.quantity}`).join('|'), [items]);
  const pricing = priceOrder(total);
  const busy = stage !== 'idle';
  const unbuyable = items.filter(i => !UUID_RE.test(i.id));

  const set = (name: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setAddress(a => ({ ...a, [name]: e.target.value }));
    if (errors[name]) setErrors(errs => ({ ...errs, [name]: undefined }));
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setMessage(null);

    const errs = validate(address);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (unbuyable.length) {
      setMessage({ tone: 'error', text: `${unbuyable.map(i => i.name).join(', ')} can’t be bought yet. Remove it from your bag to continue.` });
      return;
    }

    try {
      // 1. Save the order (server prices it from the catalog).
      let orderId = placed.current?.signature === bagSignature ? placed.current.orderId : '';
      if (!orderId) {
        setStage('creating');
        const order = await orderService.createOrder({
          items: items.map(i => ({ productId: i.id, quantity: i.quantity, ...(i.size ? { size: i.size } : {}) })),
          shippingAddress: address,
          ...(user?.id ? { userId: user.id } : {}),
        });
        orderId = order.id;
        placed.current = { orderId, signature: bagSignature };
      }

      // 2. Razorpay order + script.
      const [rp] = await Promise.all([paymentService.createRazorpayOrder(orderId), loadRazorpay()]);

      // 3. Razorpay's secure window.
      setStage('paying');
      const Razorpay = (window as any).Razorpay;
      const checkout = new Razorpay({
        key: rp.keyId,
        order_id: rp.razorpayOrderId,
        amount: rp.amount,
        currency: rp.currency,
        name: 'Luxury Boutique',
        description: `Order ${orderId.slice(0, 8).toUpperCase()}`,
        prefill: { name: address.fullName, email: address.email, contact: address.phone },
        notes: { orderId },
        theme: { color: '#cc785c' },
        // UPI first, then Razorpay's other methods (cards, netbanking, wallets). UPI needs INR.
        config: {
          display: {
            blocks: {
              upi: { name: 'Pay with UPI', instruments: [{ method: 'upi' }] },
            },
            sequence: ['block.upi'],
            preferences: { show_default_blocks: true },
          },
        },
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
            // Keep Razorpay's failure reason visible if the shopper closes the window after a failed attempt.
            if (lastFailure) {
              setMessage({ tone: 'error', text: `${lastFailure} Your order is saved — press Pay to try again.` });
            } else {
              setMessage({ tone: 'info', text: 'Payment window closed. Your order is saved — press Pay to try again.' });
            }
          },
        },
      });
      let lastFailure = '';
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
      <div className="mx-auto max-w-[560px] py-24 font-rw text-[#141413]">
        <h1 className="m-0 font-serif text-[34px] font-normal leading-none tracking-[-0.02em]">Your bag is empty</h1>
        <p className="m-0 mt-4 text-[13px] leading-relaxed text-[#6c6a64]">Add a piece from the runway or the shop, then come back to check out.</p>
        <div className="mt-8 flex gap-6 text-[13px]">
          <Link to="/" className="rounded-md bg-coral px-5 py-3 text-[14px] font-medium text-white no-underline hover:bg-coral-active">Try the look</Link>
          <Link to="/products" className="self-center text-[#141413] underline underline-offset-4">Browse the shop</Link>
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
    <div className="mx-auto max-w-[1120px] font-rw text-[#141413]">
      <h1 className="m-0 font-serif pt-6 text-[34px] font-normal leading-none tracking-[-0.02em] min-[750px]:text-[48px]">Checkout</h1>

      <div className="mt-10 grid gap-12 min-[900px]:grid-cols-[minmax(0,1fr)_400px] min-[900px]:gap-16">
        {/* ---------- Details ---------- */}
        <form ref={formRef} id="checkout-form" noValidate onSubmit={pay} className="min-w-0">
          <fieldset disabled={busy} className="m-0 grid min-w-0 grid-cols-2 gap-x-4 gap-y-5 border-0 p-0">
            <legend className="mb-5 p-0 text-[18px]">Contact</legend>
            {FIELDS.slice(0, 2).map(f => (
              <Input key={f.name} f={f} value={address[f.name]} error={errors[f.name]} onChange={set(f.name)} />
            ))}
            <p className="col-span-2 m-0 mb-4 mt-8 text-[18px]">Shipping address</p>
            {FIELDS.slice(2).map(f => (
              <Input key={f.name} f={f} value={address[f.name]} error={errors[f.name]} onChange={set(f.name)} />
            ))}
          </fieldset>
        </form>

        {/* ---------- Summary ---------- */}
        <aside aria-labelledby="summary-heading" className="min-[900px]:sticky min-[900px]:top-6 min-[900px]:self-start">
          <div className="rounded-lg border border-solid border-[#e6dfd8] p-8 max-[749px]:p-6">
            <h2 id="summary-heading" className="m-0 text-[18px] font-normal">Order summary</h2>
            <ul className="m-0 mt-5 list-none p-0">
              {items.map(item => (
                <li key={item.lineId} className="flex gap-4 border-0 border-t border-solid border-[#ebe6df] py-4 first:border-t-0 first:pt-0">
                  <img src={item.imageUrl} alt="" className="h-20 w-16 flex-none bg-[#efe9de] object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 text-[13px] font-medium leading-snug">{item.name}</p>
                    <p className="m-0 mt-1 text-[12px] text-[#6c6a64]">
                      {item.size ? `Size ${item.size}, ` : ''}quantity {item.quantity}
                    </p>
                  </div>
                  <p className="m-0 text-[13px]">{formatPrice(Number(item.price) * item.quantity)}</p>
                </li>
              ))}
            </ul>

            <dl className="m-0 mt-2 grid grid-cols-[1fr_auto] gap-y-2 border-0 border-t border-solid border-[#e6dfd8] pt-4 text-[13px]">
              <dt className="text-[#6c6a64]">Subtotal</dt>
              <dd className="m-0 text-right">{formatPrice(pricing.subtotal)}</dd>
              <dt className="text-[#6c6a64]">Shipping</dt>
              <dd className="m-0 text-right">{pricing.shipping === 0 ? 'Free' : formatPrice(pricing.shipping)}</dd>
              <dt className="text-[#6c6a64]">Tax (8%)</dt>
              <dd className="m-0 text-right">{formatPrice(pricing.tax)}</dd>
              <dt className="mt-2 text-[16px]">Total</dt>
              <dd className="m-0 mt-2 text-right text-[16px]">{formatPrice(pricing.total)}</dd>
            </dl>

            <button
              type="submit"
              form="checkout-form"
              disabled={busy}
              className="mt-6 flex min-h-[56px] w-full cursor-pointer appearance-none items-center justify-center rounded-md border-0 bg-coral px-4 font-rw text-[13px] font-medium tracking-[0.02em] text-white transition-colors hover:bg-coral-active disabled:cursor-wait disabled:bg-coral-active focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-coral"
            >
              {buttonLabel}
            </button>

            <p
              role={message?.tone === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`m-0 mt-4 text-[12px] leading-relaxed ${message ? '' : 'hidden'} ${message?.tone === 'error' ? 'text-[#c64545]' : 'text-[#141413]'}`}
            >
              {message?.text}
            </p>
            <p className="m-0 mt-4 text-[12px] leading-relaxed text-[#6c6a64]">
              You’ll pay in Razorpay’s secure window. Card details never touch this site.
            </p>
          </div>
          <Link to="/cart" className="mt-4 inline-block text-[12px] text-[#141413] underline underline-offset-4">
            Edit bag
          </Link>
        </aside>
      </div>
    </div>
  );
};

interface InputProps {
  f: (typeof FIELDS)[number];
  value: string;
  error?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const Input: React.FC<InputProps> = ({ f, value, error, onChange }) => {
  const id = `co-${f.name}`;
  return (
    <div className={f.half ? 'col-span-2 min-[480px]:col-span-1' : 'col-span-2'}>
      <label htmlFor={id} className="mb-2 block text-[12px] text-[#6c6a64]">
        {f.label}
      </label>
      <input
        id={id}
        name={f.name}
        type={f.type ?? 'text'}
        inputMode={f.inputMode}
        autoComplete={f.autoComplete}
        value={value}
        onChange={onChange}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className={`box-border h-12 w-full rounded-md border border-solid bg-canvas px-3.5 font-rw text-[14px] text-[#141413] outline-none transition-colors focus:border-coral focus:shadow-[0_0_0_3px_rgba(204,120,92,0.15)] disabled:bg-[#f5f0e8] ${
          error ? 'border-[#c64545]' : 'border-[#e6dfd8]'
        }`}
      />
      {error && (
        <p id={`${id}-err`} className="m-0 mt-1.5 text-[12px] text-[#c64545]">
          {error}
        </p>
      )}
    </div>
  );
};

export default Checkout;
