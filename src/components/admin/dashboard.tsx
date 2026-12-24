"use client";
import { ImagePreview } from "@/components/image-preview";

import { useEffect, useState, useCallback } from "react";
import {
  Package,
  Tags,
  Plus,
  RefreshCw,
  ShoppingCart,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  Star,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { api } from "@/lib/api";
import type { Product, Category, Order } from "@/lib/types";

type DashboardProps = {
  token: string;
  onNavigate?: (section: string) => void;
};

function formatPrice(p: number): string {
  return `₹${Number.isInteger(p) ? p : p.toFixed(2)}`;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toLowerCase();
  if (s === "delivered")
    return (
      <Badge className="bg-emerald-600 text-[10px] uppercase text-white hover:bg-emerald-600">
        Delivered
      </Badge>
    );
  if (s === "pending")
    return (
      <Badge
        className="text-[10px] uppercase text-white"
        style={{ backgroundColor: "oklch(0.7 0.18 60)" }}
      >
        Pending
      </Badge>
    );
  if (s === "cancelled")
    return (
      <Badge variant="destructive" className="text-[10px] uppercase">
        Cancelled
      </Badge>
    );
  if (s === "confirmed")
    return (
      <Badge className="bg-blue-600 text-[10px] uppercase text-white hover:bg-blue-600">
        Confirmed
      </Badge>
    );
  return (
    <Badge variant="secondary" className="text-[10px] uppercase">
      {status || "Unknown"}
    </Badge>
  );
}

export function Dashboard({ token, onNavigate }: DashboardProps) {
  const [today, setToday] = useState(() => new Date());
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ps, cats, os] = await Promise.all([
        api.getProducts({ admin: true }, token),
        api.getCategories(token),
        api.getOrders(token),
      ]);
      setToday(new Date());
      setProducts(ps);
      setCategories(cats);
      setOrders([...os].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to load dashboard";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Stats
  const totalProducts = products.length;
  const totalCategories = categories.length;
  const totalOrders = orders.length;
  const revenue = orders
    .filter((o) => o.status === "delivered")
    .reduce((sum, o) => sum + (o.total || 0), 0);

  // Low stock
  const lowStock = products
    .filter((p) => p.stock < 10)
    .sort((a, b) => a.stock - b.stock);

  // Recent orders (last 5)
  const recentOrders = orders.slice(0, 5);

  // Featured
  const featured = products.filter((p) => p.featured);

  const pending = orders.filter((o) => o.status === "pending").length;
  const soldOut = products.filter((p) => p.stock === 0).length;
  const zone = "Asia/Kolkata";
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const counts = new Map<string, number>();
  for (const o of orders) {
    const key = day.format(new Date(o.createdAt));
    counts.set(key, 1 + (counts.get(key) ?? 0));
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getTime() - (6 - i) * 86400000);
    return {
      label: date.toLocaleDateString("en-IN", {
        weekday: "short",
        timeZone: zone,
      }),
      count: counts.get(day.format(date)) ?? 0,
    };
  });
  const maximum = Math.max(1, ...week.map((d) => d.count));
  const stats = [
    {
      label: "Revenue",
      value: formatPrice(revenue),
      hint: "Delivered orders",
      icon: IndianRupee,
      style: "bg-emerald-100 text-emerald-800",
      target: "orders/delivered",
    },
    {
      label: "Orders",
      value: totalOrders,
      hint: pending + " pending",
      icon: ShoppingCart,
      style: "bg-blue-100 text-blue-800",
      target: "orders",
    },
    {
      label: "Products",
      value: totalProducts,
      hint: featured.length + " featured",
      icon: Package,
      style: "bg-violet-100 text-violet-800",
      target: "products",
    },
    {
      label: "Categories",
      value: totalCategories,
      hint: "Manage categories",
      icon: Tags,
      style: "bg-orange-100 text-orange-800",
      target: "categories",
    },
  ];
  if (error)
    return (
      <Card className="items-center p-6">
        <p role="alert">{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    );
  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-sm text-muted-foreground">
            Welcome back ·{" "}
            {today.toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: zone,
            })}
          </p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Store overview
          </h2>
        </div>
        <div className="flex gap-2">
          <Button disabled={loading} variant="outline" onClick={load}>
            <RefreshCw className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
          <Button
            className="bg-blue-700 text-white hover:bg-blue-800"
            onClick={() => onNavigate?.("products/new")}
          >
            <Plus />
            Add product
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, hint, style, target }) => (
          <button
            key={label}
            onClick={() => onNavigate?.(target)}
            className="rounded-2xl border bg-card p-4 text-left shadow-xs transition-colors hover:border-blue-400 sm:p-5"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <span
                className={
                  "grid size-8 shrink-0 place-items-center rounded-xl " + style
                }
              >
                <Icon size={17} />
              </span>
              {label}
            </span>
            <span className="mt-3 block break-words text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
              {loading ? "…" : value}
            </span>
            <span className="text-xs text-muted-foreground">
              {loading ? "Loading…" : hint}
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="gap-4 p-5 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Order activity</h3>
            <span className="text-xs text-muted-foreground">
              Last 7 days · IST
            </span>
          </div>
          {loading ? (
            <Skeleton className="h-36" />
          ) : (
            <div className="flex h-36 items-end justify-around gap-2">
              {week.map((d, i) => (
                <div
                  key={d.label}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 text-xs"
                >
                  <span className="font-semibold tabular-nums">{d.count}</span>
                  <div
                    className={
                      "w-full max-w-11 rounded-t-md " +
                      (d.count === 0
                        ? "bg-muted"
                        : i === 6
                          ? "bg-blue-700"
                          : "bg-blue-400")
                    }
                    style={{ height: Math.max(2, (94 * d.count) / maximum) }}
                  />
                  <span className="text-muted-foreground">{d.label}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card className="gap-2 p-5 xl:col-span-2">
          <h3 className="mb-1 font-semibold">Needs attention</h3>
          {[
            {
              label: "Pending orders",
              value: pending,
              target: "orders/pending",
              color: "bg-amber-100 text-amber-900",
            },
            {
              label: "Low stock (under 10)",
              value: lowStock.length,
              target: "products/low",
              color: "bg-orange-100 text-orange-900",
            },
            {
              label: "Out of stock",
              value: soldOut,
              target: "products/out",
              color: "bg-rose-100 text-rose-900",
            },
          ].map((item) => (
            <button
              key={item.target}
              className="flex items-center gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm hover:bg-muted"
              onClick={() => onNavigate?.(item.target)}
            >
              <span
                className={"min-w-8 rounded-lg p-1 font-semibold " + item.color}
              >
                {loading ? "…" : item.value}
              </span>
              {item.label}
              <ArrowRight size={16} className="ml-auto" />
            </button>
          ))}
        </Card>
      </div>
      {/* Secondary row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Low stock alert */}
        <Card className="gap-0 lg:col-span-1">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-5 text-amber-500" />
              Low Stock Alert
            </CardTitle>
            <CardDescription>
              Products with less than 10 units in stock.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-72">
              {loading ? (
                <div className="flex flex-col gap-3 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={`sk-ls-${i}`} className="flex items-center gap-3">
                      <Skeleton className="size-10 rounded-lg" />
                      <Skeleton className="h-4 flex-1" />
                      <Skeleton className="h-5 w-14" />
                    </div>
                  ))}
                </div>
              ) : lowStock.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-8 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-emerald-100">
                    <Package className="size-6 text-emerald-600" />
                  </div>
                  <p className="text-sm font-medium">All stocked up!</p>
                  <p className="text-xs text-muted-foreground">
                    No products are running low.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {lowStock.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border bg-muted">
                        {p.imageUrl || p.images?.[0] ? (
                          <ImagePreview src={p.imageUrl || p.images[0]} alt={p.name} gallery={p.images}>
                            <img
                              src={p.imageUrl || p.images[0]}
                              alt={p.name}
                              className="size-full object-contain"
                              loading="lazy"
                            />
                          </ImagePreview>
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <Package className="size-4" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="line-clamp-1 text-sm font-medium text-foreground">
                          {p.name}
                        </span>
                        {p.brand && (
                          <span className="text-[11px] text-muted-foreground">
                            {p.brand}
                          </span>
                        )}
                      </div>
                      {p.stock <= 0 ? (
                        <Badge
                          variant="destructive"
                          className="text-[10px] uppercase"
                        >
                          Out
                        </Badge>
                      ) : (
                        <Badge
                          className="text-[10px] uppercase text-white"
                          style={{ backgroundColor: "oklch(0.7 0.18 60)" }}
                        >
                          {p.stock} left
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
            {!loading && lowStock.length > 0 && (
              <div className="border-t p-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.("products/low")}
                  className="w-full gap-1.5 text-[var(--brand-blue)]"
                >
                  Manage products
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent orders */}
        <Card className="gap-0 lg:col-span-1">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart
                className="size-5"
                style={{ color: "var(--brand-blue)" }}
              />
              Recent Orders
            </CardTitle>
            <CardDescription>
              The 5 most recent customer orders.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-72">
              {loading ? (
                <div className="flex flex-col gap-3 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={`sk-r-${i}`} className="flex items-center gap-3">
                      <Skeleton className="size-9 rounded-full" />
                      <div className="flex-1">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="mt-1.5 h-3 w-16" />
                      </div>
                      <Skeleton className="h-5 w-16" />
                    </div>
                  ))}
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-8 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                    <ShoppingCart className="size-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">No orders yet</p>
                  <p className="text-xs text-muted-foreground">
                    Orders will show up here once customers start shopping.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {recentOrders.map((o) => (
                    <li
                      key={o.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <span className="text-xs font-bold">
                          {o.customerName?.[0]?.toUpperCase() || "U"}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-center gap-2">
                          <span className="line-clamp-1 text-sm font-medium text-foreground">
                            {o.customerName}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDate(o.createdAt)}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-sm font-semibold text-[var(--brand-blue)]">
                          {formatPrice(o.total)}
                        </span>
                        <StatusBadge status={o.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
            {!loading && recentOrders.length > 0 && (
              <div className="border-t p-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.("orders")}
                  className="w-full gap-1.5 text-[var(--brand-blue)]"
                >
                  View all orders
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Featured products */}
        <Card className="gap-0 lg:col-span-1">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="size-5 fill-amber-400 text-amber-400" />
              Featured Products
            </CardTitle>
            <CardDescription>
              {loading
                ? "Loading…"
                : `${featured.length} product${featured.length === 1 ? "" : "s"} marked as featured`}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-72">
              {loading ? (
                <div className="flex flex-col gap-3 p-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={`sk-f-${i}`} className="flex items-center gap-3">
                      <Skeleton className="size-10 rounded-lg" />
                      <Skeleton className="h-4 flex-1" />
                    </div>
                  ))}
                </div>
              ) : featured.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-8 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                    <Star className="size-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">No featured products</p>
                  <p className="text-xs text-muted-foreground">
                    Mark products as featured to highlight them on your
                    homepage.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {featured.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border bg-muted">
                        {p.imageUrl || p.images?.[0] ? (
                          <ImagePreview src={p.imageUrl || p.images[0]} alt={p.name} gallery={p.images}>
                            <img
                              src={p.imageUrl || p.images[0]}
                              alt={p.name}
                              className="size-full object-contain"
                              loading="lazy"
                            />
                          </ImagePreview>
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <Package className="size-4" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="line-clamp-1 text-sm font-medium text-foreground">
                          {p.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {p.brand || "—"} · {formatPrice(p.price)}
                        </span>
                      </div>
                      <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" />
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
            {!loading && featured.length > 0 && (
              <div className="border-t p-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.("products/featured")}
                  className="w-full gap-1.5 text-[var(--brand-blue)]"
                >
                  Manage products
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Footer mini-stat */}
      {!loading && (
        <Card className="bg-muted/30 p-4">
          <div className="flex items-center gap-3">
            <TrendingUp
              className="size-5 shrink-0"
              style={{ color: "var(--brand-blue)" }}
            />
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">
                {totalOrders > 0
                  ? `Average order value: ${formatPrice(
                      revenue /
                        Math.max(
                          1,
                          orders.filter((o) => o.status === "delivered").length,
                        ),
                    )}`
                  : "No paid orders yet — your dashboard will populate once customers start buying."}
              </span>
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

export default Dashboard;
