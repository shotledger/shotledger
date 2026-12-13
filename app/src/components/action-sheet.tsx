// Material-style bottom sheet of actions — used for the session overflow
// menu. The modal chrome lives in `bottom-sheet.tsx`; this file is only the
// action rows.
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { CheckIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/theme/tokens';

export interface ActionSheetAction {
  key: string;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
  /** Marks the choice already in effect, for a sheet used as a picker. */
  selected?: boolean;
  /** Leaves the sheet open, for an action that swaps in a confirmation. */
  keepOpen?: boolean;
}

export interface ActionSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  actions: readonly ActionSheetAction[];
}

export function ActionSheet({ visible, onClose, title, actions }: ActionSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} testID="action-sheet">
      <ActionSheetRows actions={actions} onClose={onClose} />
    </BottomSheet>
  );
}

/**
 * The rows alone, for a sheet that swaps them for other content without
 * closing — iOS will not present a second modal while the first is dismissing.
 */
export function ActionSheetRows({
  actions,
  onClose,
}: {
  actions: readonly ActionSheetAction[];
  onClose: () => void;
}) {
  const theme = useTheme();

  function select(action: ActionSheetAction) {
    if (action.disabled) return;
    if (!action.keepOpen) onClose();
    action.onPress();
  }

  // A destructive action sits apart from the rest behind a rule, so Delete is
  // never one slip below an everyday action (#977).
  const firstDestructive = actions.findIndex((action) => action.destructive);

  return actions.map((action, index) => (
    <Fragment key={action.key}>
      {index > 0 && index === firstDestructive ? (
        <View
          style={[styles.separator, { backgroundColor: theme.border }]}
          testID="action-sheet-separator"
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: action.disabled }}
        onPress={() => select(action)}
        style={styles.row}
        testID={`action-sheet-${action.key}`}
      >
        <ThemedText
          type="default"
          style={styles.rowLabel}
          themeColor={
            action.disabled
              ? 'textSecondary'
              : action.destructive
                ? 'danger'
                : action.selected
                  ? 'primary'
                  : undefined
          }
        >
          {action.label}
        </ThemedText>
        {action.selected ? <CheckIcon color={theme.primary} size={20} /> : null}
      </Pressable>
    </Fragment>
  ));
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  rowLabel: {
    flexShrink: 1,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.two,
    marginHorizontal: Spacing.three,
  },
});
