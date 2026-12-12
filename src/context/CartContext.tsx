import React, { createContext, useContext, useState, useEffect } from 'react';
import { HydratedProductVariant } from '../types/database';

export interface CartItem {
  variant: HydratedProductVariant;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (variant: HydratedProductVariant, quantity?: number) => void;
  addItems: (itemsToAdd: { variant: HydratedProductVariant; quantity: number }[], openDrawer?: boolean) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  totalMrp: number;
  totalSavings: number;
  wholesaleSavings: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'sns_cart_v1';

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to persist cart:', e);
    }
  }, [items]);

  const addItems = (
    itemsToAdd: { variant: HydratedProductVariant; quantity: number }[],
    openDrawer = true
  ) => {
    setItems((prev) => {
      let updated = [...prev];
      for (const { variant, quantity } of itemsToAdd) {
        if (quantity <= 0) continue;
        const existingIdx = updated.findIndex((i) => i.variant.id === variant.id);
        if (existingIdx >= 0) {
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: updated[existingIdx].quantity + quantity,
          };
        } else {
          updated.push({ variant, quantity });
        }
      }
      return updated;
    });
    if (openDrawer) {
      setIsCartOpen(true);
    }
  };

  const addItem = (variant: HydratedProductVariant, quantity = 1) => {
    addItems([{ variant, quantity }], true);
  };

  const removeItem = (variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variant.id !== variantId));
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(variantId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.variant.id === variantId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  // B2C pricing logic: Pure consumer selling price & MRP savings
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.variant.selling_price * i.quantity, 0);
  const totalMrp = items.reduce((sum, i) => sum + (i.variant.mrp || i.variant.selling_price) * i.quantity, 0);
  const totalSavings = Math.max(0, totalMrp - subtotal);
  const wholesaleSavings = 0;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        addItems,
        removeItem,
        updateQuantity,
        clearCart,
        totalItems,
        subtotal,
        totalMrp,
        totalSavings,
        wholesaleSavings,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
