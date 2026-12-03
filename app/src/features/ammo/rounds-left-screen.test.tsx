// Rounds left on the ammo lot's page (#959), against a real (in-memory)
// database: the quantity minus every round fired in the lot's live sessions,
// with the low-stock and used-up lines.
import { screen } from '@testing-library/react-native';

import AmmoLotDetailScreen from '@/app/ammo/[id]';
import { createAmmoLot } from '@/db/queries/ammo-lots';
import { addSeries } from '@/db/queries/series';
import { createSession, softDeleteSession } from '@/db/queries/sessions';
import { addShot } from '@/db/queries/shots';
import type { Database } from '@/db/types';
import { renderWithProviders } from '@/test-utils/render';
import { setSearchParams } from '@/test-utils/router-mock';
import { resetTestDb } from '@/test-utils/test-db-client';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('expo-router', () => require('@/test-utils/router-mock').expoRouterMock);
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);

let db: Database;

beforeEach(() => {
  jest.clearAllMocks();
  db = resetTestDb();
});

/** A session on the lot with `shots` shots in one series. */
function shoot(ammoLotId: string, shots: number) {
  const session = createSession(db, {
    name: 'Training',
    type: 'training',
    disciplineId: 'spsf-precision',
    ammoLotId,
    startedAt: '2026-05-16T10:00:00.000Z',
  });
  const series = addSeries(db, { sessionId: session.id, position: 1 });
  for (let position = 1; position <= shots; position++) {
    addShot(db, { seriesId: series.id, position, valueTenths: 100 });
  }
  return session;
}

async function open(quantity: number | null, ...sessions: number[]) {
  const lot = createAmmoLot(db, { label: 'Box', quantity });
  for (const shots of sessions) shoot(lot.id, shots);
  setSearchParams({ id: lot.id });
  await renderWithProviders(<AmmoLotDetailScreen />);
  return lot;
}

describe('Ammo lot rounds left', () => {
  it('counts the quantity down by the rounds fired in its sessions', async () => {
    await open(50, 10, 5);
    expect(screen.getByTestId('ammo-rounds-left')).toHaveTextContent('35 rounds left');
  });

  it('leaves a deleted session out', async () => {
    const lot = createAmmoLot(db, { label: 'Box', quantity: 50 });
    shoot(lot.id, 10);
    softDeleteSession(db, shoot(lot.id, 20).id);
    setSearchParams({ id: lot.id });
    await renderWithProviders(<AmmoLotDetailScreen />);
    expect(screen.getByTestId('ammo-rounds-left')).toHaveTextContent('40 rounds left');
  });

  it('says Running Low at a tenth of the quantity', async () => {
    await open(50, 45);
    expect(screen.getByTestId('ammo-rounds-left')).toHaveTextContent('Running Low · 5 rounds left');
  });

  it('says Used Up when nothing is left', async () => {
    await open(10, 10);
    expect(screen.getByTestId('ammo-rounds-left')).toHaveTextContent('Used Up · 0 rounds left');
  });

  it('says how many more were fired than the quantity', async () => {
    await open(10, 11);
    expect(screen.getByTestId('ammo-rounds-left')).toHaveTextContent(
      'Used Up · 1 round more fired than the quantity',
    );
  });

  it('shows no rounds left without a quantity', async () => {
    await open(null, 10);
    expect(screen.getByTestId('ammo-usage')).toHaveTextContent('1 sessions · 10 shots');
    expect(screen.queryByTestId('ammo-rounds-left')).toBeNull();
  });
});
