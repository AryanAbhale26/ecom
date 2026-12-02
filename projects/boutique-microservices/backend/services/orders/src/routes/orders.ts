import express from 'express';
import axios from 'axios';
import { query } from '../database/connection';
import { Order, ServiceResponse } from '../types';
import { priceOrder, UUID_RE } from '../pricing';
import { currentUser, requireUser } from '../auth';

const router = express.Router();
const PRODUCTS_SERVICE_URL = process.env.PRODUCTS_SERVICE_URL || 'http://localhost:3003';
const PAYMENT_CURRENCY = (process.env.PAYMENT_CURRENCY || 'INR').toUpperCase();

interface IncomingItem {
  productId: string;
  quantity: number;
  size?: string;
}

// Checkout collects no form fields: payment details are taken by Razorpay (UPI / debit card),
// and the buyer's name and email come from their account. Optional extras are kept if sent.
const OPTIONAL_ADDRESS_FIELDS = ['phone', 'street', 'city', 'state', 'zipCode', 'country'] as const;

const badRequest = (res: express.Response, error: string) => res.status(400).json({ success: false, error });

/** Maps a DB row (+ items) to the API shape. */
const toOrder = (o: any, items: any[]): Order & Record<string, unknown> => ({
  id: o.id,
  userId: o.user_id,
  items: items.map(i => ({
    id: i.id,
    orderId: o.id,
    productId: i.product_id,
    productName: i.product_name,
    size: i.size,
    quantity: i.quantity,
    price: Number(i.price),
  })),
  subtotalAmount: o.subtotal_amount !== null ? Number(o.subtotal_amount) : undefined,
  shippingAmount: o.shipping_amount !== null ? Number(o.shipping_amount) : undefined,
  taxAmount: o.tax_amount !== null ? Number(o.tax_amount) : undefined,
  totalAmount: Number(o.total_amount),
  currency: o.currency,
  status: o.status,
  shippingAddress: typeof o.shipping_address === 'string' ? safeJson(o.shipping_address) : o.shipping_address,
  paymentStatus: o.payment_status,
  paymentProvider: o.payment_provider,
  createdAt: o.created_at,
  updatedAt: o.updated_at,
});

const safeJson = (s: string) => {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
};

