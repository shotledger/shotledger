// Tapping the tab you are already on scrolls its screen back to the top, as
// every Android and iOS tab bar does (#977). Pass the returned ref to
// `<Screen scrollRef>`.
import { useScrollToTop } from 'expo-router';
import { useRef } from 'react';
import type { ScrollView } from 'react-native';

export function useTabScrollToTop() {
  const ref = useRef<ScrollView>(null);
  useScrollToTop(ref);
  return ref;
}
