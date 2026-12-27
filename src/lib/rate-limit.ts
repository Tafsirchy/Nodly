import { NextRequest, NextResponse } from "next/server";
import { getCacheAdapter } from "@/lib/adapters/cache";

export interface RateLimitOptions {
  limit?: number;
  windowSec?: number;
  keyPrefix?: string;
}

export function getClientIp(req: NextRequest | Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  }
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

export async function enforceRateLimit(
  req: NextRequest | Request,
  options: RateLimitOptions = {}
): Promise<{
  allowed: boolean;
  remaining: number;
  headers: Record<string, string>;
  response?: NextResponse;
}> {
  const limit = options.limit ?? 60;
  const windowSec = options.windowSec ?? 60;
  const prefix = options.keyPrefix ?? "api";
  const ip = getClientIp(req);
  const identifier = `${prefix}:${ip}`;

  const cache = getCacheAdapter();
  const result = await cache.checkRateLimit(identifier, limit, windowSec);

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Window": String(windowSec),
  };

  if (!result.allowed) {
    return {
      allowed: false,
      remaining: 0,
      headers,
      response: NextResponse.json(
        {
          error: "Too many requests. Please slow down and try again shortly.",
          code: "RATE_LIMITED",
        },
        { status: 429, headers }
      ),
    };
  }

  return { allowed: true, remaining: result.remaining, headers };
}
