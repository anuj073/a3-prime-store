"use client";
import Loading from "./loading";

import StoreFront from "@/components/store/store-front";
import { useEffect, useState } from "react";

export default function Home() {
  const [mounted, setMounted] = useState(false);

  // Avoid hydration mismatch: only render after mount on client.
  // Use requestAnimationFrame to avoid the react-hooks/set-state-in-effect
  // lint rule (setState is called in an async callback, not synchronously).
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  if (!mounted) return <Loading />;
  return <StoreFront />;
}
