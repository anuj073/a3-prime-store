"use client";

import { back, navigate, useRoute } from "@/lib/navigation";
import Loading from "@/app/loading";
import { useEffect, useState } from "react";
import { StoreHeader } from "./header";
import { Hero } from "./hero";
import { CategoryBar } from "./category-bar";
import { ProductGrid } from "./product-grid";
import { ProductModal } from "./product-modal";
import { CartDrawer } from "./cart-drawer";
import { CheckoutModal } from "./checkout-modal";
import { StoreFooter } from "./footer";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { Product, Category, StoreSettings } from "@/lib/types";

export function StoreFront() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catalog, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const { path, parts, filters } = useRoute();
  const search = filters.get("search") || "";
  const category = filters.get("category") || "all";
  const [refresh, setRefresh] = useState(0);
  const refreshCart = useStore((s) => s.refreshCart);
  const products = catalog.filter(
    (product) =>
      (category === "all" || product.category === category) &&
      [product.name, product.brand, product.description].some((value) =>
        value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const selectedProduct =
    parts[0] === "product" ? (catalog.find((product) => product.id === parts[1]) ?? null) : null;

  function filter(key: string, value: string) {
    const replacing = key === "search" && filters.has("search");
    if (!value || (key === "category" && value === "all")) filters.delete(key);
    else filters.set(key, value);
    const mobileSearch = key === "search" && path === "search";
    navigate(mobileSearch ? "search" : "", replacing || mobileSearch, filters);
  }

  // Load settings + categories once on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, c] = await Promise.all([api.getSettings(), api.getCategories()]);
        if (!cancelled) {
          setSettings(s);
          setCategories(c);
        }
      } catch (err) {
        console.error("Failed to load store settings/categories:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cartOpen = path === "cart";
  useEffect(() => {
    let cancelled = false;
    api
      .getProducts()
      .then((data) => {
        if (cancelled) return;
        setProducts(data);
        if (useStore.getState().cart.length) refreshCart(data);
      })
      .catch(() => {
        if (!cancelled) console.error("Could not refresh products");
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cartOpen, refreshCart, refresh]);

  if (loadingProducts) return <Loading />;

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader
        onProduct={(id)=>{setRefresh(n=>n+1); navigate("product/"+id)}}
        settings={settings}
        onSearchChange={(q) => filter("search", q)}
        searchValue={search}
      />

      <main className="flex-1">
        {settings && <Hero settings={settings} />}

        <section
          id="products-section"
          className="mx-auto w-full max-w-7xl scroll-mt-32 px-3 py-8 sm:px-6"
        >
          <CategoryBar
            categories={categories}
            selected={category}
            onSelect={(c) => filter("category", c)}
          />

          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Our Products
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {loadingProducts
                  ? "Loading products..."
                  : `${products.length} ${products.length === 1 ? "product" : "products"} found`}
                {search.trim() && (
                  <>
                    {" "}
                    for &ldquo;<span className="font-medium text-foreground">{search.trim()}</span>
                    &rdquo;
                  </>
                )}
              </p>
            </div>
          </div>

          <ProductGrid
            products={products}
            loading={loadingProducts}
            onProductClick={(p) => navigate("product/" + p.id, false, filters)}
            contactPhone={settings?.phone}
          />
        </section>
      </main>

      {settings && <StoreFooter settings={settings} />}

      {/* Overlays */}
      <ProductModal
        product={selectedProduct}
        open={!!selectedProduct}
        onOpenChange={(open) => {
          if (!open) back();
        }}
        contactPhone={settings?.phone}
      />
      <CartDrawer onCheckout={() => navigate("checkout")} />
      {path === "checkout" && (
        <CheckoutModal
          open
          onOpenChange={(open) => {
            if (!open) back("cart");
          }}
          onPlaced={() => {setRefresh(n=>n+1);navigate("", true)}}
        />
      )}
    </div>
  );
}

export default StoreFront;
