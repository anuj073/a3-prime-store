"use client";
import { PushButton } from "./push-button";
import { useEffect, useState, useRef } from "react";
import { Bell, PackagePlus, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useStore } from "@/lib/store";

type Notice = { id: string; name: string; at: string; additions?: number };

export function Notifications({
  admin = false,
  onProduct,
}: {
  admin?: boolean;
  onProduct?: (id: string) => void;
}) {
  const token = useStore((s) => s.adminToken);
  const [rows, setRows] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = admin ? "a3.cart-alerts" : "a3.arrivals";
  const [read, setRead] = useState(() => localStorage.getItem(key) || "");
  const [enabled, setEnabled] = useState(
    () => localStorage.getItem(key + ".popup") === "yes",
  );
  const title = admin ? "Cart activity" : "New arrivals";
  const latest = useRef<string | undefined>(undefined);
  const unread = rows.filter((row) => row.at > read).length;
  useEffect(() => {
    let active = true,
      busy = false;
    async function poll() {
      if (!active || busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch(
          admin ? "/api/notifications?scope=cart" : "/api/notifications",
          {
            cache: "no-store",
            headers: admin && token ? { "x-admin-token": token } : {},
          },
        );
        if (!active) return;
        if (admin && res.status === 401) {
          useStore.getState().logoutAdmin();
          return;
        }
        if (!res.ok) throw Error();
        const list: Notice[] = await res.json();
        if (!active) return;
        const first = list[0];
        if (
          latest.current !== undefined &&
          first &&
          first.at > latest.current
        ) {
          const message = admin
            ? "Added to cart · " + first.name
            : "Just arrived · " + first.name;
          toast(message);
          if (
            enabled &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(title, { body: message, tag: key });
            } catch {}
          }
        }
        latest.current = first?.at ?? "";
        setRows(list);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      } finally {
        busy = false;
      }
    }
    void poll();
    const timer = setInterval(poll, 20000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    };
  }, [admin, token, enabled, title, key, open]);
  function mark() {
    if (rows[0]) {
      localStorage.setItem(key, rows[0].at);
      setRead(rows[0].at);
    }
  }
  async function toggle() {
    if (!enabled && (await Notification.requestPermission()) !== "granted") {
      toast.error("Allow notifications in your browser settings first.");
      return;
    }
    localStorage.setItem(key + ".popup", enabled ? "no" : "yes");
    setEnabled(!enabled);
  }
  const Icon = admin ? ShoppingCart : PackagePlus;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-10"
          aria-label={title + " · " + unread + " unread"}
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute top-0 right-0 min-w-4 rounded-full bg-[var(--brand-orange)] px-1 text-[10px] text-white">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,92vw)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-bold">{title}</h2>
          <button
            onClick={mark}
            disabled={!unread}
            className="text-xs font-medium text-primary disabled:opacity-40"
          >
            Mark all read
          </button>
        </div>
        <div className="px-3 py-2"><PushButton topic={admin?"orders":"products"}/></div>
        {admin && (
          <p className="px-4 pt-3 text-xs text-muted-foreground">
            Anonymous additions grouped by product and hour over the last day.
          </p>
        )}
        <div className="max-h-72 overflow-y-auto p-2">
          {failed ? (
            <p className="p-3 text-sm">Unable to refresh. Retrying shortly.</p>
          ) : (
            !rows.length && (
              <p className="p-3 text-sm text-muted-foreground">
                {admin
                  ? "No recent cart activity."
                  : "New products will appear here."}
              </p>
            )
          )}
          {rows.map((row) => (
            <button
              key={row.id}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted"
              onClick={() => {
                mark();
                setOpen(false);
                onProduct?.(row.id);
              }}
            >
              <Icon className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {row.name}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {admin ? row.additions + " added · " : ""}
                  {new Date(row.at).toLocaleString("en-IN", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </span>
              {row.at > read && (
                <span className="size-2 rounded-full bg-[var(--brand-orange)]" />
              )}
            </button>
          ))}
        </div>
        {admin && "Notification" in window && window.isSecureContext && (
          <button
            className="w-full border-t p-3 text-xs font-semibold text-primary"
            onClick={toggle}
          >
            {enabled ? "Disable" : "Enable"} browser alerts while viewing this
            page
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
