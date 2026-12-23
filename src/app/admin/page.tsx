"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";
import Home from "../page";

export default function AdminPage() {
  useEffect(() => {
    useStore.getState().setView("admin");
  }, []);

  return <Home />;
}
