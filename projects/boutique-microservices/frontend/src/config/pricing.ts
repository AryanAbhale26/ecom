// Same rules as the orders service (backend/services/orders/src/pricing.ts).
// The server recalculates everything; these figures are what the shopper sees beforehand.
export const FREE_SHIPPING_OVER = 500;
export const SHIPPING_FEE = 15;
export const TAX_RATE = 0.08;

const round2 = (n: number) => Math.round(n * 100) / 100;

export const priceOrder = (subtotal: number) => {
  const sub = round2(subtotal);
  const shipping = sub === 0 || sub > FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE;
  const tax = round2(sub * TAX_RATE);
  return { subtotal: sub, shipping, tax, total: round2(sub + shipping + tax) };
};
