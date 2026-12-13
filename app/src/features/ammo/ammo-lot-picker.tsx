// The session's ammunition lot picker, narrowed to the lots the chosen
// firearm can be fed (#977: a 9 mm pistol was offered .38 Special). New
// Session and Edit Session share it.
//
// A narrowing, not a rule (firearms.calibersHint): the other lots stay one
// tap away behind "Show All Lots", and a lot already on the session is never
// hidden. The web's session forms do the same through the same
// `lotsForFirearm` (web/src/fields/ammo-lots.ts).
import { lotsForFirearm } from '@shotledger/shared';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OptionPicker } from '@/components/option-picker';
import { TextButton } from '@/components/text-button';
import { db } from '@/db/client';
import { firearmCaliberNames } from '@/db/queries/firearm-calibers';

export interface AmmoLotPickerProps {
  lots: readonly { id: string; label: string; caliber: string | null }[];
  /** The session's firearm, or null when none is chosen. */
  firearm: { id: string; caliber: string | null } | null;
  value: string | null;
  onChange: (lotId: string) => void;
  /** Prefix for each option's testID. */
  testIDPrefix: string;
}

export function AmmoLotPicker({
  lots,
  firearm,
  value,
  onChange,
  testIDPrefix,
}: AmmoLotPickerProps) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const firearmId = firearm?.id ?? null;
  const chambering = firearm?.caliber ?? null;
  const calibers = useMemo(
    () => (firearmId === null ? [] : firearmCaliberNames(db, firearmId, chambering)),
    [firearmId, chambering],
  );
  const { fitting, otherCount } = lotsForFirearm(lots, calibers, value);
  const shown = showAll ? lots : fitting;

  return (
    <>
      <OptionPicker
        label={t('session.ammoLot')}
        options={shown.map((lot) => ({
          value: lot.id,
          label: lot.label,
          testID: `${testIDPrefix}-${lot.id}`,
        }))}
        value={value}
        onChange={onChange}
        emptyLabel={t('session.none')}
      />
      {!showAll && otherCount > 0 && (
        <TextButton
          label={t('session.ammoLotShowAll', { count: otherCount })}
          onPress={() => setShowAll(true)}
          testID={`${testIDPrefix}-show-all`}
        />
      )}
    </>
  );
}
