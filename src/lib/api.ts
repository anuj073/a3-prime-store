import type { Product, Category, StoreSettings, Order } from "./types";

const API_BASE = "";

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    // Always bypass the browser HTTP cache so freshly added/edited products,
    // categories, settings and orders show up in every browser immediately.
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (res.status === 401 && url !== "/api/auth") window.dispatchEvent(new Event("a3-expired"));
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Products
  getProducts: (params?: {
    category?: string;
    search?: string;
    featured?: boolean;
    admin?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set("category", params.category);
    if (params?.search) q.set("search", params.search);
    if (params?.featured) q.set("featured", "true");
    if (params?.admin) q.set("admin", "true");
    return fetchJson<Product[]>(`/api/products?${q.toString()}`);
  },
  getProduct: (id: string) => fetchJson<Product>(`/api/products/${id}`),
  createProduct: (data: Partial<Product>) =>
    fetchJson<Product>(`/api/products`, { method: "POST", body: JSON.stringify(data) }),
  updateProduct: (id: string, data: Partial<Product>) =>
    fetchJson<Product>(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteProduct: (id: string) =>
    fetchJson<{ success: boolean }>(`/api/products/${id}`, { method: "DELETE" }),

  // Categories
  getCategories: () => fetchJson<Category[]>(`/api/categories`),
  createCategory: (data: Partial<Category>) =>
    fetchJson<Category>(`/api/categories`, { method: "POST", body: JSON.stringify(data) }),
  updateCategory: (id: string, data: Partial<Category>) =>
    fetchJson<Category>(`/api/categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCategory: (id: string) =>
    fetchJson<{ success: boolean }>(`/api/categories/${id}`, { method: "DELETE" }),

  // Settings
  getSettings: () => fetchJson<StoreSettings>(`/api/settings`),
  updateSettings: (data: Partial<StoreSettings> & { adminPassword?: string }) =>
    fetchJson<StoreSettings>(`/api/settings`, { method: "PUT", body: JSON.stringify(data) }),

  // Auth
  login: (password: string) =>
    fetchJson<{ authenticated: boolean }>(`/api/auth`, {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  session: () => fetchJson<{ authenticated: boolean }>("/api/auth"),
  logout: () => fetchJson("/api/auth", { method: "DELETE" }),
  deleteOrder: (id: string) => fetchJson(`/api/orders/${id}`, { method: "DELETE" }),

  // Orders
  getOrders: () => fetchJson<Order[]>(`/api/orders`),
  createOrder: (data: any) =>
    fetchJson<Order>(`/api/orders`, { method: "POST", body: JSON.stringify(data) }),

  // Upload (FormData)
  uploadImage: async (file: File): Promise<{ url: string }> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/upload`, { method: "POST", body: fd });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || "Upload failed");
    }
    return res.json();
  },

  // Seed
  seed: () => fetchJson(`/api/seed`, { method: "POST" }),
};
