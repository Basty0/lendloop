/**
 * Idempotency helpers — duplicate webhook retries must not create duplicate records.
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

export function claimResult<T>(
  existing: T | null | undefined,
): { claimed: false; existing: T } | { claimed: true } {
  if (existing) {
    return { claimed: false, existing };
  }
  return { claimed: true };
}
