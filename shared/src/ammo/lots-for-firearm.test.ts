import { describe, expect, it } from 'vitest';

import { lotsForFirearm } from './lots-for-firearm';

const lots = [
  { id: 'nine', caliber: '9×19 mm' },
  { id: 'spl', caliber: '.38 Special' },
  { id: 'mag', caliber: '.357 Magnum' },
  { id: 'blank', caliber: null },
  { id: 'empty', caliber: '  ' },
];

const ids = (result: { fitting: { id: string }[] }) => result.fitting.map((lot) => lot.id);

describe('lotsForFirearm', () => {
  it('offers a 9 mm pistol its own cartridge, not .38 Special (#977)', () => {
    const result = lotsForFirearm(lots, ['9×19 mm']);
    expect(ids(result)).toEqual(['nine', 'blank', 'empty']);
    expect(result.otherCount).toBe(2);
  });

  it('matches every cartridge the firearm lists, chambering and added ones', () => {
    expect(ids(lotsForFirearm(lots, ['.357 Magnum', '.38 Special']))).toEqual([
      'spl',
      'mag',
      'blank',
      'empty',
    ]);
  });

  it('matches across spellings of one cartridge', () => {
    expect(ids(lotsForFirearm([{ id: 'a', caliber: '9x19' }], ['9×19 mm']))).toEqual(['a']);
    expect(ids(lotsForFirearm([{ id: 'a', caliber: '.22lr' }], ['.22 LR']))).toEqual(['a']);
    // Not a preset: still compared on the folded key.
    expect(ids(lotsForFirearm([{ id: 'a', caliber: '6,5 Wildcat' }], ['6.5 wildcat']))).toEqual([
      'a',
    ]);
  });

  it('offers every lot when the firearm has no caliber to narrow by', () => {
    expect(lotsForFirearm(lots, [])).toEqual({ fitting: lots, otherCount: 0 });
    expect(lotsForFirearm(lots, ['', ' '])).toEqual({ fitting: lots, otherCount: 0 });
  });

  it('keeps the lot already chosen, even when it does not fit', () => {
    const result = lotsForFirearm(lots, ['9×19 mm'], 'spl');
    expect(ids(result)).toEqual(['nine', 'spl', 'blank', 'empty']);
    expect(result.otherCount).toBe(1);
  });

  it('returns a copy, never the input array', () => {
    const result = lotsForFirearm(lots, []);
    expect(result.fitting).not.toBe(lots);
  });
});
