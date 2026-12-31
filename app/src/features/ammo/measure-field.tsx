import { useTranslation } from 'react-i18next';

import { FieldError } from '@/components/field-error';
import { TextField } from '@/components/text-field';

import { isMeasureText } from './quantity';

interface MeasureFieldProps {
  accessibilityLabel: string;
  value: string;
  onChangeText: (text: string) => void;
  testID?: string;
}

/** A measured value on a lot; unreadable text is shown as an error, not dropped (#1004). */
export function MeasureField({ value, testID, ...rest }: MeasureFieldProps) {
  const { t } = useTranslation();
  const ok = isMeasureText(value);
  return (
    <>
      <TextField
        {...rest}
        value={value}
        placeholder={t('formsA.optional')}
        keyboardType="decimal-pad"
        invalid={!ok}
        testID={testID}
      />
      <FieldError message={ok ? null : t('ammo.measureInvalid')} />
    </>
  );
}
