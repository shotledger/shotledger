import { ReactNode, useContext, type Ref } from 'react';
import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import { HeaderShownContext } from 'expo-router/react-navigation';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { ThemedView } from '@/components/themed-view';
import { KeyboardAvoider } from '@/platform/keyboard-avoider';
import { MaxContentWidth, Spacing } from '@/theme/tokens';

export interface ScreenProps extends ViewProps {
  children: ReactNode;
  /** Wraps content in a ScrollView. Default true. */
  scroll?: boolean;
  /**
   * A `<FAB>` for this screen. It sits in its own strip below the scroll view,
   * so it never covers a row: floating it over the list hid the row under it
   * until the list was scrolled (#976, after #62 and #348).
   */
  fab?: ReactNode;
  /**
   * Ref to the underlying `ScrollView`, for a screen that needs to move it
   * itself — the Statistics tab scrolls back to the top when it regains
   * focus. Ignored when `scroll` is false.
   */
  scrollRef?: Ref<ScrollView>;
  /** Ref to the content column, the ancestor a child can `measureLayout` against. */
  contentRef?: Ref<View>;
  /**
   * The screen's primary action, pinned below the scroll view and above the
   * system bar, so it never needs a scroll to reach (#745).
   */
  footer?: ReactNode;
}

/**
 * Standard screen shell: safe area, max content width, and a bottom edge that
 * clears the system navigation bar.
 *
 * Every edge is inset, the bottom included. Android draws edge to edge, so a
 * scroll view without the bottom inset runs under the 3-button bar: its rows
 * show through, and a control resting there (the Timer's Cues) takes taps
 * meant for Back and Home (#976). The native inset is the part of *this view*
 * that overlaps the system bar, so a tab screen, which already ends at the tab
 * bar, gets none and no gap is doubled.
 */
export function Screen({
  children,
  scroll = true,
  fab,
  scrollRef,
  contentRef,
  footer,
  style,
  ...rest
}: ScreenProps) {
  const inner = (
    <View ref={contentRef} style={[styles.inner, !scroll && styles.innerFlex, style]} {...rest}>
      {children}
    </View>
  );
  const contentStyle = scroll ? styles.scrollContent : styles.plainContent;

  // A pushed screen sits under the navigator's header, which already clears
  // the status bar. Insetting the top again stacked a second status-bar gap
  // under the header on every pushed screen (#977); only a screen without a
  // header (the tabs) needs it.
  const headerShown = useContext(HeaderShownContext) === true;
  const edges: Edge[] = [...(headerShown ? [] : (['top'] as const)), 'left', 'right', 'bottom'];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={edges}>
        {scroll ? (
          <KeyboardAvoider>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={contentStyle}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
            >
              {inner}
            </ScrollView>
          </KeyboardAvoider>
        ) : (
          <View style={contentStyle}>{inner}</View>
        )}
        {footer ? (
          <View style={styles.footer}>
            <View style={styles.footerInner}>{footer}</View>
          </View>
        ) : null}
        {fab ? (
          <View style={styles.fabStrip}>
            <View style={styles.fabStripInner}>{fab}</View>
          </View>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  // Content starts a step below the header (or the status bar on a tab), so
  // the first card never sits flush against it now the title lives in the
  // header (#822).
  scrollContent: {
    flexGrow: 1,
    paddingTop: Spacing.three,
    // The safe area already clears the system bar, and a tab screen ends at
    // the tab bar, so this is only breathing room below the last row.
    paddingBottom: Spacing.four,
    alignItems: 'center',
  },
  plainContent: {
    flex: 1,
    paddingTop: Spacing.three,
    alignItems: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  // The FAB's strip: a sibling below the scroll view, so the list's viewport
  // ends above the button. Right-aligned within the content column so the
  // button lines up with the rows on a wide screen.
  fabStrip: {
    alignItems: 'center',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  fabStripInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    alignItems: 'flex-end',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
    // Fills the viewport when the content is shorter, so a screen's own
    // bottom-anchored content does not ride up (issue #62).
    flexGrow: 1,
  },
  innerFlex: {
    flex: 1,
  },
});
