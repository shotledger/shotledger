// The phone's binding of the session-name helpers to the app language and
// date format (#975): an unnamed session reads in the language shown now.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { localDayOf } from '@/features/dates/local-day';
import { useDateFormat } from '@/features/dates/use-date-format';

import { type NamedSession, sessionDisplayName, sessionRowTitle } from './session-row-format';

/** The full name: typed, or `<type> — <date>`. */
export function useSessionName(): (session: NamedSession) => string {
  const { t } = useTranslation();
  const dates = useDateFormat();
  return useCallback((session) => sessionDisplayName(session, t, dates.date), [t, dates]);
}

/** The name for a line that prints the date beside it: no date twice. */
export function useSessionRowTitle(): (session: NamedSession) => string {
  const { t } = useTranslation();
  const dates = useDateFormat();
  return useCallback(
    (session) =>
      sessionRowTitle(session, t, [dates.date(session.startedAt), localDayOf(session.startedAt)]),
    [t, dates],
  );
}
