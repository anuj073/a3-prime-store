"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useRoute } from "@/lib/navigation";
import { api } from "@/lib/api";
import StoreFront from "@/components/store/store-front";
import AdminPanel from "@/components/admin/admin-panel";
import Loading from "./loading";

export default function Home() {
  const { parts } = useRoute();
  const [ready, setReady] = useState(false);
  const setAdmin = useStore((state) => state.setAdmin);
  useEffect(() => {
    let active = true;
    const expire = () => setAdmin(false);
    window.addEventListener("a3-expired", expire);
    api
      .session()
      .then(({ authenticated }) => {
        if (active) setAdmin(authenticated);
      })
      .catch(expire)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      window.removeEventListener("a3-expired", expire);
    };
  }, [setAdmin]);

  if (!ready) return <Loading />;
  return parts[0] === "admin" ? <AdminPanel /> : <StoreFront />;
}
