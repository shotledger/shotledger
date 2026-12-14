import { describe, expect, it } from 'vitest';

import { firearmCaliberNamesFromRows, lotCaliber, lotChoices, type LotChoice } from './ammo-lots';

const rows = (list: Record<string, unknown>[]) => new Map(list.map((row) => [String(row.id), row]));

const firearms = rows([
  { id: 'glock', caliber: '9×19 mm', deleted_at: null },
  { id: 'revolver', caliber: '.357 Magnum', deleted_at: null },
  { id: 'bare', caliber: null, deleted_at: null },
]);
const firearmCalibers = rows([
  { id: 'c2', firearm_id: 'revolver', caliber: '.38 Special', position: 1, deleted_at: null },
  { id: 'c1', firearm_id: 'revolver', caliber: '.357 Magnum', position: 0, deleted_at: null },
  { id: 'gone', firearm_id: 'revolver', caliber: '.44 Magnum', position: 2, deleted_at: 'x' },
]);
const tables = { firearms, firearm_calibers: firearmCalibers };

const lots: LotChoice[] = [
  { id: 'nine', label: 'S&B 124', caliber: '9×19 mm' },
  { id: 'spl', label: 'Wadcutter', caliber: '.38 Special' },
  { id: 'unknown', label: 'Mixed', caliber: null },
];

describe("the phone's firearmCaliberNames, on the synced rows", () => {
  it('lists the chambering, then the live added calibers by position, once each', () => {
    expect(firearmCaliberNamesFromRows(firearms, firearmCalibers, 'revolver')).toEqual([
      '.357 Magnum',
      '.38 Special',
    ]);
  });

  it('has nothing for no firearm or a firearm with no caliber', () => {
    expect(firearmCaliberNamesFromRows(firearms, firearmCalibers, null)).toEqual([]);
    expect(firearmCaliberNamesFromRows(firearms, firearmCalibers, 'bare')).toEqual([]);
    expect(firearmCaliberNamesFromRows(rows([{ id: 'x', caliber: ' ' }]), rows([]), 'x')).toEqual(
      [],
    );
  });

  it('reads a row with no deleted_at as live', () => {
    const added = rows([{ id: 'c', firearm_id: 'bare', caliber: '.22 LR', position: 0 }]);
    expect(firearmCaliberNamesFromRows(firearms, added, 'bare')).toEqual(['.22 LR']);
  });
});

describe('lotCaliber', () => {
  it("reads a lot row's caliber, or null when none is recorded", () => {
    expect(lotCaliber({ caliber: '9×19 mm' })).toBe('9×19 mm');
    expect(lotCaliber({ caliber: null })).toBeNull();
    expect(lotCaliber({})).toBeNull();
  });
});

describe('lotChoices', () => {
  it('offers a 9 mm pistol its own lots and counts the rest (#977)', () => {
    const { shown, otherCount } = lotChoices(lots, tables, 'glock', null, false);
    expect(shown.map((lot) => lot.id)).toEqual(['nine', 'unknown']);
    expect(otherCount).toBe(1);
  });

  it('shows every lot once asked, and with no firearm', () => {
    expect(lotChoices(lots, tables, 'glock', null, true)).toEqual({ shown: lots, otherCount: 0 });
    expect(lotChoices(lots, tables, null, null, false).shown).toEqual(lots);
  });

  it('keeps the lot already on the session', () => {
    expect(lotChoices(lots, tables, 'glock', 'spl', false).shown.map((lot) => lot.id)).toEqual([
      'nine',
      'spl',
      'unknown',
    ]);
  });
});
