"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "./types";
import { navigate, back } from "./navigation";

function notifyCart(productId: string) {
  void fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId }),
    keepalive: true,
  }).catch(() => {});
}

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
  customer: { name: string } | null;
  setCustomer: (customer: { name: string } | null) => void;
  // Admin auth
  isAdmin: boolean;
  adminToken: string | null;
  setAdmin: (token: string) => void;
  logoutAdmin: () => void;

  // Cart
  cart: CartItem[];
  setCartOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  refreshCart: (products: Product[]) => void;
  clearCart: () => void;
};

function clamp(item: Pick<CartItem, "maxStock" | "minimumQuantity">, qty: number) {
  return Math.max(item.minimumQuantity, Math.min(qty, item.maxStock));
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      customer: null,
      setCustomer: (customer) => set({ customer }),
      isAdmin: false,
      adminToken: null,
      setAdmin: (token) => set({ isAdmin: true, adminToken: token }),
      logoutAdmin: () => set({ isAdmin: false, adminToken: null }),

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
        if (!existing || existing.quantity < next.quantity) notifyCart(item.productId);
        set({ cart: existing ? cart.map((c) => (c === existing ? next : c)) : [...cart, next] });
      },
      removeFromCart: (productId) => set({ cart: get().cart.filter((c) => c.productId !== productId) }),
      updateQuantity: (productId, qty) => {
        if (!Number.isInteger(qty)) return;
        const item = get().cart.find(c=>c.productId===productId);
        if(item && qty>item.quantity && item.quantity<item.maxStock) notifyCart(productId);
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
              maxStock: Math.min(999,p.stock),
              minimumQuantity: p.minimumQuantity,
              unit: p.unit ?? undefined,
              imageUrl: p.images[0] || p.imageUrl || undefined,
            };
            return { ...updated, quantity: clamp(updated, item.quantity) };
          }),
        });
      },
      clearCart: () => set({ cart: [] }),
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
