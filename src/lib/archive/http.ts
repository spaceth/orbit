import { NextResponse } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function jsonError(status: number, error: string, details?: string) {
  const headers = new Headers(corsHeaders());
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(
    { error, ...(details ? { details } : {}) },
    { status, headers },
  );
}

export function corsHeaders(): HeadersInit {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
    "Cache-Control": "public, max-age=60",
  };
}

export function jsonOk(data: unknown, init?: { etag?: string; cacheSeconds?: number }) {
  const headers = new Headers(corsHeaders());
  if (init?.etag) {
    headers.set("ETag", init.etag);
  }
  if (init?.cacheSeconds !== undefined) {
    headers.set("Cache-Control", `public, max-age=${init.cacheSeconds}`);
  }
  return NextResponse.json(data, { headers });
}

export function rateLimit(request: Request, limit = 60, windowMs = 60_000): boolean {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "local";
  const key = `${ip}:${limit}`;
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

export { parseUtcParam, MAX_HISTORY_LIMIT, MAX_RANGE_MS, utcRangeExceedsMax } from "./time";
