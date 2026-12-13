// The session forms' ammunition lot list, narrowed to the firearm's calibers
// as the phone's AmmoLotPicker does it (app/src/features/ammo/ammo-lot-picker.tsx,
// #977). The narrowing itself is the shared `lotsForFirearm`.
import { lotsForFirearm } from '@shotledger/shared/src/ammo/lots-for-firearm';

type Rows = ReadonlyMap<string, Record<string, unknown>>;

const live = (row: Record<string, unknown>) =>
  row.deleted_at === null || row.deleted_at === undefined;

/**
 * Every cartridge the firearm can be fed, from the synced rows: the
 * phone's `firearmCaliberNames` — the chambering first, then the added
 * calibers by position, no duplicate.
 */
export function firearmCaliberNamesFromRows(
  firearms: Rows,
  firearmCalibers: Rows,
  firearmId: string | null,
): string[] {
  if (firearmId === null) return [];
  const chambering = firearms.get(firearmId)?.caliber;
  const added = [...firearmCalibers.values()]
    .filter((row) => live(row) && row.firearm_id === firearmId)
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((row) => String(row.caliber));
  const names =
    typeof chambering === 'string' && chambering.trim() !== '' ? [chambering, ...added] : added;
  return [...new Set(names)];
}

export interface LotChoice {
  id: string;
  label: string;
  caliber: string | null;
}

/** The lots to list for the chosen firearm, and how many the narrowing left out. */
export function lotChoices(
  lots: readonly LotChoice[],
  tables: { firearms: Rows; firearm_calibers: Rows },
  firearmId: string | null,
  chosen: string | null,
  showAll: boolean,
): { shown: readonly LotChoice[]; otherCount: number } {
  const calibers = firearmCaliberNamesFromRows(tables.firearms, tables.firearm_calibers, firearmId);
  const { fitting, otherCount } = lotsForFirearm(lots, calibers, chosen);
  return showAll ? { shown: lots, otherCount: 0 } : { shown: fitting, otherCount };
}

/** A lot row's caliber, or null when none is recorded. */
export function lotCaliber(row: Record<string, unknown>): string | null {
  return typeof row.caliber === 'string' ? row.caliber : null;
}
