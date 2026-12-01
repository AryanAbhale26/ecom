# Checkout & Razorpay payments

Checkout (`/checkout`) saves the order through the **orders** service, then takes payment with
**Razorpay Standard Checkout** (UPI first, then cards, netbanking, wallets). Prices are in **INR**.

## How a payment works

1. `POST /api/orders` — the orders service prices every line from the product service
   (never from the browser), adds shipping (free over ₹500, else ₹15) and 8% tax, and saves the
   order as `payment_status = pending`.
2. `POST /api/orders/payments/razorpay/order` — creates (or re-uses) a Razorpay order for that total.
3. The browser opens Razorpay's window. Card/UPI details never touch this site.
4. `POST /api/orders/payments/razorpay/verify` — the server checks Razorpay's HMAC signature with the
   key secret; only then is the order marked `paid` / `processing`.

## Setup

1. Database columns + the runway product (safe to re-run):
   ```bash
   docker exec -i boutique-postgres psql -U postgres -v ON_ERROR_STOP=1 < database/migrations/001_checkout_payments.sql
   ```
2. Put your Razorpay keys in `./.env` (git-ignored; docker-compose reads it automatically):
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   # optional, defaults to INR. USD needs International Payments enabled on the Razorpay account.
   PAYMENT_CURRENCY=INR
   ```
3. Rebuild the services that changed:
   ```bash
   docker compose up -d --build orders product-service
   ```

## Testing (test mode only)

- Card: Razorpay's published domestic test card `5267 3181 8797 5449`, any future expiry, any CVV,
  any OTP on the simulated bank page.
- UPI: shown first as a QR / UPI-app option. Test-mode QR codes can't be paid from a real UPI app.
- Never put live keys (`rzp_live_...`) in a development `.env`.

## Before going live

- Set the real price of the crochet set: `UPDATE products SET price = ... WHERE slug = 'crochet-rose-pearl-set';`
  (349 is a placeholder). All catalog prices are now shown as rupees.
- Review the shipping/tax rules in `backend/services/orders/src/pricing.ts` and
  `frontend/src/config/pricing.ts` (kept in sync) — the ₹500 / ₹15 / 8% values came from the old USD cart.
- Orders aren't tied to logged-in users yet unless the frontend sends `userId`; the orders service
  doesn't verify auth tokens.
