export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(key: string, maxAttempts: number, windowMs: number, nowMs?: number): RateLimitResult;
}

export function createMemoryRateLimiter(): RateLimiter {
  const buckets = new Map<string, number[]>();

  return {
    consume(key, maxAttempts, windowMs, nowMs = Date.now()) {
      const cutoff = nowMs - windowMs;
      const existing = buckets.get(key) ?? [];
      const active = existing.filter((timestamp) => timestamp > cutoff);

      if (active.length >= maxAttempts) {
        const oldest = active[0] ?? nowMs;
        const retryAfterMs = Math.max(1000, oldest + windowMs - nowMs);
        buckets.set(key, active);
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        };
      }

      active.push(nowMs);
      buckets.set(key, active);
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

export const defaultRateLimiter: RateLimiter = createMemoryRateLimiter();
