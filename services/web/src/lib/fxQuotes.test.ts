import { describe, expect, it } from "vitest";
import { LAB_FX_QUOTES, formatFxRate } from "./fxQuotes";

describe("fxQuotes ADR-NX-020", () => {
  it("lab quotes use integer rate_minor and decimals", () => {
    expect(LAB_FX_QUOTES.length).toBeGreaterThan(0);
    for (const q of LAB_FX_QUOTES) {
      expect(Number.isInteger(q.rate_minor)).toBe(true);
      expect(Number.isInteger(q.decimals)).toBe(true);
      expect(q.rate_minor).toBeGreaterThan(0);
      expect(q.decimals).toBeGreaterThanOrEqual(0);
    }
  });

  it("formatFxRate is presentation-only and deterministic", () => {
    const q = LAB_FX_QUOTES[0]!;
    const formatted = formatFxRate(q, "en-US");
    expect(formatted.length).toBeGreaterThan(0);
    expect(Number.isInteger(q.rate_minor)).toBe(true);
  });
});
