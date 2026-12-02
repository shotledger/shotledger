// The Ammunition list on the web (#959), read-only, from the pulled rows: the
// phone's Ammunition segment (`FirearmsScreen`, app/src/app/(tabs)/firearms.tsx)
// builds each row from `listAmmoLots` and `getAmmoLotUsage`
// (app/src/db/queries/ammo-lots.ts, ammo-usage.ts); both are restated here over
// the wire rows, ordering included. Rounds fired are the shared volume rule
// (`volumeIndex`), as the phone's `totalVolumeRounds`. Pure.
import { isLiveRow, liveRowsIn, volumeIndex } from '@shotledger/shared/src/sync-client/volume-rows';

import type { AmmoRecipeFields } from '../../../app/src/features/ammo/format-ammo-recipe';
import type { PulledTables } from '../pull';

export type AmmoTables = Pick<
  PulledTables,
  'ammo_lots' | 'sessions' | 'series' | 'shots' | 'falt_stations'
>;

export interface AmmoLotRow extends AmmoRecipeFields {
  id: string;
  label: string;
  quantity: number | null;
  isHandload: boolean;
  /** `getAmmoLotUsage`: distinct live sessions on the lot, and their rounds fired. */
  sessionCount: number;
  shotCount: number;
}

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' ? value : null);

/** SQLite's default BINARY collation, which the phone's `orderBy(label)` uses. */
const binary = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The live lots in label order, each with its usage, as the phone's Ammunition segment lists them. */
export function ammoLotsList(tables: AmmoTables): AmmoLotRow[] {
  const rounds = volumeIndex({
    series: tables.series,
    shots: tables.shots,
    faltStations: tables.falt_stations,
  });
  const usage = new Map<unknown, { sessionCount: number; shotCount: number }>();
  for (const session of liveRowsIn(tables.sessions)) {
    const lotId = session.ammo_lot_id;
    if (lotId === null || lotId === undefined) continue;
    const was = usage.get(lotId) ?? { sessionCount: 0, shotCount: 0 };
    usage.set(lotId, {
      sessionCount: was.sessionCount + 1,
      shotCount: was.shotCount + rounds(session),
    });
  }
  return [...tables.ammo_lots.values()]
    .filter(isLiveRow)
    .map((row) => ({
      id: String(row.id),
      label: String(row.label),
      quantity: num(row.quantity),
      isHandload: row.is_handload === 1,
      bulletMake: text(row.bullet_make),
      bulletModel: text(row.bullet_model),
      bulletWeightGr: num(row.bullet_weight_gr),
      powder: text(row.powder),
      powderChargeGr: num(row.powder_charge_gr),
      ...(usage.get(row.id) ?? { sessionCount: 0, shotCount: 0 }),
    }))
    .sort((a, b) => binary(a.label, b.label));
}
