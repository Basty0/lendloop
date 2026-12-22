import { describe, expect, it } from "vitest";
import {
  buildBodyPayload,
  buildGetPayload,
  isTimestampFresh,
  REPLAY_WINDOW_MS,
  signHmacSha256,
  timingSafeEqual,
  verifyHmacSha256,
  verifySignedRequest,
} from "../lib/security/hmac";

const SECRET = "test-lendloop-hmac-secret";

describe("HMAC signing and verification", () => {
  it("signs and verifies a valid body payload", async () => {
    const timestamp = Date.now().toString();
    const rawBody = JSON.stringify({ loanId: "abc", status: "pending" });
    const payload = buildBodyPayload(timestamp, rawBody);
    const signature = await signHmacSha256(SECRET, payload);

    await expect(verifyHmacSha256(SECRET, payload, signature)).resolves.toBe(true);

    const result = await verifySignedRequest({
      secret: SECRET,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects a tampered payload", async () => {
    const timestamp = Date.now().toString();
    const rawBody = JSON.stringify({ loanId: "abc" });
    const signature = await signHmacSha256(
      SECRET,
      buildBodyPayload(timestamp, rawBody),
    );

    const tampered = buildBodyPayload(timestamp, JSON.stringify({ loanId: "xyz" }));
    await expect(verifyHmacSha256(SECRET, tampered, signature)).resolves.toBe(false);

    const result = await verifySignedRequest({
      secret: SECRET,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload: tampered,
    });
    expect(result).toEqual({ ok: false, reason: "invalid_signature" });
  });

  it("rejects an expired timestamp", async () => {
    const now = Date.now();
    const expired = (now - REPLAY_WINDOW_MS - 1).toString();
    const payload = buildBodyPayload(expired, "{}");
    const signature = await signHmacSha256(SECRET, payload);

    const result = await verifySignedRequest({
      secret: SECRET,
      timestampHeader: expired,
      signatureHeader: signature,
      payload,
      nowMs: now,
    });
    expect(result).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects an invalid signature", async () => {
    const timestamp = Date.now().toString();
    const payload = buildGetPayload(timestamp, "GET", "/api/automation/overdue-loans");

    const result = await verifySignedRequest({
      secret: SECRET,
      timestampHeader: timestamp,
      signatureHeader: "deadbeef",
      payload,
    });
    expect(result).toEqual({ ok: false, reason: "invalid_signature" });
  });

  it("rejects missing headers", async () => {
    const result = await verifySignedRequest({
      secret: SECRET,
      timestampHeader: null,
      signatureHeader: null,
      payload: "x",
    });
    expect(result).toEqual({ ok: false, reason: "missing_headers" });
  });

  it("builds GET payloads consistently", () => {
    expect(buildGetPayload(100, "get", "/api/automation/overdue-loans")).toBe(
      "100.GET./api/automation/overdue-loans",
    );
  });

  it("uses constant-time equality semantics", () => {
    expect(timingSafeEqual("abcd", "abcd")).toBe(true);
    expect(timingSafeEqual("abcd", "abce")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });

  it("checks timestamp freshness within the replay window", () => {
    const now = 1_700_000_000_000;
    expect(isTimestampFresh(now, now)).toBe(true);
    expect(isTimestampFresh(now - REPLAY_WINDOW_MS, now)).toBe(true);
    expect(isTimestampFresh(now - REPLAY_WINDOW_MS - 1, now)).toBe(false);
  });
});
