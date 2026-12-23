"use client";
import { back, navigate, useRoute } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { UserRound, LogOut, Package, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

type Receipt = {
  orderNumber: string;
  status: string;
  total: string;
  createdAt: string;
};
export function CustomerAccount({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const customer = useStore((s) => s.customer);
  const setCustomer = useStore((s) => s.setCustomer);
  const {path}=useRoute();
  const open=standalone || path==="account";
  const setOpen=(value:boolean)=>{if(value)navigate("account");else if(location.hash==="#account")back()};
  const [signup, setSignup] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<Receipt[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        if (controller.signal.aborted) return;
        setCustomer(data.customer);
        setOrders(data.orders);
      })
      .catch(() => {
        if (!controller.signal.aborted && open)
          setError("Could not load your account. Please try again.");
      });
    return () => controller.abort();
  }, [open, setCustomer]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const action = signup ? "signup" : "login";
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to continue.");
      setCustomer(data.customer);
      if (standalone) {
        const receipt = await fetch("/api/account", { cache: "no-store" });
        if (!receipt.ok)
          throw Error("Could not load orders. Refresh to try again.");
        setOrders((await receipt.json()).orders);
      }
      if (!standalone) setOpen(false);
      toast.success(
        signup ? "Account created" : "Welcome back, " + data.customer.name,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }
  async function logout() {
    setPending(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (!res.ok) throw new Error();
      setOrders(null);
      setCustomer(null);
      if (!standalone) setOpen(false);
      toast.success("Signed out");
    } catch {
      setError("Could not sign out. Please retry.");
    } finally {
      setPending(false);
    }
  }
  const content = (
    <>
      {" "}
      {customer ? (
        <div className="space-y-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <Package className="size-4" />
            My orders
          </h3>
          {!orders ? (
            <p className="text-sm">Loading orders…</p>
          ) : orders.length === 0 ? (
            <p className="rounded-lg bg-muted p-4 text-sm">
              Orders placed while signed in will appear here.
            </p>
          ) : (
            <ul className="divide-y">
              {orders.map((o) => (
                <li key={o.orderNumber} className="py-3 text-sm">
                  <div className="flex justify-between gap-2 font-semibold">
                    <span>{o.orderNumber}</span>
                    <span>₹{Number(o.total).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-muted-foreground">
                    <time>
                      {new Date(o.createdAt).toLocaleDateString("en-IN")}
                    </time>
                    <span className="capitalize">{o.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Button
            className="w-full"
            variant="outline"
            disabled={pending}
            onClick={logout}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {signup && (
            <div className="grid gap-2">
              <Label htmlFor="account-name">Full name</Label>
              <Input
                id="account-name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="account-email">Email address</Label>
            <Input
              id="account-email"
              name="email"
              required
              type="email"
              maxLength={254}
              autoComplete="email"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="account-password">Password</Label>
            <Input
              id="account-password"
              type="password"
              name="password"
              required
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </div>
          <Button disabled={pending} type="submit" className="w-full h-11">
            {pending ? (
              <Loader2 className="size-5 animate-spin" />
            ) : signup ? (
              "Create account"
            ) : (
              "Sign in"
            )}
          </Button>
          <button
            disabled={pending}
            type="button"
            className="block w-full text-sm font-medium text-primary hover:underline"
            onClick={() => {
              setSignup((v) => !v);
              setError("");
            }}
          >
            {signup
              ? "Already have an account? Sign in"
              : "New here? Create account"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
  if (standalone)
    return (
      <main className="min-h-dvh bg-muted/40 px-4 py-8 sm:py-16">
        <div className="mx-auto max-w-lg">
          <a href="/" className="text-sm font-medium hover:underline">
            ← Back to A3 Prime Store
          </a>
          <section className="mt-5 space-y-6 rounded-3xl border bg-card p-6 shadow-sm sm:p-9">
            <div className="grid size-12 place-items-center rounded-2xl bg-blue-100 text-blue-800">
              <UserRound />
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {customer
                  ? "Hi, " + customer.name
                  : signup
                    ? "Create account"
                    : "Sign in"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {customer
                  ? "Your recent orders with A3 Prime Store."
                  : signup
                    ? "Save your name and track new orders. You can also shop as a guest."
                    : "Sign in to see your orders."}
              </p>
            </div>

            {content}
            <a
              href="/"
              className="block text-center text-sm font-semibold text-primary hover:underline"
            >
              Continue shopping →
            </a>
          </section>
        </div>
      </main>
    );
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!pending) {
          setOpen(v);
          setError("");
          setOrders(null);
          setSignup(true);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          aria-label={customer ? "My account" : "Sign in or create account"}
          className="size-10 gap-2 px-0 lg:w-auto lg:px-3"
        >
          <UserRound className="size-5" />
          <span className="hidden lg:inline">
            {customer ? "My account" : "Account"}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {customer
              ? "Hi, " + customer.name
              : signup
                ? "Create account"
                : "Sign in"}
          </DialogTitle>
          <DialogDescription>
            {customer
              ? "Your recent orders with A3 Prime Store."
              : signup
                ? "Save your name and track new orders. You can also shop as a guest."
                : "Sign in to see your orders."}
          </DialogDescription>
        </DialogHeader>
        {content}
        {customer && (
          <a
            className="text-center text-sm font-semibold text-primary hover:underline"
            href="/account"
          >
            Open account page →
          </a>
        )}
      </DialogContent>
    </Dialog>
  );
}
