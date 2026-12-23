"use client";

import { navigate, useRoute, useAdminDialog } from "@/lib/navigation";


import { ShieldCheck, Lock, ArrowLeft } from "lucide-react";
import { AdminShell } from "./admin-shell";
import { LoginDialog } from "./login-dialog";
import { Dashboard } from "./dashboard";
import { ProductManager } from "./product-manager";
import { CategoryManager } from "./category-manager";
import { OrdersManager } from "./orders-manager";
import { SettingsForm } from "./settings-form";
import { BrandLogo } from "@/components/store/brand-logo";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export function AdminPanel() {
  const isAdmin = useStore((s) => s.isAdmin);
  const setView = useStore((s) => s.setView);

  const { parts } = useRoute();
  const active = parts[1] || "dashboard";
  const setActive = (tab: string) => navigate("admin/" + tab, parts[2] === "menu");
  const [loginOpen, setLoginOpen] = useAdminDialog("login");

  // Not authenticated: show a centered access-required card
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center">
            <BrandLogo size="lg" showText />
          </div>
          <div className="rounded-2xl border bg-card p-8 shadow-lg">
            <div className="flex flex-col items-center gap-4 text-center">
              <div
                className="flex size-16 items-center justify-center rounded-full text-white shadow-md"
                style={{ backgroundColor: "var(--brand-blue)" }}
              >
                <Lock className="size-7" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Admin access required
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Sign in with the admin password to manage your store.
                </p>
              </div>
              <Button
                onClick={() => setLoginOpen(true)}
                className="h-11 w-full gap-2 text-white shadow-sm transition-transform hover:scale-[1.02]"
                style={{ backgroundColor: "var(--brand-orange)" }}
              >
                <ShieldCheck className="size-4" />
                Sign In
              </Button>
              <button
                onClick={() => setView("store")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
                Back to Store
              </button>
            </div>
          </div>

        </div>

        <LoginDialog open={!!loginOpen} onOpenChange={setLoginOpen} />
      </div>
    );
  }

  // Authenticated: render admin shell with the active section
  const renderSection = () => {
    switch (active) {
      case "dashboard":
        return <Dashboard onNavigate={setActive} />;
      case "products":
        return <ProductManager />;
      case "categories":
        return <CategoryManager />;
      case "orders":
        return <OrdersManager />;
      case "settings":
        return <SettingsForm />;
      default:
        return <Dashboard onNavigate={setActive} />;
    }
  };

  return (
    <AdminShell active={active} onNavigate={setActive}>
      {renderSection()}
    </AdminShell>
  );
}

export default AdminPanel;
