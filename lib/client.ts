"use client";

import { useCallback, useEffect, useState } from "react";
import type { DatabaseReport } from "@/lib/types/report";

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error ?? "Request failed"
    );
  }

  return data as T;
}

export function useReports(pollMs = 20000) {
  const [reports, setReports] = useState<DatabaseReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await api<{ reports: DatabaseReport[] }>("/api/reports");

      setReports(data.reports);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();

    const interval = setInterval(reload, pollMs);

    return () => clearInterval(interval);
  }, [reload, pollMs]);

  return { reports, loading, error, reload };
}