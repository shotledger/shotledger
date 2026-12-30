// The review screen names a start's weapon group by its code, never by the
// stored id.
import { screen } from '@testing-library/react-native';

import WebshooterImportReviewScreen from '@/app/webshooter/import/[competitionId]';
import { renderWithProviders } from '@/test-utils/render';
import { setSearchParams } from '@/test-utils/router-mock';
import { resetTestDb } from '@/test-utils/test-db-client';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('expo-router', () => require('@/test-utils/router-mock').expoRouterMock);
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);
jest.mock('@/features/webshooter/use-webshooter-import', () => ({
  useWebshooterReview: () => ({
    candidates: [
      {
        row: { id: 1 },
        candidate: {
          competitionName: 'Club Championship',
          weaponGroup: 'spsf:C',
          shooterClass: '2',
          verdict: { kind: 'new' },
        },
      },
    ],
    loading: false,
    error: false,
    load: jest.fn(),
    confirmImport: jest.fn(),
  }),
}));

beforeEach(() => {
  resetTestDb();
  setSearchParams({ competitionId: '1' });
});

describe('Webshooter import review', () => {
  it('shows the weapon group as its code', async () => {
    await renderWithProviders(<WebshooterImportReviewScreen />);

    expect(screen.getByText(/^C 2 · /)).toBeOnTheScreen();
    expect(screen.queryByText(/spsf:/)).not.toBeOnTheScreen();
  });
});
