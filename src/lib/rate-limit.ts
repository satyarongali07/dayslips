interface Bucket {
  count: number;
  resetAt: number;
}

const g = globalThis as unknown as { __dayslipRateLimit?: Map<string, Bucket> };

function getStore(): Map<string, Bucket> {
  if (!g.__dayslipRateLimit) {
    g.__dayslipRateLimit = new Map();
  }
  return g.__dayslipRateLimit;
}

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const store = getStore();
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now >= existing.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  getStore().clear();
}
