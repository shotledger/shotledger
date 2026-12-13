// The session's lot picker offers the firearm's own cartridges first (#977):
// a 9 mm pistol was offered .38 Special. The rest stay one tap away.
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { db } from '@/db/client';
import { createAmmoLot, listAmmoLots } from '@/db/queries/ammo-lots';
import { addFirearmCaliber } from '@/db/queries/firearm-calibers';
import { createFirearm } from '@/db/queries/firearms';
import { AmmoLotPicker } from '@/features/ammo/ammo-lot-picker';
import { renderWithProviders } from '@/test-utils/render';
import { resetTestDb } from '@/test-utils/test-db-client';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);

function Harness({
  firearm,
  initial = null,
}: {
  firearm: { id: string; caliber: string | null } | null;
  initial?: string | null;
}) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <AmmoLotPicker
      lots={listAmmoLots(db)}
      firearm={firearm}
      value={value}
      onChange={setValue}
      testIDPrefix="ammo"
    />
  );
}

let pistol: { id: string; caliber: string | null };
let revolver: { id: string; caliber: string | null };
let nine: string;
let special: string;

beforeEach(() => {
  const fresh = resetTestDb();
  pistol = createFirearm(fresh, { make: 'CZ', model: 'Shadow 2', caliber: '9×19 mm' });
  revolver = createFirearm(fresh, { make: 'S&W', model: '686', caliber: '.357 Magnum' });
  addFirearmCaliber(fresh, { firearmId: revolver.id, caliber: '.38 Special' });
  nine = createAmmoLot(fresh, { label: 'S&B 124 gr', caliber: '9×19 mm' }).id;
  special = createAmmoLot(fresh, { label: 'Wadcutter 148 gr', caliber: '.38 Special' }).id;
});

it('offers a 9 mm pistol its own lots, with the rest behind Show All Lots', async () => {
  await renderWithProviders(<Harness firearm={pistol} />);
  expect(screen.getByTestId(`ammo-${nine}`)).toBeTruthy();
  expect(screen.queryByTestId(`ammo-${special}`)).toBeNull();

  await fireEvent.press(screen.getByText('Show All Lots (1 more)'));
  expect(screen.getByTestId(`ammo-${special}`)).toBeTruthy();
  expect(screen.queryByTestId('ammo-show-all')).toBeNull();
});

it('reads an added caliber, not only the chambering', async () => {
  await renderWithProviders(<Harness firearm={revolver} />);
  expect(screen.getByTestId(`ammo-${special}`)).toBeTruthy();
  expect(screen.queryByTestId(`ammo-${nine}`)).toBeNull();
});

it('never hides the lot the session already holds', async () => {
  await renderWithProviders(<Harness firearm={pistol} initial={special} />);
  expect(screen.getByTestId(`ammo-${special}`)).toBeTruthy();
  expect(screen.queryByTestId('ammo-show-all')).toBeNull();
});

it('offers every lot with no firearm chosen', async () => {
  await renderWithProviders(<Harness firearm={null} />);
  expect(screen.getByTestId(`ammo-${nine}`)).toBeTruthy();
  expect(screen.getByTestId(`ammo-${special}`)).toBeTruthy();
});
