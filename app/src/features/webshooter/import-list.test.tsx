// The import list offers past competitions only, so its year filter must too:
// a signup for a later year would otherwise open the screen on an empty year.
import { fireEvent, screen } from '@testing-library/react-native';

import WebshooterImportScreen from '@/app/webshooter/import';
import { renderWithProviders } from '@/test-utils/render';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('expo-router', () => require('@/test-utils/router-mock').expoRouterMock);
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);
jest.mock('@/features/webshooter/use-webshooter-import', () => {
  const competition = (id: number, name: string, date: string) => ({
    id,
    name,
    date,
    contact_city: 'Mocktown',
    alreadyImportable: true,
  });
  const competitions = [
    competition(1, 'Next year', '2027-01-09'),
    competition(2, 'Shot this year', '2026-03-07'),
  ];
  return {
    useWebshooterCompetitions: () => ({
      competitions,
      loading: false,
      error: false,
      load: jest.fn(),
    }),
  };
});
jest.mock('@/features/webshooter/use-webshooter-my-competitions', () => ({
  useWebshooterMyCompetitions: (candidates: unknown[]) => ({
    mine: candidates,
    scanning: false,
    checked: candidates.length,
    total: candidates.length,
  }),
}));

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date('2026-12-30T10:00:00.000Z'),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Webshooter import list', () => {
  it('opens on the latest year with something to import, not a future one', async () => {
    await renderWithProviders(<WebshooterImportScreen />);

    expect(screen.getByText('Shot this year')).toBeOnTheScreen();
    expect(screen.queryByText('2027')).not.toBeOnTheScreen();
    expect(screen.queryByText('Next year')).not.toBeOnTheScreen();
  });

  it('counts a competition as past once its day arrives with the screen open', async () => {
    await renderWithProviders(<WebshooterImportScreen />);

    jest.setSystemTime(new Date('2027-01-09T10:00:00.000Z'));
    await fireEvent.press(screen.getByText('All Years'));

    expect(screen.getByText('Next year')).toBeOnTheScreen();
  });
});
