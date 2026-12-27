import { getEnv } from "@/lib/env";
import type { CacheAdapter } from "./interface";
import { MemoryCacheDriver } from "./memory.driver";
import { RedisCacheDriver } from "./redis.driver";

let instance: CacheAdapter | null = null;

export function getCacheAdapter(): CacheAdapter {
  if (instance) return instance;
  const driver = getEnv().CACHE_DRIVER;
  instance = driver === "redis" ? new RedisCacheDriver() : new MemoryCacheDriver();
  return instance;
}

export type { CacheAdapter, RateLimitResult } from "./interface";
