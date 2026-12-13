// A destructive action sits apart from the everyday ones (#977): Delete
// Session was one slip below Session Report.
import { screen } from '@testing-library/react-native';

import { ActionSheetRows, type ActionSheetAction } from '@/components/action-sheet';
import { renderWithProviders } from '@/test-utils/render';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);

const action = (key: string, destructive = false): ActionSheetAction => ({
  key,
  label: key,
  destructive,
  onPress: jest.fn(),
});

/** The rows' order, separators included, by testID. */
function order(): string[] {
  return screen.getAllByTestId(/^action-sheet-/).map((node) => node.props.testID as string);
}

it('puts a rule between the everyday actions and the first destructive one', async () => {
  await renderWithProviders(
    <ActionSheetRows
      actions={[action('edit'), action('report'), action('delete', true)]}
      onClose={jest.fn()}
    />,
  );
  expect(order()).toEqual([
    'action-sheet-edit',
    'action-sheet-report',
    'action-sheet-separator',
    'action-sheet-delete',
  ]);
});

it('draws no rule when nothing is destructive, or the destructive action leads', async () => {
  await renderWithProviders(
    <ActionSheetRows actions={[action('a'), action('b')]} onClose={jest.fn()} />,
  );
  expect(screen.queryByTestId('action-sheet-separator')).toBeNull();
  await renderWithProviders(
    <ActionSheetRows actions={[action('delete', true), action('b')]} onClose={jest.fn()} />,
  );
  expect(screen.queryByTestId('action-sheet-separator')).toBeNull();
});
