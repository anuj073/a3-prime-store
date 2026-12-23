"use client";

import { Bell, BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Topic = "products" | "orders";

async function preference(subscription: PushSubscription, topic: Topic, enabled?: boolean) {
  const response = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(topic === "orders" ? {"x-admin-token":"session"} : {}) },
    body: JSON.stringify({ subscription, topic, enabled }),
  });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? "Sign in again to enable order alerts."
        : "Could not save alerts on this browser.",
    );
  return response.json() as Promise<{ enabled: boolean }>;
}

export function PushButton({ topic }: { topic: Topic }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = topic === "products" ? "New product alerts" : "New order alerts";
  useEffect(() => {
    let active = true;
    if ("serviceWorker" in navigator && "PushManager" in window) {
      navigator.serviceWorker
        .getRegistration()
        .then(async (reg) => {
          const sub = await reg?.pushManager.getSubscription();
          if (!sub) return;
          const state = await preference(sub, topic);
          if (active) setEnabled(state.enabled);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [topic]);

  async function toggle() {
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      toast.info(
        "Use an HTTPS browser with push support. On iPhone, open the store from your Home Screen.",
      );
      return;
    }
    setBusy(true);
    try {
      if (!enabled && (await Notification.requestPermission()) !== "granted") {
        toast.info("Allow notifications in your browser’s site settings to receive alerts.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const { pushManager } = await navigator.serviceWorker.ready;
      let sub = await pushManager.getSubscription();
      if (!sub && !enabled) {
        const response = await fetch("/api/push");
        if (!response.ok) throw new Error("Notifications are unavailable. Please retry.");
        const { publicKey } = await response.json();
        sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      }
      const next = sub ? (await preference(sub, topic, !enabled)).enabled : false;
      setEnabled(next);
      toast.success(`${label} ${next ? "enabled" : "disabled"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change alerts");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      title={label}
      aria-label={label}
      aria-pressed={enabled}
      disabled={busy}
      onClick={toggle}
      className="my-2 w-full shrink-0"
    >
      {enabled ? (
        <BellRing className="size-5 text-[var(--brand-orange)]" />
      ) : (
        <Bell className="size-5" />
      )}
      {enabled ? "Disable" : "Enable"} {label.toLowerCase()}
    </Button>
  );
}
