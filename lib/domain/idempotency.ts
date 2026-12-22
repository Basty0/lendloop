/**
 * Idempotency key helpers for automation write-backs.
 * Duplicate webhook retries must never create duplicate automation records.
 */

export function normalizeIdempotencyKey(key: string): string {
  return key.trim();
}

export function isValidIdempotencyKey(key: string): boolean {
  const normalized = normalizeIdempotencyKey(key);
  return normalized.length >= 8 && normalized.length <= 256;
}

export function notificationIdempotencyKey(
  loanId: string,
  status: string,
  eventType: string,
): string {
  return `notification:${loanId}:${status}:${eventType}`;
}

/**
 * Simulate an in-memory idempotency store — used by unit/integration tests
 * to mirror Convex `idempotencyKeys` + `automationEvents` behavior.
 */
export class IdempotencyStore<T> {
  private readonly entries = new Map<string, T>();

  claim(key: string, create: () => T): { created: boolean; value: T } {
    const normalized = normalizeIdempotencyKey(key);
    if (!isValidIdempotencyKey(normalized)) {
      throw new Error("Invalid idempotency key.");
    }
    const existing = this.entries.get(normalized);
    if (existing !== undefined) {
      return { created: false, value: existing };
    }
    const value = create();
    this.entries.set(normalized, value);
    return { created: true, value };
  }

  get(key: string): T | undefined {
    return this.entries.get(normalizeIdempotencyKey(key));
  }

  size(): number {
    return this.entries.size;
  }
}

export function claimResult<T>(
  existing: T | null | undefined,
): { claimed: false; existing: T } | { claimed: true } {
  if (existing) {
    return { claimed: false, existing };
  }
  return { claimed: true };
}
