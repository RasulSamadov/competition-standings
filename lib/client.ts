"use client";

import { useCallback, useEffect, useState } from "react";
import type { TournamentState } from "./types";
import type { Action } from "./engine";

export type StateWithMeta = TournamentState & { _storage?: "blob" | "local" };

/** Poll /api/state on an interval and whenever the tab regains focus. */
export function useTournament(pollMs = 4000) {
  const [state, setState] = useState<StateWithMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const data = (await res.json()) as StateWithMeta;
      setState(data);
      setError(null);
    } catch {
      setError("Serverlə bağlantı kəsildi. Yenidən cəhd edilir…");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch + interval polling. This is the canonical data-fetch effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const id = setInterval(refresh, pollMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, pollMs]);

  return { state, setState, error, loading, refresh };
}

export async function postAction(action: Action): Promise<StateWithMeta> {
  const res = await fetch("/api/admin/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || "Əməliyyat alınmadı.");
  return data as StateWithMeta;
}

export async function registerRobot(input: {
  categoryId: string;
  name: string;
  team: string;
}): Promise<{ code: string | null; robotId: string | null }> {
  const res = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || "Qeydiyyat alınmadı.");
  return data;
}

export async function loginAdmin(user: string, pass: string): Promise<void> {
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user, pass }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || "Giriş alınmadı.");
}

export async function logoutAdmin(): Promise<void> {
  await fetch("/api/admin/logout", { method: "POST" });
}
