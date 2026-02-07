"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json().catch(() => null)) as
        | { user?: unknown; error?: string }
        | null;

      if (!res.ok) {
        setError(data?.error ?? "Could not sign in.");
        return;
      }

      router.push("/app");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="space-y-2">
        <label className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
          EMAIL
        </label>
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          autoComplete="email"
          placeholder="you@studio.dev"
          required
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
          PASSWORD
        </label>
        <Input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />
      </div>

      {error ? (
        <div className="rounded-2xl border border-[color:rgba(226,76,47,0.25)] bg-[color:rgba(226,76,47,0.08)] px-4 py-3 text-sm text-[color:rgba(116,34,18,0.95)]">
          {error}
        </div>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      <p className="pt-1 text-center text-sm text-[color:rgba(21,19,15,0.64)]">
        Need an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-[var(--ink)] underline decoration-[color:rgba(0,183,168,0.6)]"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}

