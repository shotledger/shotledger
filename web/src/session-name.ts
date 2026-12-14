// The web's binding of the session-name helpers (#975), as the phone's
// `use-session-name.ts`: an unnamed session reads in the page's language.
import type { TFunction } from 'i18next';

import { localDayOf } from '@shotledger/shared/src/dates';
import {
  type NamedSession,
  sessionDisplayName,
  sessionRowTitle,
} from '../../app/src/features/sessions/session-row-format';
import { showDate } from './dates';

/** The full name: typed, or `<type> — <date>`. */
export function sessionName(session: NamedSession, t: TFunction): string {
  return sessionDisplayName(session, t, showDate);
}

/** The name for a line or column that prints the date beside it. */
export function sessionRowName(session: NamedSession, t: TFunction): string {
  return sessionRowTitle(session, t, [showDate(session.startedAt), localDayOf(session.startedAt)]);
}
