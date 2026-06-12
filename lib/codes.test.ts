import { describe, it, expect } from "vitest";
import { generateNumericCode } from "./codes";

describe("generateNumericCode", () => {
  it("mints unique 3-digit numeric codes (100–999)", () => {
    const existing = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const code = generateNumericCode(existing);
      expect(code).toMatch(/^\d{3}$/);
      expect(Number(code)).toBeGreaterThanOrEqual(100);
      expect(Number(code)).toBeLessThanOrEqual(999);
      expect(existing.has(code)).toBe(false);
      existing.add(code);
    }
    expect(existing.size).toBe(50);
  });

  it("still finds the last free code in a dense set", () => {
    const existing = new Set<string>();
    for (let n = 100; n < 1000; n++) existing.add(String(n));
    existing.delete("537");
    expect(generateNumericCode(existing)).toBe("537");
  });

  it("throws once all 900 codes are taken", () => {
    const existing = new Set<string>();
    for (let n = 100; n < 1000; n++) existing.add(String(n));
    expect(() => generateNumericCode(existing)).toThrow();
  });
});
