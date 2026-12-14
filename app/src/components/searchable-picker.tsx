import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetModalProps } from '@/components/bottom-sheet';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Radius, Spacing } from '@/theme/tokens';

export interface SearchablePickerOption<T extends string | number> {
  value: T;
  label: string;
  testID?: string;
}

export interface SearchablePickerProps<T extends string | number> {
  label: string;
  /** Rendered on the label row, e.g. an `InfoButton`. */
  labelTrailing?: ReactNode;
  options: readonly SearchablePickerOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Shown on the closed field when nothing is selected. */
  placeholder?: string;
  /** Shown inside the filter box. Defaults to `label`. */
  searchPlaceholder?: string;
  /** Shown below the filter box when no option matches. */
  emptyLabel?: string;
  /** Shows a "Clear" affordance next to a selected value. */
  clearable?: boolean;
  clearLabel?: string;
  onClear?: () => void;
  keyboardType?: TextInputProps['keyboardType'];
  /**
   * Narrows and orders the options for a query. Defaults to a case-folded
   * substring match on the label, in the options' own order.
   */
  filter?: (
    options: readonly SearchablePickerOption<T>[],
    query: string,
  ) => SearchablePickerOption<T>[];
  testID?: string;
}

function substringFilter<T extends string | number>(
  options: readonly SearchablePickerOption<T>[],
  query: string,
): SearchablePickerOption<T>[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...options];
  return options.filter((o) => o.label.toLowerCase().includes(q));
}

/**
 * A text-filterable picker for a list too long for a wrapping pill row
 * (`OptionPicker`) — years, calibers, anything with dozens of options. Tap the
 * closed field to open a bottom sheet with a filter box and a scrollable list
 * of matches; typing narrows the list (`filter`).
 *
 * The sheet rides on top of the soft keyboard (#973): opened inline under the
 * field, the list sat behind the keyboard the filter box had just raised.
 * `KeyboardAvoidingView` pads by the keyboard's overlap with the sheet, which
 * is zero when the window resized for it, so the two cannot double up.
 */
export function SearchablePicker<T extends string | number>({
  label,
  labelTrailing,
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  clearable,
  clearLabel,
  onClear,
  keyboardType,
  filter = substringFilter,
  testID,
}: SearchablePickerProps<T>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);
  const filtered = useMemo(() => filter(options, query), [filter, options, query]);

  function close() {
    setOpen(false);
    setQuery('');
  }

  function select(option: SearchablePickerOption<T>) {
    onChange(option.value);
    close();
  }

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.labelRow}>
        <ThemedText type="smallBold" style={styles.label}>
          {label}
        </ThemedText>
        {labelTrailing}
        {clearable && selected && onClear && clearLabel ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClear();
              close();
            }}
            testID={testID ? `${testID}-clear` : undefined}
          >
            <ThemedText type="small" themeColor="primary">
              {clearLabel}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={[styles.field, { borderColor: theme.border }]}
        testID={testID ? `${testID}-toggle` : undefined}
      >
        <ThemedText type="default" themeColor={selected ? 'text' : 'textSecondary'}>
          {selected ? selected.label : (placeholder ?? '')}
        </ThemedText>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
        testID={testID ? `${testID}-sheet` : undefined}
        {...SheetModalProps}
      >
        <KeyboardAvoidingView behavior="padding" style={[styles.root, { paddingTop: insets.top }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            testID={testID ? `${testID}-backdrop` : undefined}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.backgroundElement,
                paddingBottom: insets.bottom + Spacing.two,
              },
            ]}
          >
            <ThemedText type="smallBold" themeColor="textSecondary">
              {label}
            </ThemedText>
            <TextField
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder ?? label}
              accessibilityLabel={searchPlaceholder ?? label}
              keyboardType={keyboardType}
              autoFocus
              style={[styles.searchInput, { color: theme.text, borderColor: theme.border }]}
              testID={testID ? `${testID}-search` : undefined}
            />
            {filtered.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                {emptyLabel ?? ''}
              </ThemedText>
            ) : (
              <ScrollView
                style={styles.list}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="none"
              >
                {filtered.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <Pressable
                      key={String(option.value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => select(option)}
                      testID={option.testID}
                      style={({ pressed }) => [
                        styles.option,
                        isSelected && { backgroundColor: theme.backgroundSelected },
                        pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText type="default">{option.label}</ThemedText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  label: {
    flex: 1,
  },
  field: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    // Shrinks to the room left above the keyboard; the list scrolls inside.
    flexShrink: 1,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  option: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.small,
  },
  pressed: {
    opacity: 0.6,
  },
  emptyText: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
});
