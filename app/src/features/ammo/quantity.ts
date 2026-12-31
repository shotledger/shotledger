import { REAL_MAX, REAL_MIN } from '@shotledger/shared';

/**
 * A lot's quantity as typed: whole digits, or null for blank or anything
 * else. The column is an integer, and the sync server refuses a fraction in
 * it (docs/specs/sync-payload-validation-spec.md), so `12.5` is not stored.
 */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  const quantity = Number(trimmed);
  return /^\d+$/.test(trimmed) && Number.isSafeInteger(quantity) ? quantity : null;
}

/**
 * Whether the Quantity field may be saved as typed: blank (no quantity) or a
 * whole number `parseQuantity` reads. Anything else (`-5.5abc`, `12.5`) is an
 * error the form shows, never a quantity silently dropped (#974).
 */
export function isQuantityText(text: string): boolean {
  return text.trim() === '' || parseQuantity(text) !== null;
}

/**
 * A measured value as typed (bullet weight, velocity, powder charge, COL,
 * crimp), or null for blank, unreadable, or outside what the sync server
 * accepts in a real column (`REAL_MIN`..`REAL_MAX`), so a typo like `1e15`
 * is not stored. A decimal comma reads as a point (Swedish number pads).
 */
export function parseMeasure(text: string): number | null {
  const typed = text.trim().replace(',', '.');
  const value = Number(typed);
  return typed !== '' && Number.isFinite(value) && value >= REAL_MIN && value <= REAL_MAX
    ? value
    : null;
}

/** Whether a measure field may be saved as typed: blank, or `parseMeasure` reads it. */
export function isMeasureText(text: string): boolean {
  return text.trim() === '' || parseMeasure(text) !== null;
}