router.post('/', requireUser, async (req, res) => {
  try {
    const user = currentUser(req);
    const { items, shippingAddress } = req.body as {
      items?: IncomingItem[];
      shippingAddress?: Record<string, unknown>;
    };

    // --- validate input ---
    if (!Array.isArray(items) || items.length === 0) return badRequest(res, 'Your bag is empty.');
    if (items.length > 50) return badRequest(res, 'Too many items in one order.');
    for (const item of items) {
      if (!item || typeof item.productId !== 'string' || !UUID_RE.test(item.productId)) {
        return badRequest(res, 'One of the items is not a valid product.');
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
        return badRequest(res, 'Quantities must be between 1 and 20.');
      }
      if (item.size !== undefined && (typeof item.size !== 'string' || item.size.length > 20)) {
        return badRequest(res, 'One of the sizes is not valid.');
      }
    }
    const extras = shippingAddress && typeof shippingAddress === 'object' ? shippingAddress : {};
    for (const field of OPTIONAL_ADDRESS_FIELDS) {
      const v = extras[field];
      if (v !== undefined && (typeof v !== 'string' || v.length > 200)) return badRequest(res, `Check your ${field}.`);
    }

    // --- price every line from the product service, never from the client ---
    let subtotal = 0;
    const lines: { productId: string; name: string; quantity: number; price: number; size?: string }[] = [];
    for (const item of items) {
      let product: any;
      try {
        const productResponse = await axios.get(`${PRODUCTS_SERVICE_URL}/${item.productId}`, { timeout: 5000 });
        product = productResponse.data?.data ?? productResponse.data;
      } catch (err: any) {
        if (err?.response?.status === 404) return badRequest(res, 'One of the items is no longer available.');
        throw err;
      }
      const price = Number(product?.price);
      if (!product || !Number.isFinite(price)) return badRequest(res, 'One of the items is no longer available.');
      const stock = Number(product.inventory_quantity ?? product.inventory ?? 0);
      if (stock < item.quantity) return badRequest(res, `Only ${stock} left of ${product.name}.`);
      subtotal += price * item.quantity;
      lines.push({ productId: item.productId, name: product.name, quantity: item.quantity, price, size: item.size });
    }

    const pricing = priceOrder(subtotal);
    // Owner and contact come from the verified session, never from the request body.
    const ownerId = user.id;
    const address: Record<string, string> = {
      fullName: [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email,
      email: user.email,
    };
    for (const field of OPTIONAL_ADDRESS_FIELDS) {
      const v = extras[field];
      if (typeof v === 'string' && v.trim()) address[field] = v.trim();
    }

    const result = await query(
      `INSERT INTO orders (user_id, total_amount, subtotal_amount, shipping_amount, tax_amount, currency,
                           status, shipping_address, contact_email, payment_status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [ownerId, pricing.total, pricing.subtotal, pricing.shipping, pricing.tax, PAYMENT_CURRENCY, JSON.stringify(address), address.email]
    );
    const order = result.rows[0];

    const inserted: any[] = [];
    for (const line of lines) {
      const itemResult = await query(
        `INSERT INTO order_items (order_id, product_id, product_name, size, quantity, price)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [order.id, line.productId, line.name, line.size ?? null, line.quantity, line.price]
      );
      inserted.push(itemResult.rows[0]);
    }

    const response: ServiceResponse<Order> = { success: true, data: toOrder(order, inserted) };
    res.status(201).json(response);
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ success: false, error: 'Could not create the order. Try again in a moment.' });
  }
});

router.get('/my-orders', requireUser, async (req, res) => {
  try {
    // Only ever the signed-in user's orders; a ?userId= query is ignored.
    const userId = currentUser(req).id;

    const result = await query(
      `SELECT o.*,
              COALESCE(JSON_AGG(JSON_BUILD_OBJECT(
                'id', oi.id, 'productId', oi.product_id, 'productName', oi.product_name,
                'size', oi.size, 'quantity', oi.quantity, 'price', oi.price
              )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [userId]
    );
    const orders = result.rows.map((row: any) => ({
      ...toOrder(row, []),
      items: (row.items || []).map((i: any) => ({ ...i, orderId: row.id, price: Number(i.price) })),
    }));
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ success: false, error: 'Failed to get orders' });
  }
});

router.get('/:id', requireUser, async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_RE.test(id)) return res.status(404).json({ success: false, error: 'Order not found.' });
    const o = await query('SELECT * FROM orders WHERE id = $1', [id]);
    // Someone else's order looks exactly like a missing one.
    if (!o.rows[0] || o.rows[0].user_id !== currentUser(req).id) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const items = await query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at', [id]);
    res.json({ success: true, data: toOrder(o.rows[0], items.rows) });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ success: false, error: 'Failed to get order' });
  }
});

router.patch('/:id/status', requireUser, async (req, res) => {
  try {
    if (currentUser(req).role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only staff can change an order’s status.' });
    }
    const { status } = req.body;
    const { id } = req.params;
    const allowed = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!UUID_RE.test(id)) return res.status(404).json({ success: false, error: 'Order not found.' });
    if (!allowed.includes(status)) return badRequest(res, `Status must be one of: ${allowed.join(', ')}.`);

    await query('UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, id]);
    const result = await query('SELECT * FROM orders WHERE id = $1', [id]);

    const response: ServiceResponse<Order> = { success: true, data: result.rows[0] };
    res.json(response);
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ success: false, error: 'Failed to update order status' });
  }
});

export { router as orderRoutes };
