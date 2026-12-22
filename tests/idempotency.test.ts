import { describe, expect, it } from "vitest";
import {
  claimResult,
  IdempotencyStore,
  isValidIdempotencyKey,
  normalizeIdempotencyKey,
  notificationIdempotencyKey,
} from "../lib/domain/idempotency";
import { overdueReminderIdempotencyKey } from "../lib/domain/borrowValidation";

describe("idempotency key logic", () => {
  it("normalizes and validates keys", () => {
    expect(normalizeIdempotencyKey("  abcdefgh  ")).toBe("abcdefgh");
    expect(isValidIdempotencyKey("short")).toBe(false);
    expect(isValidIdempotencyKey("long-enough-key")).toBe(true);
    expect(isValidIdempotencyKey("x".repeat(257))).toBe(false);
  });

  it("builds stable notification and reminder keys", () => {
    expect(notificationIdempotencyKey("loan1", "pending", "dispatch")).toBe(
      "notification:loan1:pending:dispatch",
    );
    expect(overdueReminderIdempotencyKey("loan1", "2026-05-01")).toBe(
      "overdue-reminder:loan1:2026-05-01",
    );
  });

  it("claims only once for duplicate retries", () => {
    const first = claimResult(null);
    expect(first).toEqual({ claimed: true });

    const second = claimResult({ id: "evt_1" });
    expect(second).toEqual({ claimed: false, existing: { id: "evt_1" } });
  });

  it("stores webhook write-backs idempotently under retry storms", () => {
    const store = new IdempotencyStore<{ n: number }>();
    let creations = 0;
    for (let i = 0; i < 10; i++) {
      store.claim("overdue-reminder:loan9:2026-05-01", () => {
        creations += 1;
        return { n: creations };
      });
    }
    expect(creations).toBe(1);
    expect(store.size()).toBe(1);
    expect(store.get("overdue-reminder:loan9:2026-05-01")).toEqual({ n: 1 });
  });

  it("rejects invalid keys before writing", () => {
    const store = new IdempotencyStore<string>();
    expect(() => store.claim("short", () => "x")).toThrow(/Invalid idempotency key/);
  });
});
