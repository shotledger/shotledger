import { ThemedText } from '@/components/themed-text';

export interface FieldErrorProps {
  /** The message, or null to render nothing. */
  message: string | null;
  testID?: string;
}

/**
 * The inline message under an invalid field (#974). A screen reader announces
 * it as it appears, so a press that saved nothing never passes in silence.
 */
export function FieldError({ message, testID }: FieldErrorProps) {
  if (message === null) return null;
  return (
    <ThemedText
      type="small"
      themeColor="danger"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      testID={testID}
    >
      {message}
    </ThemedText>
  );
}
