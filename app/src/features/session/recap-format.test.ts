import type { TFunction } from 'i18next';
import type { SessionRecap } from '@shotledger/shared/src/session-entry/recap';

import en from '@/i18n/en.json';

import { recapText } from './recap-format';

// A t() over the real English strings, with {{…}} and _one/_other plurals.
const t = ((key: string, options: Record<string, unknown> = {}) => {
  const [section, name] = key.split('.') as [keyof typeof en, string];
  const strings = en[section] as Record<string, string>;
  const count = options.count as number | undefined;
  const text =
    count === undefined ? strings[name] : strings[`${name}_${count === 1 ? 'one' : 'other'}`];
  return text!.replace(/\{\{(\w+)\}\}/g, (_m, field: string) => String(options[field]));
}) as unknown as TFunction;

const recap = (extra: Partial<SessionRecap> = {}): SessionRecap => ({
  totalTenths: 2840,
  decimalScoring: false,
  recent: { sessionCount: 5, meanTenths: 2804 },
  record: { sessionId: 'r', startedAt: '2026-09-14T10:00:00.000Z', totalTenths: 2910 },
  ...extra,
});

describe('recapText', () => {
  it('prints the figures and this session against each, signed', () => {
    const text = recapText(t, recap(), (iso) => iso.slice(0, 10));
    expect(text.title).toBe('Compared With Earlier');
    expect(text.recent).toEqual({
      label: 'Recent Average',
      detail: 'Last 5 sessions',
      value: '280.4',
      difference: 'This session +3.6',
    });
    expect(text.record).toEqual({
      label: 'Personal Record',
      detail: '2026-09-14',
      value: '291',
      difference: 'This session -7',
    });
    expect(text.basis).toMatch(/same discipline/);
  });

  it('marks a tie in an integer session with ± rather than a bare 0 (#1009)', () => {
    const tie = { sessionId: 'r', startedAt: '2026-09-14', totalTenths: 2840 };
    const text = recapText(t, recap({ record: tie }), (iso) => iso);
    expect(text.record.difference).toBe('This session ±0');
  });

  it('keeps a decimal session in decimals, and says one session in the singular', () => {
    const text = recapText(
      t,
      recap({
        decimalScoring: true,
        totalTenths: 2905,
        recent: { sessionCount: 1, meanTenths: 2905 },
        record: { sessionId: 'r', startedAt: '2026-09-14', totalTenths: 2905 },
      }),
      (iso) => iso,
    );
    expect(text.recent.detail).toBe('Last session');
    expect(text.recent.difference).toBe('This session ±0.0');
    expect(text.record.value).toBe('290.5');
    expect(text.record.difference).toBe('This session ±0.0');
  });
});
