"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "./types";
import { navigate, back } from "./navigation";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  imageUrl?: string;
  unit?: string;
  quantity: number;
  minimumQuantity: number;
  maxStock: number;
};

type AppState = {
  isAdmin: boolean;
  setAdmin: (admin: boolean) => void;
  logoutAdmin: () => void;
  cart: CartItem[];
  setCartOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  refreshCart: (products: Product[]) => void;
  clearCart: () => void;
  setView: (view: "store" | "admin") => void;
};

function clamp(item: Pick<CartItem, "maxStock" | "minimumQuantity">, qty: number) {
  return Math.max(item.minimumQuantity, Math.min(qty, item.maxStock));
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      isAdmin: false,
      setAdmin: (isAdmin) => set({ isAdmin }),
      logoutAdmin: () => set({ isAdmin: false }),
      cart: [],
      setCartOpen: (open) => {
        if (open) navigate("cart");
        else back();
      },
      addToCart: (item, qty = 1) => {
        if (item.maxStock < item.minimumQuantity || !Number.isInteger(qty) || qty < 1) return;
        const cart = get().cart;
        const existing = cart.find((c) => c.productId === item.productId);
        const next = { ...item, quantity: clamp(item, (existing?.quantity ?? 0) + qty) };
        set({ cart: existing ? cart.map((c) => (c === existing ? next : c)) : [...cart, next] });
      },
      removeFromCart: (productId) => set({ cart: get().cart.filter((c) => c.productId !== productId) }),
      updateQuantity: (productId, qty) => {
        if (!Number.isInteger(qty)) return;
        set({
          cart: get().cart.map((c) =>
            c.productId === productId ? { ...c, quantity: clamp(c, qty) } : c,
          ),
        });
      },
      refreshCart: (products) => {
        const byId = new Map(products.map((p) => [p.id, p]));
        set({
          cart: get().cart.map((item) => {
            const p = byId.get(item.productId);
            if (!p?.showPrice || p.stock < p.minimumQuantity) return { ...item, maxStock: 0 };
            const updated = {
              ...item,
              name: p.name,
              price: p.price,
              maxStock: p.stock,
              minimumQuantity: p.minimumQuantity,
              unit: p.unit ?? undefined,
              imageUrl: p.images[0] || p.imageUrl || undefined,
            };
            return { ...updated, quantity: clamp(updated, item.quantity) };
          }),
        });
      },
      clearCart: () => set({ cart: [] }),
      setView: (view) => navigate(view === "store" ? "" : "admin/dashboard"),
    }),
    {
      name: "a3-prime-store",
      partialize: (state) => ({ cart: state.cart }),
      merge: (persisted, current) => {
        const saved = (persisted as Partial<AppState>)?.cart;
        return {
          ...current,
          cart: Array.isArray(saved)
            ? saved.map((c) => ({ ...c, minimumQuantity: c.minimumQuantity ?? 1 }))
            : [],
        };
      },
    },
  ),
);
