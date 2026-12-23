"use client";
import { useAdminDialog } from "@/lib/navigation";
import { Notifications } from "@/components/notifications";

import { type ReactNode } from "react";
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  Settings,
  Menu,
  ExternalLink,
  LogOut,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BrandLogo } from "@/components/store/brand-logo";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type AdminShellProps = {
  active: string;
  onNavigate: (section: string) => void;
  children: ReactNode;
};

type NavItem = {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
};

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "settings", label: "Settings", icon: Settings },
];

function NavList({
  active,
  onNavigate,
  onAfterNavigate,
}: {
  active: string;
  onNavigate: (s: string) => void;
  onAfterNavigate?: () => void;
}) {
  return (
    <nav
      className="flex flex-col gap-1 px-3 py-4"
      aria-label="Admin navigation"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              onNavigate(item.id);
              onAfterNavigate?.();
            }}
            className={cn(
              "group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-blue-600 text-white shadow-sm"
                : "text-white/80 hover:bg-white/10 hover:text-white",
            )}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                isActive ? "text-foreground" : "opacity-90",
              )}
              style={isActive ? { color: "white" } : undefined}
            />
            <span>{item.label}</span>
            {isActive && (
              <span
                className="ml-auto h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--brand-orange)" }}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3 border-b border-white/15 px-4 py-5">
      <div className="flex size-10 items-center justify-center rounded-lg bg-white shadow-sm">
        <span
          className="text-lg font-extrabold brand-gradient-text"
          aria-hidden="true"
        >
          A3
        </span>
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-sm font-bold text-white">Admin Panel</span>
        <span className="text-[11px] text-white/70">A3 Prime Store</span>
      </div>
    </div>
  );
}

export function AdminShell({ active, onNavigate, children }: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useAdminDialog("menu");

  const logoutAdmin = useStore((s) => s.logoutAdmin);

  const handleViewStore = () => {
    window.open("/", "_blank", "noopener,noreferrer");
  };

  const handleLogout = async () => {
    const token = useStore.getState().adminToken;
    if (token) {
      const res = await fetch("/api/auth", {
        method: "DELETE",
        headers: { "x-admin-token": token },
      }).catch(() => null);
      if (!res?.ok) {
        toast.error("Could not sign out. Try again.");
        return;
      }
    }
    logoutAdmin();

    toast.success("Signed out", {
      description: "You have been logged out of the admin panel.",
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-background px-4 shadow-sm sm:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin menu"
        >
          <Menu className="size-5" />
        </Button>

        <div className="flex items-center gap-2 lg:hidden">
          <BrandLogo size="sm" showText={false} />
          <span className="hidden sm:inline text-sm font-bold">
            Admin Panel
          </span>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <h1 className="text-lg font-bold tracking-tight">
            <span className="text-[var(--brand-blue)]">A3 Prime</span>{" "}
            <span className="text-[var(--brand-orange)]">Store</span>{" "}
            <span className="text-muted-foreground">· Admin</span>
          </h1>
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Notifications admin />
          <Button
            variant="outline"
            size="sm"
            onClick={handleViewStore}
            className="h-9 gap-1.5"
            aria-label="View store"
          >
            <ExternalLink className="size-4" />
            <span className="hidden sm:inline">View Store</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label="Log out"
            onClick={handleLogout}
            className="h-9 gap-1.5"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col bg-[#101d36] text-white lg:flex">
          <SidebarBrand />
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <NavList active={active} onNavigate={onNavigate} />
          </div>
          <div className="border-t border-white/15 p-3">
            <button
              onClick={handleViewStore}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Store className="size-4" />
              <span>Open storefront</span>
            </button>
          </div>
        </aside>

        {/* Mobile sidebar (Sheet) */}
        <Sheet open={!!mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="w-72 border-0 bg-[#101d36] p-0 text-white"
          >
            <SheetTitle className="sr-only">Admin navigation</SheetTitle>
            <SidebarBrand />
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              <NavList
                active={active}
                onNavigate={onNavigate}

              />
            </div>
            <div className="border-t border-white/15 p-3">
              <button
                onClick={() => {
                  setMobileOpen(false);
                  handleViewStore();
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Store className="size-4" />
                <span>Open storefront</span>
              </button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Main content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 xl:p-8">{children}</main>
      </div>
    </div>
  );
}

export default AdminShell;
