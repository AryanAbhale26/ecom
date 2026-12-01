// Store currency. Must match PAYMENT_CURRENCY in the orders service (docker-compose.yml);
// the server decides what Razorpay charges, this only controls how prices are shown.
export const CURRENCY = 'INR';
export const LOCALE = 'en-IN';

const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });

export const formatPrice = (value: number | string) =>
  money.format(typeof value === 'string' ? parseFloat(value) : value);
