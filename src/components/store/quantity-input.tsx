"use client";

import { useState } from "react";

type Props = {
  name: string;
  min: number;
  max: number;
  value: number;
  onChange: (quantity: number) => void;
};

export function QuantityInput({ name, min, max, value, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label={`Quantity for ${name}`}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={10}
      className="h-8 w-12 rounded bg-transparent text-center text-sm font-semibold focus:ring-2 focus:ring-primary"
      value={draft ?? String(value)}
      disabled={max < min}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const text = event.target.value;
        if (!/^\d*$/.test(text)) return;
        setDraft(text);
        if (text !== "") onChange(Math.min(max, Math.max(min, Number(text))));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}
