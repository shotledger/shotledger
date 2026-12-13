// The screen shell's bottom edge (#976): every screen insets the system
// navigation bar, and a FAB gets a strip of its own below the scroll view, so
// it never covers a row at rest (it used to float over the list, #62, #348).
import { render, screen } from '@testing-library/react-native';
import { HeaderShownContext } from 'expo-router/react-navigation';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FAB } from '@/components/fab';
import { Screen } from '@/components/screen';
import { AppSettingsProvider } from '@/state/app-settings';

jest.mock('@/db/client', () => ({ db: {}, rawDb: {} }));
jest.mock('@/db/queries/settings', () => ({
  SETTINGS_KEYS: { theme: 'theme', language: 'language' },
  getSetting: (_db: unknown, _key: string, fallback: unknown) => fallback,
  setSetting: jest.fn(),
}));

type Node = { props: Record<string, unknown>; parent: Node | null } | null;

/** The nearest ancestor of `node` that carries `prop`, as the user's view nests. */
function ancestorWith(node: Node, prop: string): Node {
  let current = node?.parent ?? null;
  while (current && current.props[prop] === undefined) current = current.parent;
  return current;
}

async function renderScreen(ui: React.ReactElement) {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <AppSettingsProvider>{ui}</AppSettingsProvider>
    </SafeAreaProvider>,
  );
}

it.each([
  [
    'a scrolling screen',
    <Screen key="s">
      <Text>Cues</Text>
    </Screen>,
  ],
  [
    'a fixed screen',
    <Screen key="f" scroll={false}>
      <Text>Cues</Text>
    </Screen>,
  ],
])('insets the bottom edge on %s', async (_name, ui) => {
  await renderScreen(ui);
  const safeArea = ancestorWith(screen.getByText('Cues') as unknown as Node, 'edges');
  expect(safeArea?.props.edges).toMatchObject({ bottom: 'additive' });
});

it('gives the FAB its own strip below the scroll view, so no row sits under it', async () => {
  await renderScreen(
    <Screen fab={<FAB label="New Ammo Lot" testID="fab" />}>
      <Text>Fiocchi 9 mm</Text>
    </Screen>,
  );
  // The row is inside the scroll view; the button is not.
  const row = screen.getByText('Fiocchi 9 mm') as unknown as Node;
  const fab = screen.getByTestId('fab') as unknown as Node;
  expect(ancestorWith(row, 'contentContainerStyle')).not.toBeNull();
  expect(ancestorWith(fab, 'contentContainerStyle')).toBeNull();
  // And it takes up its own space rather than floating over the list's.
  for (let node = fab; node; node = node.parent) {
    const style = StyleSheet.flatten(node.props.style as never) as
      { position?: string } | undefined;
    expect(style?.position).not.toBe('absolute');
  }
});

/** The safe-area edges the screen insets, read off the SafeAreaView. */
function insetEdges(): readonly string[] {
  const edges = ancestorWith(screen.getByText('Body') as unknown as Node, 'edges')?.props.edges as
    readonly string[] | Record<string, string> | undefined;
  if (edges === undefined) throw new Error('no SafeAreaView above the content');
  return Array.isArray(edges)
    ? edges
    : Object.entries(edges)
        .filter(([, mode]) => mode !== 'off')
        .map(([edge]) => edge);
}

async function renderPlainScreen(headerShown: boolean) {
  await renderScreen(
    <HeaderShownContext.Provider value={headerShown}>
      <Screen>
        <Text>Body</Text>
      </Screen>
    </HeaderShownContext.Provider>,
  );
}

it('leaves the top to the header on a pushed screen, so the gap is not doubled (#977)', async () => {
  await renderPlainScreen(true);
  expect(insetEdges()).not.toContain('top');
  expect(insetEdges()).toEqual(expect.arrayContaining(['left', 'right', 'bottom']));
});

it('insets the top under the status bar on a screen with no header (the tabs)', async () => {
  await renderPlainScreen(false);
  expect(insetEdges()).toContain('top');
});
