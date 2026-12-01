import { Product } from '../types';
import { findLocalLookProduct, Look, LookProductDef, localLookProductId } from './looks';

const EPOCH = '2026-01-01T00:00:00.000Z';

/** Builds a catalog-shaped Product from a look definition (used when it is not in the DB). */
export const lookDefToProduct = (lookId: string, def: LookProductDef): Product => ({
  id: localLookProductId(lookId, def.key),
  name: def.name,
  description: def.description,
  price: def.price,
  imageUrl: def.imageUrl,
  category: def.category,
  brand: def.brand,
  inventory: 10,
  createdAt: EPOCH,
  updatedAt: EPOCH,
});

/** For the product detail page: resolves ids like `look-ivory-bloom-set`. */
export const getLocalLookProductById = (id: string): Product | undefined => {
  if (!id.startsWith('look-')) return undefined;
  const def = findLocalLookProduct(id);
  if (!def) return undefined;
  const lookId = id.slice('look-'.length, -(def.key.length + 1));
  return lookDefToProduct(lookId, def);
};

export interface ResolvedLookProduct {
  def: LookProductDef;
  product: Product;
}

export const resolveLookProducts = (look: Look, catalog: Product[]): ResolvedLookProduct[] =>
  look.products.map(def => {
    const match = def.catalogName
      ? catalog.find(p => p.name.trim().toLowerCase() === def.catalogName!.trim().toLowerCase())
      : undefined;
    return { def, product: match ?? lookDefToProduct(look.id, def) };
  });
