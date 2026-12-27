import { Redis } from "@upstash/redis";
import { getEnv } from "@/lib/env";
import type { CacheAdapter, RateLimitResult } from "./interface";

export class RedisCacheDriver implements CacheAdapter {
  private redis: Redis;

  constructor() {
    const env = getEnv();
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      throw new Error(
        "CACHE_DRIVER=redis requires UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN"
      );
    }
    this.redis = new Redis({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
    });
  }

  async get<T>(key: string): Promise<T | null> {
    const val = await this.redis.get<T>(key);
    return val ?? null;
  }

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    await this.redis.set(key, value, { ex: ttlSeconds });
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async checkRateLimit(
    identifier: string,
    limit: number,
    windowSec: number
  ): Promise<RateLimitResult> {
    const key = `ratelimit:${identifier}`;
    const now = Date.now();
    const windowStart = now - windowSec * 1000;
    const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;

    const pipe = this.redis.pipeline();
    pipe.zremrangebyscore(key, 0, windowStart);
    pipe.zadd(key, { score: now, member });
    pipe.zcard(key);
    pipe.expire(key, windowSec + 5);

    const results = await pipe.exec();
    const count = Number(results[2] ?? 1);
    const allowed = count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - count),
    };
  }
}
