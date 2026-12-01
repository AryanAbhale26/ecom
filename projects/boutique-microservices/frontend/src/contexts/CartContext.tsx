import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, ReactNode } from 'react';
import { Product } from '../types';

export interface CartItem extends Product {
  quantity: number;
  /** Selected size, when the product's category has sizes. */
  size?: string;
  /** Unique per product + size, so one product can sit in the bag in two sizes. */
  lineId: string;
}

interface CartState {
  items: CartItem[];
  total: number;
  itemCount: number;
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: { product: Product; size?: string } }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'UPDATE_QUANTITY'; payload: { lineId: string; quantity: number } }
  | { type: 'CLEAR_CART' };

const initialState: CartState = {
  items: [],
  total: 0,
  itemCount: 0,
};

export const makeLineId = (productId: string, size?: string) =>
  size ? `${productId}::${size}` : productId;

const calculateTotal = (items: CartItem[]): number =>
  items.reduce((total, item) => {
    const price = typeof item.price === 'string' ? parseFloat(item.price) : item.price;
    return total + price * item.quantity;
  }, 0);

const calculateItemCount = (items: CartItem[]): number =>
  items.reduce((count, item) => count + item.quantity, 0);

const withTotals = (items: CartItem[]): CartState => ({
  items,
  total: calculateTotal(items),
  itemCount: calculateItemCount(items),
});

const cartReducer = (state: CartState, action: CartAction): CartState => {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { product, size } = action.payload;
      const lineId = makeLineId(product.id, size);
      const existing = state.items.find(item => item.lineId === lineId);
      if (existing) {
        return withTotals(
          state.items.map(item =>
            item.lineId === lineId ? { ...item, quantity: item.quantity + 1 } : item
          )
        );
      }
      return withTotals([...state.items, { ...product, size, lineId, quantity: 1 }]);
    }

    case 'REMOVE_ITEM':
      return withTotals(state.items.filter(item => item.lineId !== action.payload));

    case 'UPDATE_QUANTITY': {
      const { lineId, quantity } = action.payload;
      if (quantity <= 0) {
        return withTotals(state.items.filter(item => item.lineId !== lineId));
      }
      return withTotals(
        state.items.map(item => (item.lineId === lineId ? { ...item, quantity } : item))
      );
    }

    case 'CLEAR_CART':
      return initialState;

    default:
      return state;
  }
};

interface CartContextType extends CartState {
  addItem: (product: Product, size?: string) => void;
  /** Takes a cart line id (`item.lineId`). For unsized items this equals the product id. */
  removeItem: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = 'boutique-cart-v1';

/** Restores the bag after a refresh. Anything malformed is dropped rather than trusted. */
const loadCart = (): CartState => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return initialState;
    const items: CartItem[] = raw
      .filter(
        (i: any) =>
          i && typeof i.id === 'string' && typeof i.name === 'string' && Number.isFinite(Number(i.price)) &&
          Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 20
      )
      .slice(0, 50)
      .map((i: any) => ({ ...i, lineId: makeLineId(i.id, i.size) }));
    return withTotals(items);
  } catch {
    return initialState;
  }
};

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(cartReducer, initialState, loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
    } catch {
      // Storage full or blocked (private mode): the bag still works for this visit.
    }
  }, [state.items]);

  const addItem = useCallback((product: Product, size?: string) => {
    dispatch({ type: 'ADD_ITEM', payload: { product, size } });
  }, []);

  const removeItem = useCallback((lineId: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: lineId });
  }, []);

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { lineId, quantity } });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
  }, []);

  const value = useMemo(
    () => ({ ...state, addItem, removeItem, updateQuantity, clearCart }),
    [state, addItem, removeItem, updateQuantity, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
