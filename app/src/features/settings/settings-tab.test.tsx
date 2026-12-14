// Language and Theme are three choices each: the Settings tab picks them in a
// sheet over the list, not on a page holding one control (#977).
import { fireEvent, screen } from '@testing-library/react-native';

import SettingsScreen from '@/app/(tabs)/settings';
import { db } from '@/db/client';
import { getSetting, SETTINGS_KEYS } from '@/db/queries/settings';
import i18n from '@/i18n';
import { mockRouter } from '@/test-utils/router-mock';
import { renderWithProviders } from '@/test-utils/render';
import { resetTestDb } from '@/test-utils/test-db-client';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('expo-router', () => require('@/test-utils/router-mock').expoRouterMock);
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);

beforeEach(() => {
  resetTestDb();
  jest.clearAllMocks();
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

it('picks the theme in a sheet, marks the current one, and navigates nowhere', async () => {
  await renderWithProviders(<SettingsScreen />);
  await fireEvent.press(screen.getByTestId('settings-open-theme'));

  await fireEvent.press(screen.getByTestId('action-sheet-theme-dark'));

  expect(getSetting(db, SETTINGS_KEYS.theme, 'system')).toBe('dark');
  expect(screen.getByTestId('settings-open-theme')).toHaveTextContent(/Dark/);
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it('picks the language in a sheet', async () => {
  await renderWithProviders(<SettingsScreen />);
  await fireEvent.press(screen.getByTestId('settings-open-language'));
  await fireEvent.press(screen.getByTestId('action-sheet-language-sv'));

  expect(getSetting(db, SETTINGS_KEYS.language, 'system')).toBe('sv');
  expect(mockRouter.push).not.toHaveBeenCalled();
});
