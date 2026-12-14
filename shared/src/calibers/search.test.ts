import { describe, expect, it } from 'vitest';

import { CALIBER_PRESET_NAMES } from './presets';
import { searchCalibers } from './search';

const ALL = CALIBER_PRESET_NAMES;

describe('searchCalibers', () => {
  it('returns every option, in order, for a blank query', () => {
    expect(searchCalibers(ALL, '')).toEqual([...ALL]);
    expect(searchCalibers(ALL, '   ')).toEqual([...ALL]);
  });

  it.each(['9x19', '9X19', '9 x 19', '9×19', '9x19mm', '9x19 MM'])(
    'finds 9×19 mm first for %j',
    (query) => {
      expect(searchCalibers(ALL, query)[0]).toBe('9×19 mm');
    },
  );

  it.each(['9mm', '9 mm luger', '9mm Para', '9mm NATO'])(
    'finds 9×19 mm first by alias for %j',
    (query) => {
      expect(searchCalibers(ALL, query)[0]).toBe('9×19 mm');
    },
  );

  it('ranks name prefixes before matches inside a name', () => {
    const result = searchCalibers(ALL, '9');
    const prefix = ['9×18 mm Makarov', '9×19 mm', '9×21 mm', '9.3×62 mm'].filter((name) =>
      ALL.includes(name),
    );
    expect(result.slice(0, prefix.length).sort()).toEqual([...prefix].sort());
    expect(result.indexOf('7.62×39 mm')).toBeGreaterThan(prefix.length - 1);
  });

  it('keeps the caller order within a tier', () => {
    const names = ['9×21 mm', '.22 LR', '9×19 mm'];
    expect(searchCalibers(names, '9x')).toEqual(['9×21 mm', '9×19 mm']);
    expect(searchCalibers([...names].reverse(), '9x')).toEqual(['9×19 mm', '9×21 mm']);
  });

  it('ranks exact, name prefix, alias prefix, name substring, alias substring', () => {
    // '9mm' is an exact alias of 9×19 and an alias prefix of 9×18 ('9mmmakarov').
    expect(searchCalibers(['9×18 mm Makarov', '9×19 mm'], '9mm')).toEqual([
      '9×19 mm',
      '9×18 mm Makarov',
    ]);
    // 'luger': alias substring only ('9mmluger', '7.65luger').
    expect(searchCalibers(['.22 LR', '9×19 mm'], 'luger')).toEqual(['9×19 mm']);
    // A name substring outranks an alias substring.
    expect(searchCalibers(['9×19 mm', '7.65×21 mm Parabellum'], 'para')).toEqual([
      '7.65×21 mm Parabellum',
      '9×19 mm',
    ]);
    // A name prefix outranks an alias prefix: '7.65' starts the name of
    // 7.65×21 but only an alias ('7.65browning') of .32 ACP.
    expect(searchCalibers(['.32 ACP', '7.65×21 mm Parabellum'], '7.65')).toEqual([
      '7.65×21 mm Parabellum',
      '.32 ACP',
    ]);
    // An alias prefix outranks a name substring: '9mm' starts an alias of
    // .380 ACP ('9mmshort') and sits inside the name key '7.62x39mm'.
    expect(searchCalibers(['7.62×39 mm', '.380 ACP'], '9mm')).toEqual(['.380 ACP', '7.62×39 mm']);
  });

  it('folds case, spacing, a decimal comma and the leading dot', () => {
    expect(searchCalibers(ALL, '.22 lr')[0]).toBe('.22 LR');
    expect(searchCalibers(ALL, '22LR')[0]).toBe('.22 LR');
    expect(searchCalibers(ALL, '4,5')[0]).toBe('4.5 mm');
  });

  it('matches a legacy value by its own spelling', () => {
    expect(searchCalibers(['9×19 mm', 'Old 7mm'], 'old')).toEqual(['Old 7mm']);
  });

  it('returns nothing when nothing matches', () => {
    expect(searchCalibers(ALL, 'zzz')).toEqual([]);
  });
});
