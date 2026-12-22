/**
 * Shared HMAC-SHA256 helpers for LendLoop ↔ n8n request signing.
 *
 * Security invariants:
 * - Sign `${timestamp}.${rawBody}` for body requests, or
 *   `${timestamp}.${METHOD}.${path}` for GET (no body).
 * - Reject missing headers, non-numeric timestamps, and clocks skewed
 *   beyond {@link REPLAY_WINDOW_MS} (replay protection).
 * - Compare digests with {@link timingSafeEqual} (constant-time).
 *
 * Mirrored in `convex/lib/hmac.ts` for the Convex isolate bundler.
 */

export const SIGNATURE_HEADER = "X-LendLoop-Signature";
export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const REPLAY_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export type HmacVerifyResult =
  | { ok: true; timestamp: number }
  | { ok: false; reason: "missing_headers" | "invalid_timestamp" | "expired" | "invalid_signature" };

/** Constant-time string comparison to avoid timing attacks. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export function buildBodyPayload(timestamp: string | number, rawBody: string): string {
  return `${timestamp}.${rawBody}`;
}

export function buildGetPayload(
  timestamp: string | number,
  method: string,
  path: string,
): string {
  return `${timestamp}.${method.toUpperCase()}.${path}`;
}

export function isTimestampFresh(
  timestampMs: number,
  nowMs: number = Date.now(),
  windowMs: number = REPLAY_WINDOW_MS,
): boolean {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) {
    return false;
  }
  return Math.abs(nowMs - timestampMs) <= windowMs;
}

export async function signHmacSha256(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return bufferToHex(signature);
}

export async function verifyHmacSha256(
  secret: string,
  payload: string,
  providedSignature: string,
): Promise<boolean> {
  const expected = await signHmacSha256(secret, payload);
  return timingSafeEqual(expected.toLowerCase(), providedSignature.toLowerCase());
}

export async function verifySignedRequest(options: {
  secret: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  payload: string;
  nowMs?: number;
  windowMs?: number;
}): Promise<HmacVerifyResult> {
  const {
    secret,
    timestampHeader,
    signatureHeader,
    payload,
    nowMs = Date.now(),
    windowMs = REPLAY_WINDOW_MS,
  } = options;

  if (!timestampHeader || !signatureHeader) {
    return { ok: false, reason: "missing_headers" };
  }

  const timestampMs = Number(timestampHeader);
  if (!Number.isFinite(timestampMs)) {
    return { ok: false, reason: "invalid_timestamp" };
  }

  if (!isTimestampFresh(timestampMs, nowMs, windowMs)) {
    return { ok: false, reason: "expired" };
  }

  const valid = await verifyHmacSha256(secret, payload, signatureHeader);
  if (!valid) {
    return { ok: false, reason: "invalid_signature" };
  }

  return { ok: true, timestamp: timestampMs };
}

function bufferToHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
