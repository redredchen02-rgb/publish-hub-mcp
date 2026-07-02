// ============================================================
// API Client Tests
// ============================================================

import { describe, it, expect } from "vitest";
import { pickBaseUrl } from "../api.js";

describe("API Client", () => {
  it("pickBaseUrl should return a valid URL", () => {
    const url = pickBaseUrl();
    expect(url).toMatch(/^https:\/\/[a-z0-9.]+/);
  });

  it("pickBaseUrl should return one of the known base URLs", () => {
    const known = [
      "https://bpimts2.adsbts.top",
      "https://bpimts2.bdaovpn.top",
      "https://bpi1.adtluxwk.com",
      "https://bpi1.xljtgx.top",
    ];
    const url = pickBaseUrl();
    expect(known).toContain(url);
  });

  it("pickBaseUrl should eventually return different URLs (random)", () => {
    // Run many times to verify randomness
    const results = new Set(Array.from({ length: 100 }, () => pickBaseUrl()));
    // Should have at least 2 different URLs
    expect(results.size).toBeGreaterThan(1);
  });
});
