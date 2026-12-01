import React, { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react';

interface BagUIContextType {
  isBagOpen: boolean;
  openBag: () => void;
  closeBag: () => void;
}

const BagUIContext = createContext<BagUIContextType | undefined>(undefined);

/** UI state only (is the slide-out bag open). Cart contents live in CartContext. */
export const BagUIProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isBagOpen, setOpen] = useState(false);
  const openBag = useCallback(() => setOpen(true), []);
  const closeBag = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ isBagOpen, openBag, closeBag }), [isBagOpen, openBag, closeBag]);
  return <BagUIContext.Provider value={value}>{children}</BagUIContext.Provider>;
};

export const useBagUI = () => {
  const ctx = useContext(BagUIContext);
  if (!ctx) throw new Error('useBagUI must be used within a BagUIProvider');
  return ctx;
};
