import { NextResponse } from "next/server";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded binary limit
// Base64 expands data by ~4/3 plus data URI header overhead
const MAX_DATA_URL_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 128;

export interface ValidatedImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64Data: string;
  byteLength: number;
}

/**
 * Validates that a data URL is strictly JPEG, PNG, or WebP, within the size limit,
 * and matches the actual file magic bytes.
 */
export function validateBase64Image(
  input: unknown
): { ok: true; value: ValidatedImage } | { ok: false; error: string; status: number } {
  if (typeof input !== "string" || input.length === 0) {
    return { ok: false, error: "Gambar tidak ditemukan atau format tidak valid.", status: 400 };
  }

  if (input.length > MAX_DATA_URL_LENGTH) {
    return {
      ok: false,
      error: "Ukuran gambar terlalu besar. Maksimal 4 MB.",
      status: 413,
    };
  }

  const commaIndex = input.indexOf(",");
  if (commaIndex === -1 || commaIndex > 64) {
    return {
      ok: false,
      error: "Format data gambar tidak valid.",
      status: 400,
    };
  }

  const header = input.slice(0, commaIndex).toLowerCase();
  const base64Part = input.slice(commaIndex + 1).trim();

  const headerMatch = /^data:(image\/(?:jpeg|png|webp));base64$/.exec(header);
  if (!headerMatch) {
    return {
      ok: false,
      error: "Tipe file tidak didukung. Gunakan gambar JPEG, PNG, atau WebP.",
      status: 400,
    };
  }

  const mimeType = headerMatch[1] as ValidatedImage["mimeType"];
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: "Tipe file tidak didukung. Gunakan gambar JPEG, PNG, atau WebP.",
      status: 400,
    };
  }

  if (base64Part.length === 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Part)) {
    return {
      ok: false,
      error: "Data gambar base64 tidak valid.",
      status: 400,
    };
  }

  const buffer = Buffer.from(base64Part, "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: "Ukuran gambar melebihi batas maksimal 4 MB.",
      status: 413,
    };
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    return {
      ok: false,
      error: "Isi file tidak sesuai dengan format gambar yang diizinkan.",
      status: 400,
    };
  }

  return {
    ok: true,
    value: {
      mimeType,
      base64Data: base64Part,
      byteLength: buffer.byteLength,
    },
  };
}

function matchesMagicBytes(
  buf: Buffer,
  mimeType: "image/jpeg" | "image/png" | "image/webp"
): boolean {
  if (buf.byteLength < 12) return false;

  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }

  if (mimeType === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }

  if (mimeType === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  return false;
}

/**
 * Extracts client IP safely, preferring platform-trusted headers on Vercel.
 */
export function getClientIp(req: Request): string {
  const vercelForwarded = req.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

/**
 * Verifies same-origin / allowed-origin for browser POST requests to mitigate CSRF & cross-site proxy abuse.
 */
export function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) {
    // Non-browser or same-origin requests without Origin header are allowed only in non-production
    // or when Sec-Fetch-Site is same-origin / none.
    const fetchSite = req.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return false;
    }
    return true;
  }

  const host = req.headers.get("host");
  const allowedEnv = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return true;
    }
    if (allowedEnv.includes(origin)) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

interface RateLimitEntry {
  timestamps: number[];
}

const RATE_LIMIT_MAX_KEYS = 2000;
const rateLimitStore = new Map<string, RateLimitEntry>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtSeconds: number;
}

/**
 * Sliding-window per-IP rate limiter.
 * Uses Upstash Redis REST API automatically when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are configured; otherwise falls back to bounded in-memory limiting.
 */
export async function checkRateLimit(
  key: string,
  limit = 10,
  windowMs = 60_000
): Promise<RateLimitResult> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const windowSec = Math.ceil(windowMs / 1000);
      const bucket = Math.floor(Date.now() / windowMs);
      const redisKey = `rl:${key}:${bucket}`;

      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["EXPIRE", redisKey, windowSec],
        ]),
        cache: "no-store",
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        const resetAtSeconds = Math.ceil(((bucket + 1) * windowMs) / 1000);
        return {
          allowed: count <= limit,
          limit,
          remaining: Math.max(0, limit - count),
          resetAtSeconds,
        };
      }
    } catch {
      // Fall through to in-memory limiter if Upstash is temporarily unreachable
    }
  }

  const now = Date.now();
  const windowStart = now - windowMs;

  // Evict oldest keys if store grows too large
  if (rateLimitStore.size >= RATE_LIMIT_MAX_KEYS && !rateLimitStore.has(key)) {
    const firstKey = rateLimitStore.keys().next().value;
    if (firstKey) rateLimitStore.delete(firstKey);
  }

  const entry = rateLimitStore.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const resetAtSeconds = Math.ceil((oldest + windowMs) / 1000);
    rateLimitStore.set(key, entry);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtSeconds,
    };
  }

  entry.timestamps.push(now);
  rateLimitStore.set(key, entry);

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - entry.timestamps.length),
    resetAtSeconds: Math.ceil((now + windowMs) / 1000),
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const retryAfter = Math.max(1, result.resetAtSeconds - Math.floor(Date.now() / 1000));
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAtSeconds),
    ...(result.allowed ? {} : { "Retry-After": String(retryAfter) }),
  };
}

/**
 * Optional Cloudflare Turnstile verification.
 * Automatically enforced when TURNSTILE_SECRET_KEY is configured in environment variables.
 */
export async function verifyTurnstileIfEnabled(
  token: unknown,
  remoteIp: string
): Promise<{ ok: true } | { ok: false; response: NextResponse }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    return { ok: true };
  }

  if (typeof token !== "string" || token.trim().length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Verifikasi keamanan diperlukan. Muat ulang halaman dan coba lagi." },
        { status: 403 }
      ),
    };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: token.trim(),
      ...(remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        cache: "no-store",
      }
    );

    const data = (await verifyRes.json()) as { success?: boolean };
    if (!data.success) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Verifikasi keamanan gagal. Silakan coba lagi." },
          { status: 403 }
        ),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Gagal memverifikasi permintaan. Silakan coba lagi." },
        { status: 503 }
      ),
    };
  }
}
