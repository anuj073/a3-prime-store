"use client";
import { back, navigate, useRoute } from "@/lib/navigation";
import { CustomerAccount } from "./customer-account";
import { Notifications } from "@/components/notifications";

import { useEffect, useState } from "react";
import { Search, ShoppingCart, Moon, Sun, Menu, X } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "./brand-logo";
import { useStore } from "@/lib/store";
import type { StoreSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

type StoreHeaderProps = {
  settings: StoreSettings | null;
  onSearchChange: (q: string) => void;
  searchValue: string;
  onProduct: (id: string) => void;
};

export function StoreHeader({
  settings,
  onSearchChange,
  searchValue,
  onProduct,
}: StoreHeaderProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const {path, filters}=useRoute(); const mobileSearchOpen=path==="search";

  const cart = useStore((s) => s.cart);
  const setCartOpen = useStore((s) => s.setCartOpen);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const handleLogoClick = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Left: Logo */}
        <button
          onClick={handleLogoClick}
          className="flex shrink-0 items-center"
          aria-label="A3 Prime Store home"
        >
          <div className="hidden sm:block">
            <BrandLogo size="md" settings={settings} />
          </div>
          <div className="sm:hidden">
            <BrandLogo size="sm" settings={settings} showText={false} />
          </div>
        </button>

        {/* Center: Search (desktop) */}
        <div className="relative hidden flex-1 max-w-xl md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search for products, brands..."
            className="h-10 pl-9 pr-3"
            aria-label="Search products"
          />
        </div>

        {/* Right: Actions */}
        <div className="flex shrink-0 items-center gap-0 sm:gap-2">
          <CustomerAccount />
          <Notifications onProduct={onProduct} />
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className="hidden min-[385px]:inline-flex size-10"
            aria-label="Toggle theme"
          >
            {mounted &&
              (theme === "dark" ? (
                <Sun className="size-5" />
              ) : (
                <Moon className="size-5" />
              ))}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => mobileSearchOpen ? back() : navigate("search",false,filters)}
            className="size-10 md:hidden"
            aria-label="Toggle search"
          >
            {mobileSearchOpen ? (
              <X className="size-5" />
            ) : (
              <Search className="size-5" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCartOpen(true)}
            className="relative size-10"
            aria-label={`Open cart with ${cartCount} items`}
          >
            <ShoppingCart className="size-5" />
            {cartCount > 0 && (
              <Badge
                className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                style={{ backgroundColor: "var(--brand-orange)" }}
              >
                {cartCount > 99 ? "99+" : cartCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {/* Mobile search drawer */}
      <div
        className={cn(
          "overflow-hidden border-t bg-background/95 backdrop-blur-md transition-all md:hidden",
          mobileSearchOpen ? "max-h-20 py-3" : "max-h-0",
        )}
      >
        <div className="mx-auto max-w-7xl px-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search products, brands..."
              className="h-10 pl-9 pr-3"
              autoFocus={mobileSearchOpen}
              aria-label="Search products"
            />
          </div>
        </div>
      </div>
    </header>
  );
}

export default StoreHeader;
