import { NextResponse } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function jsonError(status: number, error: string, details?: string) {
  return NextResponse.json(
    { error, ...(details ? { details } : {}) },
    { status, headers: corsHeaders() },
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
  const now = Date.now();
  const current = buckets.get(ip);
  if (!current || current.resetAt < now) {
    buckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

export function parseUtcParam(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Date.parse(value.endsWith("Z") || value.includes("+") ? value : `${value}Z`);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid UTC timestamp: ${value}`);
  }
  return parsed * 1000;
}

export const MAX_HISTORY_LIMIT = 500;
export const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;
