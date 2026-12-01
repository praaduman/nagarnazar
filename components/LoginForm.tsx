
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";
import Link from "next/link";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        throw error;
      }

      await refresh();

      const next = params.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : null;

      router.push(safeNext ?? "/report");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not log in."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-grid">
      <form className="form-card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">College Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="pw">Password</label>
          <input
            id="pw"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Logging in..." : "Log in"}
        </button>
          <p className="muted">
              Don't have an account? <Link href="/signup">Create an account</Link>
          </p>
      </form>
    </div>
  );
}
