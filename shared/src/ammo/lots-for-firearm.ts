// Which ammunition lots a session's lot picker offers first: the ones a
// firearm can be fed (#977 — a 9 mm pistol was offered .38 Special).
//
// A narrowing, never a rule. The app does not stop the shooter recording a
// lot it did not predict (firearms.calibersHint), so the caller keeps the
// rest one tap away and this only counts them.
import { canonicalCaliber, caliberKey } from '../calibers/normalize';

export interface LotWithCaliber {
  id: string;
  caliber?: string | null;
}

export interface LotsForFirearm<T> {
  /** The lots to list, in the order given. */
  fitting: T[];
  /** How many lots were left out. */
  otherCount: number;
}

/** One key per cartridge, so `9x19` and `9×19 mm` match. */
function keyOf(raw: string): string {
  return canonicalCaliber(raw) ?? caliberKey(raw);
}

/**
 * The lots that fit a firearm's calibers (`firearmCaliberNames`: the
 * chambering and every cartridge added under it).
 *
 * - No caliber on the firearm: nothing to narrow by, so every lot.
 * - A lot with no caliber recorded could be anything, so it stays.
 * - `keepId`, the lot already chosen, always stays: changing the firearm must
 *   not hide what the session holds.
 */
export function lotsForFirearm<T extends LotWithCaliber>(
  lots: readonly T[],
  firearmCalibers: readonly string[],
  keepId: string | null = null,
): LotsForFirearm<T> {
  const keys = new Set(
    firearmCalibers.filter((name) => name.trim() !== '').map((name) => keyOf(name)),
  );
  if (keys.size === 0) return { fitting: [...lots], otherCount: 0 };

  const fitting = lots.filter(
    (lot) => lot.id === keepId || !lot.caliber?.trim() || keys.has(keyOf(lot.caliber)),
  );
  return { fitting, otherCount: lots.length - fitting.length };
}
