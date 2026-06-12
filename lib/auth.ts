// Stateless admin auth — no database. Credentials live in env vars; sessions
// are HMAC-signed cookies verified with Web Crypto (works in Node + middleware).
//
//   ADMIN_CREDENTIALS = "admin:sumo123,judge:bal456"   (user:pass, comma-separated)
//   AUTH_SECRET       = "<long random string>"

export const SESSION_COOKIE = "cs_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface Credential {
  user: string;
  pass: string;
}

function credentials(): Credential[] {
  const raw = process.env.ADMIN_CREDENTIALS;
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_CREDENTIALS təyin edilməlidir (production).");
    }
    return [{ user: "admin", pass: "sumo123" }]; // dev convenience only
  }
  return raw
    .split(",")
    .map((entry) => {
      const idx = entry.indexOf(":");
      if (idx === -1) return null;
      const user = entry.slice(0, idx).trim();
      const pass = entry.slice(idx + 1).trim();
      return user && pass ? { user, pass } : null;
    })
    .filter((c): c is Credential => c !== null);
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET (ən azı 32 simvol) təyin edilməlidir (production).");
    }
    return s || "dev-insecure-secret-change-me-please-0123456789"; // dev only
  }
  return s;
}

function b64urlEncode(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlEncodeStr(s: string): string {
  return b64urlEncode(new TextEncoder().encode(s));
}

function b64urlDecodeStr(s: string): string {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function sign(payload: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return b64urlEncode(sig);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface Session {
  user: string;
}

/** Validate a username/password against the configured credentials. */
export function checkCredentials(user: string, pass: string): boolean {
  return credentials().some((c) => c.user === user && c.pass === pass);
}

/** Issue a signed session token for a user. */
export async function createSessionToken(user: string): Promise<string> {
  const payload = b64urlEncodeStr(JSON.stringify({ u: user, exp: Date.now() + SESSION_TTL_MS }));
  const sig = await sign(payload);
  return `${payload}.${sig}`;
}

/** Verify a session token; returns the session or null. */
export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = await sign(payload);
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(b64urlDecodeStr(payload)) as { u: string; exp: number };
    if (!data.exp || data.exp < Date.now()) return null;
    return { user: data.u };
  } catch {
    return null;
  }
}

export const SESSION_MAX_AGE_S = SESSION_TTL_MS / 1000;
