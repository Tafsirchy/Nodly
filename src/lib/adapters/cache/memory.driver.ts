import type { CacheAdapter, RateLimitResult } from "./interface";

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __nodlyMemoryCache?: Map<string, CacheEntry>;
  __nodlyRateLimits?: Map<string, number[]>;
};

const store = (globalCache.__nodlyMemoryCache ??= new Map());
const rateStore = (globalCache.__nodlyRateLimits ??= new Map());

export class MemoryCacheDriver implements CacheAdapter {
  async get<T>(key: string): Promise<T | null> {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<void> {
    store.delete(key);
  }

  async checkRateLimit(
    identifier: string,
    limit: number,
    windowSec: number
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - windowSec * 1000;
    const timestamps = (rateStore.get(identifier) ?? []).filter((ts: number) => ts > windowStart);

    if (timestamps.length >= limit) {
      rateStore.set(identifier, timestamps);
      return { allowed: false, remaining: 0 };
    }

    timestamps.push(now);
    rateStore.set(identifier, timestamps);
    return { allowed: true, remaining: Math.max(0, limit - timestamps.length) };
  }
}
