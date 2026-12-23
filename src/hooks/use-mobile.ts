import { useSyncExternalStore } from "react";
const media = () => window.matchMedia("(max-width: 767px)");
function subscribe(update: () => void) {
  const query = media();
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
export function useIsMobile() {
  return useSyncExternalStore(
    subscribe,
    () => media().matches,
    () => false,
  );
}
