/**
 * Runway looks — the ONLY file you need to edit to add a new look.
 *
 * To add a look:
 *   1. Put the full-body model photo in   public/looks/look-N.png  (portrait, ~2:3)
 *   2. Put each product's packshot in     public/product-images/
 *   3. Copy one object in LOOKS below and change the values.
 *
 * Products:
 *   - `catalogName` set  → the live catalog product with that exact name is used
 *     (real id, price and image from the product API). The local fields are only
 *     a fallback for when the API is unreachable.
 *   - `catalogName` unset → the product exists only in this file (not in the DB yet).
 *     It still works in the panel, bag and product detail page.
 *
 * Pins:
 *   `pin.x` / `pin.y` are percentages of the model image (0,0 = top-left,
 *   100,100 = bottom-right). Tip: open the image, hover the item, and read the
 *   position off as a percentage of width/height.
 */

export interface LookProductDef {
  /** Unique within the look. */
  key: string;
  name: string;
  brand: string;
  /** Must match a catalog category (Dresses, Outerwear, Shoes, Bags, Accessories) for sizes to work. */
  category: string;
  price: number;
  imageUrl: string;
  description: string;
  catalogName?: string;
  pin: { x: number; y: number };
}

export interface Look {
  id: string;
  title: string;
  subtitle: string;
  modelImage: string;
  modelAlt: string;
  /** Model photo width / height. Defaults to 2/3 (portrait). Pins are % of this box. */
  aspect?: number;
  products: LookProductDef[];
}

export const LOOKS: Look[] = [
  {
    id: 'ivory-bloom',
    title: 'Ivory Bloom',
    subtitle: 'Hand-crocheted roses over a pearl-studded column skirt.',
    modelImage: '/looks/look-1.png',
    aspect: 500 / 750,
    modelAlt: 'Model in a crochet rose cowl crop top and white pearl-studded pencil skirt with silver heels',
    products: [
      {
        key: 'set',
        name: 'Crochet Rose Cowl Top & Pearl Pencil Skirt',
        catalogName: 'Crochet Rose Cowl Top & Pearl Pencil Skirt',
        brand: 'LUXE BOUTIQUE',
        category: 'Dresses',
        // Live price comes from the catalog (products_db). 349 is a placeholder there too —
        // set the real one with: UPDATE products SET price = ... WHERE slug = 'crochet-rose-pearl-set';
        price: 349,
        imageUrl: '/product-images/crochet-rose-pearl-set.webp',
        description:
          'Two-piece set: a taupe hand-knit cowl crop top trimmed with crochet roses in ivory, ' +
          'saffron and rust, paired with an ivory high-waist pencil skirt scattered with pearls.',
        pin: { x: 50, y: 31 },
      },
      {
        key: 'heels',
        name: 'Designer Heels',
        catalogName: 'Designer Heels',
        brand: 'LUXE BOUTIQUE',
        category: 'Shoes',
        price: 499,
        imageUrl: '/product-images/designer-heels.jpg',
        description: 'Elegant stiletto heels in premium leather.',
        pin: { x: 57, y: 91 },
      },
    ],
  },
];

/** Stable id for products that exist only in this file. */
export const localLookProductId = (lookId: string, key: string) => `look-${lookId}-${key}`;

export const findLocalLookProduct = (id: string) => {
  for (const look of LOOKS) {
    for (const def of look.products) {
      if (localLookProductId(look.id, def.key) === id) return def;
    }
  }
  return undefined;
};
