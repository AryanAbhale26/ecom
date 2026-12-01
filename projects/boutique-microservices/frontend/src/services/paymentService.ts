import apiClient from './api';

export interface RazorpayOrder {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
}

export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/** Turns an API error into a sentence the shopper can act on. */
export const apiError = (err: any, fallback: string): string =>
  err?.response?.data?.error || (err?.code === 'ECONNABORTED' ? 'The server took too long to answer. Try again.' : fallback);

export const paymentService = {
  /** Creates (or re-uses) the Razorpay order for one of our orders. */
  createRazorpayOrder: async (orderId: string): Promise<RazorpayOrder> => {
    const res = await apiClient.post('/orders/payments/razorpay/order', { orderId });
    return res.data.data;
  },

  /** Server checks Razorpay's signature and marks the order paid. */
  verifyRazorpayPayment: async (orderId: string, payment: RazorpaySuccess) => {
    const res = await apiClient.post('/orders/payments/razorpay/verify', { orderId, ...payment });
    return res.data.data as { orderId: string; paymentStatus: string };
  },
};

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loader: Promise<void> | null = null;

/** Loads Razorpay's official Checkout script once. */
export const loadRazorpay = (): Promise<void> => {
  if ((window as any).Razorpay) return Promise.resolve();
  if (!loader) {
    loader = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loader = null;
        reject(new Error('Razorpay could not load. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return loader;
};
