import i18n from '@/i18n';

import {
  formatGroupAndClassWords,
  formatInnerTens,
  rowShowsType,
  sessionDisplayName,
  sessionRowTitle,
  typeShownBesideTags,
  withoutDateSuffix,
} from './session-row-format';

// #975: an unnamed session is stored with an empty name and reads in the
// language shown now. The date formatter is injected, so these do not
// depend on the runtime's locale data.
describe('unnamed sessions follow the language', () => {
  const unnamed = { name: '', type: 'training', startedAt: '2026-12-13T10:00:00.000Z' } as const;
  const svDate = () => '13 dec 2026';
  const enDate = () => 'Dec 13, 2026';
  afterAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('reads as type and date in the current language', async () => {
    await i18n.changeLanguage('sv');
    expect(sessionDisplayName(unnamed, i18n.t.bind(i18n), svDate)).toBe('Träning — 13 dec 2026');
    expect(sessionDisplayName({ ...unnamed, type: 'competition' }, i18n.t.bind(i18n), svDate)).toBe(
      'Tävling — 13 dec 2026',
    );
    await i18n.changeLanguage('en');
    expect(sessionDisplayName(unnamed, i18n.t.bind(i18n), enDate)).toBe('Training — Dec 13, 2026');
  });

  it('keeps a typed name as typed, trimmed, in every language', async () => {
    await i18n.changeLanguage('sv');
    const named = { ...unnamed, name: '  KM Precision  ' };
    expect(sessionDisplayName(named, i18n.t.bind(i18n), svDate)).toBe('KM Precision');
    expect(sessionDisplayName({ ...unnamed, name: '   ' }, i18n.t.bind(i18n), svDate)).toBe(
      'Träning — 13 dec 2026',
    );
  });

  it('titles a row with the type alone, and a typed name without its date', async () => {
    await i18n.changeLanguage('sv');
    const t = i18n.t.bind(i18n);
    expect(sessionRowTitle(unnamed, t, ['13 dec 2026'])).toBe('Träning');
    expect(
      sessionRowTitle({ ...unnamed, name: 'Training — Dec 13, 2026' }, t, ['Dec 13, 2026']),
    ).toBe('Training');
    expect(sessionRowTitle({ ...unnamed, name: 'KM' }, t, ['13 dec 2026'])).toBe('KM');
  });

  it('prints the type beside the title only when the title is a typed name', () => {
    expect(rowShowsType(unnamed, [])).toBe(false);
    expect(rowShowsType({ ...unnamed, name: 'KM' }, [])).toBe(true);
    expect(rowShowsType({ ...unnamed, name: 'KM' }, ['Träning'])).toBe(false);
  });
});

describe('withoutDateSuffix', () => {
  it('drops the date a generated name ends with', () => {
    expect(withoutDateSuffix('Training — Oct 14, 2026', ['Oct 14, 2026'])).toBe('Training');
    expect(withoutDateSuffix('Precision — 2026-09-23', ['23 Sep 2026', '2026-09-23'])).toBe(
      'Precision',
    );
  });

  it('keeps a name the shooter typed', () => {
    expect(withoutDateSuffix('KM Precision C', ['Oct 8, 2026'])).toBe('KM Precision C');
    expect(withoutDateSuffix('Club — evening', ['Oct 8, 2026'])).toBe('Club — evening');
    expect(withoutDateSuffix('Training — Oct 1, 2026', ['Oct 2, 2026'])).toBe(
      'Training — Oct 1, 2026',
    );
  });
});

describe('typeShownBesideTags', () => {
  it('hides the type when a tag says the same, in any UI language and case', () => {
    expect(typeShownBesideTags('training', ['Träning'])).toBe(false);
    expect(typeShownBesideTags('training', ['training'])).toBe(false);
    expect(typeShownBesideTags('competition', ['KM', 'Tävling'])).toBe(false);
  });

  it('shows it otherwise', () => {
    expect(typeShownBesideTags('training', [])).toBe(true);
    expect(typeShownBesideTags('competition', ['Träning'])).toBe(true);
  });
});

describe('formatInnerTens', () => {
  it('always prints the count, 0X included', () => {
    expect(formatInnerTens(0)).toBe('0X');
    expect(formatInnerTens(3)).toBe('3X');
  });
});

describe('formatGroupAndClassWords', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });
  const t = i18n.t.bind(i18n);

  it('spells out the weapon group and class', () => {
    expect(formatGroupAndClassWords(t, 'spsf:C', '2')).toBe('Weapon group C, class 2');
    expect(formatGroupAndClassWords(t, 'spsf:A-opt', null)).toBe('Weapon group A Opt');
    expect(formatGroupAndClassWords(t, null, 'Dam1')).toBe('Class Dam 1');
    expect(formatGroupAndClassWords(t, 'generic:airgun', null)).toBe('Air gun');
    expect(formatGroupAndClassWords(t, null, null)).toBeNull();
  });

  it('in Swedish too', async () => {
    await i18n.changeLanguage('sv');
    expect(formatGroupAndClassWords(i18n.t.bind(i18n), 'spsf:C', '2')).toBe(
      'Vapengrupp C, klass 2',
    );
    await i18n.changeLanguage('en');
  });
});
