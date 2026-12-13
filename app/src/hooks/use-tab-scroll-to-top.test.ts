// Tapping the active tab scrolls its screen to the top (#977): the hook hands
// expo-router the ref the screen's ScrollView takes.
import { renderHook } from '@testing-library/react-native';
import { useScrollToTop } from 'expo-router';

import { useTabScrollToTop } from '@/hooks/use-tab-scroll-to-top';

jest.mock('expo-router', () => ({ useScrollToTop: jest.fn() }));

it('registers the returned ref for scroll-to-top on a tab press', async () => {
  const { result } = await renderHook(() => useTabScrollToTop());
  expect(useScrollToTop).toHaveBeenCalledWith(result.current);
});
