import { describe, expect, it } from "vitest";
import { enforceRateLimit } from "./rate-limit";

describe("API rate limiting", () => {
  it("blocks requests after the configured limit", () => {
    const key = `test:${crypto.randomUUID()}`;

    expect(() =>
      enforceRateLimit(key, { limit: 2, windowMs: 60_000 }),
    ).not.toThrow();
    expect(() =>
      enforceRateLimit(key, { limit: 2, windowMs: 60_000 }),
    ).not.toThrow();
    expect(() =>
      enforceRateLimit(key, { limit: 2, windowMs: 60_000 }),
    ).toThrowError(
      expect.objectContaining({
        code: "RATE_LIMITED",
        status: 429,
      }),
    );
  });
});
