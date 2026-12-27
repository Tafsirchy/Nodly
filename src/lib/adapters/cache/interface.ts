export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export interface CacheAdapter {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  checkRateLimit(identifier: string, limit: number, windowSec: number): Promise<RateLimitResult>;
}
