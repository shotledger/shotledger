// Saving the ammo lot's page (#974) against a real (in-memory) database: a
// missing label or a quantity that is not a whole number is shown and saves
// nothing, rather than storing a blank label or dropping the quantity.
import { fireEvent, screen } from '@testing-library/react-native';

import AmmoLotDetailScreen from '@/app/ammo/[id]';
import { createAmmoLot, getAmmoLot } from '@/db/queries/ammo-lots';
import type { Database } from '@/db/types';
import { renderWithProviders } from '@/test-utils/render';
import { mockRouter, setSearchParams } from '@/test-utils/router-mock';
import { resetTestDb } from '@/test-utils/test-db-client';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('expo-router', () => require('@/test-utils/router-mock').expoRouterMock);
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);

let db: Database;

beforeEach(() => {
  jest.clearAllMocks();
  db = resetTestDb();
});

async function open() {
  const lot = createAmmoLot(db, { label: 'Box', quantity: 50 });
  setSearchParams({ id: lot.id });
  await renderWithProviders(<AmmoLotDetailScreen />);
  return lot;
}

async function type(label: string, text: string) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

const save = () => screen.getByRole('button', { name: 'Save' });

describe('Edit ammo lot', () => {
  it('asks for the quantity on a number pad', async () => {
    await open();
    expect(screen.getByLabelText('Quantity')).toHaveProp('keyboardType', 'number-pad');
    expect(screen.getByLabelText('Quantity')).toHaveProp('inputMode', 'numeric');
  });

  it('refuses a blank label and says so', async () => {
    const lot = await open();

    await type('Label', '  ');
    await fireEvent.press(save());

    expect(getAmmoLot(db, lot.id)).toMatchObject({ label: 'Box' });
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(screen.getByTestId('label-error')).toHaveTextContent('Required.');
  });

  it.each(['-5.5abc', '12.5'])(
    'keeps the saved quantity rather than dropping it for %s',
    async (quantity) => {
      const lot = await open();

      await type('Quantity', quantity);
      expect(screen.getByTestId('quantity-error')).toBeOnTheScreen();
      await fireEvent.press(save());

      expect(getAmmoLot(db, lot.id)).toMatchObject({ quantity: 50 });
      expect(mockRouter.back).not.toHaveBeenCalled();
    },
  );

  it('saves a whole-number quantity, and a cleared one as none', async () => {
    const lot = await open();

    await type('Quantity', '200');
    await fireEvent.press(save());
    expect(getAmmoLot(db, lot.id)).toMatchObject({ quantity: 200 });

    await type('Quantity', '');
    await fireEvent.press(save());
    expect(getAmmoLot(db, lot.id)).toMatchObject({ quantity: null });
  });

  it('saves a decimal typed with a comma (#1004)', async () => {
    const lot = await open();
    await fireEvent.press(screen.getByRole('button', { name: /Details/ }));

    await type('Bullet Weight (gr)', '124,5');
    await fireEvent.press(save());

    expect(getAmmoLot(db, lot.id)).toMatchObject({ bulletWeightGr: 124.5 });
  });

  it('keeps the page open on an unreadable value (#1004)', async () => {
    const lot = await open();
    await fireEvent.press(screen.getByRole('button', { name: /Details/ }));

    await type('Velocity (m/s)', '30o');
    expect(screen.getByText('Enter a number, or leave it empty.')).toBeOnTheScreen();
    await fireEvent.press(save());

    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(getAmmoLot(db, lot.id)).toMatchObject({ velocityMps: null });
  });

  it('opens Details when Save is refused for a value folded away (#1004)', async () => {
    await open();
    const details = screen.getByRole('button', { name: /Details/ });
    await fireEvent.press(details);
    await type('Velocity (m/s)', '30o');
    await fireEvent.press(details);
    expect(details).toHaveProp('accessibilityState', { expanded: false });

    await fireEvent.press(save());

    expect(details).toHaveProp('accessibilityState', { expanded: true });
  });
});
