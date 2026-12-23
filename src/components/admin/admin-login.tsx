"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AdminLogin() {
  const [temporary, setTemporary] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const setAdmin = useStore((s) => s.setAdmin);
  function restart() {
    setTemporary("");
    setVisible(false);
    setError("");
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password"));
    if (temporary && password !== data.get("confirm")) {
      setError("Passwords don’t match. Please enter them again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.login(
        temporary || password,
        temporary ? password : undefined,
      );
      if ("token" in result) {
        setAdmin(result.token);
      } else {
        form.reset();
        restart();
        setChanged("changed" in result);
        if ("mustChange" in result) setTemporary(password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-dvh bg-[#101d36] px-5 py-10 place-items-center">
      <div className="w-full max-w-md">
        <div className="mb-7 flex items-center justify-center gap-3 text-lg font-semibold text-white">
          <span className="grid size-11 place-items-center rounded-xl bg-orange-500 font-black tracking-tight">
            A3
          </span>{" "}
          A3 Prime Store
        </div>
        <section className="rounded-3xl bg-card p-6 shadow-2xl sm:p-9">
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
            <ShieldCheck className="size-4" />
            Store management
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            {temporary ? "Choose a new password" : "Admin sign in"}
          </h1>
          <p className="mt-2 mb-6 text-sm text-muted-foreground">
            {temporary
              ? "Replace your temporary password to unlock the dashboard. Use 12–128 characters."
              : "Manage products, inventory and customer orders."}
          </p>
          {changed && (
            <p
              role="status"
              className="mb-4 rounded-xl bg-emerald-100 p-3 text-sm text-emerald-900"
            >
              Password saved. Sign in with your new password.
            </p>
          )}
          <form
            key={temporary ? "change" : "login"}
            onSubmit={submit}
            className="space-y-4"
          >
            <div>
              <label className="text-sm font-medium" htmlFor="admin-password">
                {temporary ? "New password" : "Admin password"}
              </label>
              <div className="relative mt-2">
                <LockKeyhole className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
                <Input
                  required
                  name="password"
                  id="admin-password"
                  autoComplete={temporary ? "new-password" : "current-password"}
                  minLength={temporary ? 12 : 1}
                  maxLength={128}
                  type={visible ? "text" : "password"}
                  className="h-11 px-10"
                />
                <button
                  type="button"
                  className="absolute top-0 right-0 grid size-11 place-items-center"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {temporary && (
              <div>
                <label className="text-sm font-medium" htmlFor="admin-confirm">
                  Confirm password
                </label>
                <Input
                  className="mt-2 h-11"
                  id="admin-confirm"
                  name="confirm"
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </div>
            )}
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button
              className="h-11 w-full bg-blue-700 text-white hover:bg-blue-800"
              type="submit"
              disabled={busy}
            >
              {busy
                ? "Please wait…"
                : temporary
                  ? "Save new password"
                  : "Sign in"}
              <ArrowRight />
            </Button>
            {temporary && (
              <button
                type="button"
                className="w-full text-sm underline"
                disabled={busy}
                onClick={restart}
              >
                Back to sign in
              </button>
            )}
          </form>
        </section>
        <a
          href="/"
          className="mx-auto mt-7 flex w-fit items-center gap-2 text-sm text-slate-200 hover:underline"
        >
          <ArrowLeft size={16} />
          Back to store
        </a>
      </div>
    </main>
  );
}
