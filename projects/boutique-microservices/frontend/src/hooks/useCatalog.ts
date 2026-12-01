import { useEffect, useState } from 'react';
import { Product } from '../types';
import { productService } from '../services/productService';

// One shared request per page load; looks re-use it as the user moves through the runway.
let catalogPromise: Promise<Product[]> | null = null;

const loadCatalog = () => {
  if (!catalogPromise) {
    catalogPromise = productService.getAll().catch(err => {
      console.warn('[useCatalog] Catalog unavailable, using look fallbacks.', err);
      catalogPromise = null; // allow a retry on the next mount
      return [];
    });
  }
  return catalogPromise;
};

export const useCatalog = () => {
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadCatalog().then(products => {
      if (!cancelled) {
        setCatalog(products);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { catalog, loading };
};
