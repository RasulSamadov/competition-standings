// Robot code + id generation. Codes are 3-digit numbers, easy to read and
// announce on a big screen.

function randomInt(maxExclusive: number): number {
  const r = new Uint32Array(1);
  globalThis.crypto.getRandomValues(r);
  return r[0] % maxExclusive;
}

/** Stable unique id with a short prefix, e.g. "rbt_9f3k2a1b". */
export function newId(prefix: string): string {
  return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

/**
 * Generate a unique 3-digit numeric robot code (100–999) within the given
 * set of existing codes. Throws once all 900 codes are taken.
 */
export function generateNumericCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const code = String(100 + randomInt(900));
    if (!existing.has(code)) return code;
  }
  // Dense set: scan for the first free code instead of retrying forever.
  for (let n = 100; n < 1000; n++) {
    const code = String(n);
    if (!existing.has(code)) return code;
  }
  throw new Error("Bütün 3 rəqəmli kodlar istifadə olunub (maksimum 900 robot).");
}
