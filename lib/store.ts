// Persistence: one JSON document holds the whole tournament.
// Production → Vercel Blob (serverless, no database). Local dev → .data/state.json.
//
// The blob is written with cacheControlMaxAge: 0 and read with a cache-busting
// query param + no-store, so the public monitor sees fresh data on every poll.

import { put, list } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import type { TournamentState } from "./types";
import { initialState } from "./engine";

const STATE_PATH = "tournament/state.json";
const LOCAL_FILE = path.join(process.cwd(), ".data", "state.json");

const usingBlob = (): boolean => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

// Cache the resolved blob URL across warm invocations (Fluid Compute reuse).
let cachedBlobUrl: string | null = null;

async function readBlob(): Promise<TournamentState | null> {
  if (!cachedBlobUrl) {
    const { blobs } = await list({ prefix: STATE_PATH });
    cachedBlobUrl = blobs.find((b) => b.pathname === STATE_PATH)?.url ?? null;
  }
  if (!cachedBlobUrl) return null;
  const res = await fetch(`${cachedBlobUrl}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as TournamentState;
}

async function writeBlob(state: TournamentState): Promise<void> {
  const { url } = await put(STATE_PATH, JSON.stringify(state), {
    access: "public",
    contentType: "application/json",
    allowOverwrite: true,
    addRandomSuffix: false,
    cacheControlMaxAge: 0,
  });
  cachedBlobUrl = url;
}

async function readLocal(): Promise<TournamentState | null> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    return JSON.parse(raw) as TournamentState;
  } catch {
    return null;
  }
}

async function writeLocal(state: TournamentState): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(state, null, 2), "utf8");
}

/** Read the tournament, seeding an initial document the first time. */
export async function readState(): Promise<TournamentState> {
  const existing = usingBlob() ? await readBlob() : await readLocal();
  if (existing) return existing;
  const seeded = initialState();
  await writeState(seeded);
  return seeded;
}

export async function writeState(state: TournamentState): Promise<void> {
  if (usingBlob()) {
    await writeBlob(state);
  } else {
    await writeLocal(state);
  }
}

// Serialize read-modify-write within a single instance to avoid lost updates
// when an admin fires two mutations in quick succession.
let chain: Promise<unknown> = Promise.resolve();

export function mutate(
  fn: (state: TournamentState) => TournamentState,
): Promise<TournamentState> {
  const run = chain.then(async () => {
    const current = await readState();
    const next = fn(current);
    await writeState(next);
    return next;
  });
  // keep the chain alive even if this mutation rejects
  chain = run.catch(() => undefined);
  return run;
}

export const storageMode = (): "blob" | "local" => (usingBlob() ? "blob" : "local");
