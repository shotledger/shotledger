// Rounds left in an ammo lot (#959): its quantity minus the rounds fired with
// it. Computed on every read, never stored, so editing the quantity, logging
// or deleting a session, or merging lots keeps it right without a counter to
// move. "Rounds fired" is `getAmmoLotUsage().shotCount`, the shared volume
// rule (`sessionVolume`, #512) that the firearm round count uses too.

/** `ok`, running `low`, or `out` (nothing left, or more fired than bought). */
export type RoundsLeftLevel = 'ok' | 'low' | 'out';

export interface RoundsLeft {
  /** Quantity minus rounds fired; negative when more were fired than the quantity. */
  remaining: number;
  level: RoundsLeftLevel;
}

/**
 * Running low at a tenth of the quantity or less: five rounds of a 50-round
 * box, a hundred of a 1000-round case. A fixed share rather than a number of
 * rounds, because a box and a case run low at very different counts.
 */
export const LOW_STOCK_SHARE = 0.1;

/**
 * A lot's rounds left, or null when its quantity is blank: with nothing to
 * count down from, the app says only how much was fired.
 */
export function roundsLeft(quantity: number | null, fired: number): RoundsLeft | null {
  if (quantity === null) return null;
  const remaining = quantity - fired;
  const level: RoundsLeftLevel =
    remaining <= 0 ? 'out' : remaining <= quantity * LOW_STOCK_SHARE ? 'low' : 'ok';
  return { remaining, level };
}
