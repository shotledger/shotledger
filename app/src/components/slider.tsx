// The project's slider. A thin wrapper over `@react-native-community/slider`
// (added 2026-09-11 with the maintainer's approval, lifting the rule 2 block
// that made this a hand-rolled `PanResponder`), so the thumb, track and
// accessibility behavior are the platform's rather than ours.
//
// The props are unchanged from the hand-rolled version — `min`/`max`/`step`
// and an `onChange` that fires with snapped values — so callers did not have
// to move. The underlying library names them `minimumValue`/`maximumValue`.
import Slider_ from '@react-native-community/slider';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { TabularNums } from '@/theme/tokens';

// Material's minimum touch target. The library's own track is thinner than
// this; the height keeps the row comfortable to hit.
const TOUCH_HEIGHT = 48;

export interface SliderProps {
  value: number;
  min: number;
  max: number;
  /** Values snap to this grid. Default 1 — these are whole seconds. */
  step?: number;
  onChange: (value: number) => void;
  /** Spoken/announced label; the value itself is announced from `value`. */
  accessibilityLabel: string;
  style?: ViewProps['style'];
  /**
   * The ends of the scale as the user reads them ("0 s", "60 s"), under the
   * track. Without them the range was a guess until the thumb hit a wall (#977).
   */
  minLabel?: string;
  maxLabel?: string;
  testID?: string;
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  accessibilityLabel,
  style,
  minLabel,
  maxLabel,
  testID,
}: SliderProps) {
  const theme = useTheme();

  const slider = (
    <Slider_
      value={value}
      minimumValue={min}
      maximumValue={max}
      step={step}
      onValueChange={onChange}
      accessibilityLabel={accessibilityLabel}
      minimumTrackTintColor={theme.primary}
      // `border`, not `backgroundSelected`: the unfilled track has to read
      // against the card (3:1, WCAG 1.4.11). `backgroundSelected` all but
      // vanished on a phone in daylight (#977).
      maximumTrackTintColor={theme.border}
      thumbTintColor={theme.primary}
      style={[styles.slider, minLabel === undefined && maxLabel === undefined && style]}
      testID={testID}
    />
  );

  if (minLabel === undefined && maxLabel === undefined) return slider;

  return (
    <View style={style}>
      {slider}
      <SliderEnds minLabel={minLabel} maxLabel={maxLabel} />
    </View>
  );
}

/** The two ends of a slider's scale, under its track. Also under RangeSlider. */
export function SliderEnds({ minLabel, maxLabel }: { minLabel?: string; maxLabel?: string }) {
  // Hidden from screen readers: the slider announces its own value and range.
  return (
    <View style={styles.ends} aria-hidden>
      <ThemedText type="small" themeColor="textSecondary" style={TabularNums}>
        {minLabel ?? ''}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={TabularNums}>
        {maxLabel ?? ''}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  slider: {
    height: TOUCH_HEIGHT,
  },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
