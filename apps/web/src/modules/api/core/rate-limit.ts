import { ApiError } from "./errors";

interface RateLimitBucket {
  count: number;
  resetsAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export function enforceRateLimit(
  key: string,
  options: { limit: number; windowMs: number },
): void {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetsAt <= now) {
    buckets.set(key, {
      count: 1,
      resetsAt: now + options.windowMs,
    });
    return;
  }

  if (existing.count >= options.limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetsAt - now) / 1000),
    );
    throw new ApiError({
      code: "RATE_LIMITED",
      message: "Too many requests. Please try again shortly.",
      status: 429,
      details: { retryAfterSeconds },
    });
  }

  existing.count += 1;

  if (buckets.size > 10_000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetsAt <= now) {
        buckets.delete(bucketKey);
      }
    }
  }
}
