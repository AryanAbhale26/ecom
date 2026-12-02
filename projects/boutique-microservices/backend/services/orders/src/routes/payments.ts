import crypto from 'crypto';
import express from 'express';
import axios from 'axios';
import { query } from '../database/connection';
import { UUID_RE } from '../pricing';
import { currentUser, requireUser } from '../auth';

/*
 * Razorpay (Standard Checkout) for orders created by POST /orders.
 *
 *   1. POST /payments/razorpay/order   { orderId }
 *        → creates (or re-uses) a Razorpay order for that order's server-side total
 *        → returns { keyId, razorpayOrderId, amount, currency } for the browser popup
 *   2. Browser opens Razorpay Checkout; on success Razorpay returns
 *        razorpay_payment_id, razorpay_order_id, razorpay_signature
 *   3. POST /payments/razorpay/verify  { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 *        → HMAC-SHA256(order_id|payment_id, key_secret) must match → order marked paid
 *
 * Keys come only from the environment (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).
 * The secret never leaves this service.
 */

const router = express.Router();
const RAZORPAY_API = 'https://api.razorpay.com/v1';

const keys = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
};

const notConfigured = (res: express.Response) =>
  res.status(503).json({
    success: false,
    error: 'Payments are not set up yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the orders service environment.',
  });

router.post('/razorpay/order', requireUser, async (req, res) => {
  const k = keys();
  if (!k) return notConfigured(res);

  const { orderId } = req.body ?? {};
  if (typeof orderId !== 'string' || !UUID_RE.test(orderId)) {
    return res.status(400).json({ success: false, error: 'Order not found.' });
  }

  try {
    const found = await query(
      'SELECT id, user_id, total_amount, currency, payment_status, razorpay_order_id FROM orders WHERE id = $1',
      [orderId]
    );
    const order = found.rows[0];
    if (!order || order.user_id !== currentUser(req).id) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    if (order.payment_status === 'paid') {
      return res.status(409).json({ success: false, error: 'This order is already paid.' });
    }

    const amount = Math.round(Number(order.total_amount) * 100); // smallest currency unit
    const currency = order.currency || 'INR';

    // Re-use the Razorpay order on retries (e.g. the shopper closed the popup).
    if (order.razorpay_order_id) {
      return res.json({ success: true, data: { keyId: k.keyId, razorpayOrderId: order.razorpay_order_id, amount, currency } });
    }

    const rp = await axios.post(
      `${RAZORPAY_API}/orders`,
      { amount, currency, receipt: order.id.slice(0, 40), notes: { orderId: order.id } },
      { auth: { username: k.keyId, password: k.keySecret }, timeout: 10000 }
    );

    await query(
      `UPDATE orders SET razorpay_order_id = $1, payment_provider = 'razorpay', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [rp.data.id, order.id]
    );

    res.json({ success: true, data: { keyId: k.keyId, razorpayOrderId: rp.data.id, amount: rp.data.amount, currency: rp.data.currency } });
  } catch (err: any) {
    const reason = err?.response?.data?.error?.description;
    console.error('Razorpay order error:', reason || err?.message);
    res.status(502).json({ success: false, error: reason ? `Razorpay: ${reason}` : 'Could not reach Razorpay. Try again.' });
  }
});

router.post('/razorpay/verify', requireUser, async (req, res) => {
  const k = keys();
  if (!k) return notConfigured(res);

  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  if (
    typeof orderId !== 'string' || !UUID_RE.test(orderId) ||
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string'
  ) {
    return res.status(400).json({ success: false, error: 'Payment details are incomplete.' });
  }

  try {
    const found = await query('SELECT id, user_id, razorpay_order_id, payment_status FROM orders WHERE id = $1', [orderId]);
    const order = found.rows[0];
    if (!order || order.user_id !== currentUser(req).id) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    if (order.payment_status === 'paid') return res.json({ success: true, data: { orderId, paymentStatus: 'paid' } });
    if (order.razorpay_order_id !== razorpay_order_id) {
      return res.status(400).json({ success: false, error: 'This payment does not belong to this order.' });
    }

    const expected = crypto
      .createHmac('sha256', k.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(razorpay_signature, 'utf8');
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!valid) {
      await query(`UPDATE orders SET payment_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [orderId]);
      return res.status(400).json({ success: false, error: 'Payment could not be verified.' });
    }

    await query(
      `UPDATE orders
          SET payment_status = 'paid', status = 'processing', razorpay_payment_id = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2`,
      [razorpay_payment_id, orderId]
    );
    res.json({ success: true, data: { orderId, paymentStatus: 'paid' } });
  } catch (err: any) {
    console.error('Razorpay verify error:', err?.message);
    res.status(500).json({ success: false, error: 'Could not confirm the payment. Contact support with your order number.' });
  }
});

export { router as paymentRoutes };
