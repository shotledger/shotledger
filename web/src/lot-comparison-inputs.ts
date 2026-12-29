// The lot comparison from the pulled rows: the web counterpart of the phone's
// `load` (app/src/features/ammo/use-lot-comparison.ts).
import {
  lotComparisonData,
  type AmmoLotComparisonData,
} from '../../app/src/features/ammo/lot-comparison-view';
import type { PulledTables } from './pull';
import { groupSamplesByAmmoLot } from './sessions/marks';
import { liveRows, statsInputs } from './stats-inputs';

export function lotComparison(tables: PulledTables): AmmoLotComparisonData {
  return lotComparisonData(
    // Records are not shown here, so no session needs a name.
    statsInputs(tables, () => '').series,
    groupSamplesByAmmoLot(tables),
    liveRows<{ id: string; label: string }>(tables.ammo_lots),
  );
}
