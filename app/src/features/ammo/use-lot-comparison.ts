// Data layer for the ammo lot comparison (#138, "Ammo performance
// comparison across lots"). All the maths is in @shotledger/shared's
// ammo/lot-comparison.ts; this file only loads the three inputs (series,
// photo-scoring marks, lot labels) for lot-comparison-view.ts.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { db } from '@/db/client';
import { listAmmoLots } from '@/db/queries/ammo-lots';
import { listGroupSamplesByAmmoLot } from '@/db/queries/shot-marks';
import { listAllStatsSeries } from '@/db/queries/stats';

import { lotComparisonData, type AmmoLotComparisonData } from './lot-comparison-view';

function load(): AmmoLotComparisonData {
  return lotComparisonData(listAllStatsSeries(db), listGroupSamplesByAmmoLot(db), listAmmoLots(db));
}

export function useAmmoLotComparison(): AmmoLotComparisonData {
  const [data, setData] = useState<AmmoLotComparisonData>(load);

  useFocusEffect(
    useCallback(() => {
      setData(load());
    }, []),
  );

  return data;
}
