import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "../src/lib/constants";

describe("formatRelativeTime", () => {
  const now = Date.parse("2026-04-10T12:00:00.000Z");

  it("formats recent and older timestamps", () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe("just now");
    expect(formatRelativeTime(now - 120_000, now)).toBe("2 minutes ago");
    expect(formatRelativeTime(now - 3_600_000, now)).toBe("1 hour ago");
    expect(formatRelativeTime(now - 2 * 3_600_000, now)).toBe("2 hours ago");
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe("2 days ago");
  });
});
