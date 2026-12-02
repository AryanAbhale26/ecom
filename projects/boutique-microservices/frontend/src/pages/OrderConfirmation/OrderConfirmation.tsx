import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService, PlacedOrder } from '../../services/orderService';
import { apiError } from '../../services/paymentService';
import { formatPrice } from '../../components/runway/utils';

const OrderConfirmation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    orderService
      .getOrderById(id)
      .then(o => !cancelled && setOrder(o))
      .catch(err => !cancelled && setError(apiError(err, 'We couldn’t load this order.')));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-[640px] py-20 font-rw text-[#141413]">
        <h1 className="m-0 font-serif text-[34px] font-normal">Order not found</h1>
        <p className="m-0 mt-4 text-[13px] text-[#6c6a64]">{error}</p>
        <Link to="/" className="mt-8 inline-block text-[13px] text-[#141413] underline underline-offset-4">Back to the store</Link>
      </div>
    );
  }

  if (!order) {
    return <p className="mx-auto max-w-[640px] py-20 font-rw text-[13px] text-[#6c6a64]" aria-busy="true">Loading your order…</p>;
  }

  const paid = order.paymentStatus === 'paid';
  const ref = order.id.slice(0, 8).toUpperCase();
  const a = order.shippingAddress;

  return (
    <div className="mx-auto max-w-[640px] py-12 font-rw text-[#141413] min-[750px]:py-20">
      <h1 className="m-0 font-serif text-[34px] font-normal leading-tight tracking-[-0.02em] min-[750px]:text-[48px]">
        {paid ? 'Thank you. Your order is confirmed.' : 'Your order is saved, but not paid yet.'}
      </h1>
      <p className="m-0 mt-5 max-w-[52ch] text-[13px] leading-relaxed text-[#6c6a64]">
        {paid
          ? `Order ${ref} is paid. We’ll email ${a?.email ?? 'you'} when it ships.`
          : `Order ${ref} is waiting for payment. Open your bag and check out again to pay for it.`}
      </p>

      <ul className="m-0 mt-10 list-none border-0 border-t border-solid border-[#e6dfd8] p-0">
        {order.items.map(item => (
          <li key={item.id} className="flex justify-between gap-6 border-0 border-b border-solid border-[#ebe6df] py-4 text-[13px]">
            <span>
              <span className="font-medium">{item.productName}</span>
              <span className="block text-[12px] text-[#6c6a64]">
                {item.size ? `Size ${item.size}, ` : ''}quantity {item.quantity}
              </span>
            </span>
            <span>{formatPrice(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>

      <dl className="m-0 mt-4 grid grid-cols-[1fr_auto] gap-y-2 text-[13px]">
        {order.subtotalAmount !== undefined && (
          <>
            <dt className="text-[#6c6a64]">Subtotal</dt>
            <dd className="m-0 text-right">{formatPrice(order.subtotalAmount)}</dd>
            <dt className="text-[#6c6a64]">Shipping</dt>
            <dd className="m-0 text-right">{order.shippingAmount ? formatPrice(order.shippingAmount) : 'Free'}</dd>
            <dt className="text-[#6c6a64]">Tax</dt>
            <dd className="m-0 text-right">{formatPrice(order.taxAmount ?? 0)}</dd>
          </>
        )}
        <dt className="mt-2 text-[16px]">{paid ? 'Paid' : 'Total due'}</dt>
        <dd className="m-0 mt-2 text-right text-[16px]">{formatPrice(order.totalAmount)}</dd>
      </dl>

      {a && (
        <div className="mt-10 text-[13px] leading-relaxed">
          <h2 className="m-0 mb-2 text-[16px] font-normal">{a.street ? 'Shipping to' : 'Receipt sent to'}</h2>
          <p className="m-0 text-[#6c6a64]">
            {a.fullName}
            <br />
            {/* Older orders carry a full address; new ones only the account name and email. */}
            {a.street ? [a.street, a.city, [a.state, a.zipCode].filter(Boolean).join(' '), a.country].filter(Boolean).join(', ') : a.email}
          </p>
        </div>
      )}

      <div className="mt-12 flex flex-wrap gap-6 text-[13px]">
        <Link to="/" className="rounded-md bg-coral px-5 py-3 text-[14px] font-medium text-white no-underline hover:bg-coral-active">Keep shopping</Link>
        {!paid && (
          <Link to="/cart" className="self-center text-[#141413] underline underline-offset-4">Open your bag</Link>
        )}
      </div>
    </div>
  );
};

export default OrderConfirmation;
