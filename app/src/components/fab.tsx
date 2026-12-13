import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/hooks/use-theme';

export interface FABProps extends Omit<PressableProps, 'style'> {
  label: string;
}

/**
 * The screen's main "new" action, bottom-right above the tab bar — one per
 * screen. Pass it to `Screen`'s `fab` prop, which gives it a strip of its own
 * below the list; rendering it as a child puts it inside the scroll content,
 * which is what issue #62 was.
 */
export function FAB({ label, ...rest }: FABProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: theme.primary },
        pressed && styles.pressed,
      ]}
      {...rest}
    >
      <ThemedText type="smallBold" themeColor="onPrimary">
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  pressed: {
    opacity: 0.85,
  },
});
