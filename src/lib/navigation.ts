"use client";

import { useSyncExternalStore } from "react";

function subscribe(refresh: () => void) {
  const events = ["popstate", "hashchange", "a3-route"];
  events.forEach((event) => window.addEventListener(event, refresh));
  return () => events.forEach((event) => window.removeEventListener(event, refresh));
}

export function useRoute() {
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => "",
  );
  const [path, query] = hash.split("?");
  return { path, parts: path.split("/"), filters: new URLSearchParams(query) };
}

export function navigate(path: string, replace = false, filters?: URLSearchParams) {
  const query = filters?.toString();
  const hash = path + (query ? "?" + query : "");
  if (hash === location.hash.slice(1)) return;
  const url = location.pathname + location.search + (hash ? "#" + hash : "");
  if (replace) history.replaceState({ a3: history.state?.a3 }, "", url);
  else history.pushState({ a3: true }, "", url);
  window.dispatchEvent(new Event("a3-route"));
}

export function back(fallback = "") {
  if (history.state?.a3) history.back();
  else navigate(fallback, true);
}

export function useAdminDialog(name: string) {
  const { parts, filters } = useRoute();
  const base = "admin/" + (parts[1] || "dashboard");
  const value = parts[2] === name ? parts[3] || "open" : null;
  function change(id: string | boolean | null) {
    if (id) navigate(base + "/" + name + (typeof id === "string" ? "/" + id : ""), false, filters);
    else if (value && location.hash.startsWith("#" + base + "/" + name)) back(base);
  }
  return [value, change] as const;
}
