// Order pricing rules. The storefront shows the same rules
// (frontend/src/config/pricing.ts) — keep the two in sync.
export const FREE_SHIPPING_OVER = 500;
export const SHIPPING_FEE = 15;
export const TAX_RATE = 0.08;

const round2 = (n: number) => Math.round(n * 100) / 100;

export const priceOrder = (subtotal: number) => {
  const sub = round2(subtotal);
  const shipping = sub > FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE;
  const tax = round2(sub * TAX_RATE);
  return { subtotal: sub, shipping, tax, total: round2(sub + shipping + tax) };
};

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
