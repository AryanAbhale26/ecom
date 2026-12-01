-- Checkout + Razorpay payments, and the "Ivory Bloom" runway product.
-- Safe to re-run: only adds columns/rows that are missing; never drops or rewrites data.
--
-- Apply to the running Docker database:
--   docker exec -i boutique-postgres psql -U postgres -v ON_ERROR_STOP=1 < database/migrations/001_checkout_payments.sql

\connect orders_db

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status      VARCHAR(20)   NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider    VARCHAR(20);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id   VARCHAR(64);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(64);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency            VARCHAR(3);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal_amount     NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_amount     NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax_amount          NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_email       VARCHAR(255);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS size         VARCHAR(20);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_name VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders (razorpay_order_id);

\connect products_db

-- The crochet set worn in the "Ivory Bloom" runway look.
-- NOTE: 349.00 is a PLACEHOLDER price chosen for development. Set the real price:
--   UPDATE products SET price = <real price> WHERE slug = 'crochet-rose-pearl-set';
INSERT INTO products (name, slug, description, short_description, sku, brand, category_id, price, inventory_quantity, is_featured)
SELECT
  'Crochet Rose Cowl Top & Pearl Pencil Skirt',
  'crochet-rose-pearl-set',
  'Two-piece set: a taupe hand-knit cowl crop top trimmed with crochet roses in ivory, saffron and rust, paired with an ivory high-waist pencil skirt scattered with pearls.',
  'Crochet rose cowl top with a pearl-studded pencil skirt',
  'DRESS-IVB-001',
  'LUXE BOUTIQUE',
  '10000000-0000-0000-0000-000000000001', -- Dresses
  349.00,
  10,
  true
WHERE NOT EXISTS (SELECT 1 FROM products WHERE slug = 'crochet-rose-pearl-set');

INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
SELECT p.id, '/product-images/crochet-rose-pearl-set.webp', 'Crochet rose cowl top and pearl pencil skirt', true, 1
FROM products p
WHERE p.slug = 'crochet-rose-pearl-set'
  AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id);
