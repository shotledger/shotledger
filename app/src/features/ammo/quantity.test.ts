import { REAL_MAX, REAL_MIN } from '@shotledger/shared';

import { isMeasureText, isQuantityText, parseMeasure, parseQuantity } from './quantity';

describe('parseQuantity', () => {
  it.each([
    ['500', 500],
    [' 50 ', 50],
    ['0', 0],
  ])('reads %j as %j', (text, expected) => {
    expect(parseQuantity(text)).toBe(expected);
  });

  it.each(['', '  ', '12.5', '-5', '1e3', '50 rounds', '99999999999999999999'])(
    'reads %j as no quantity',
    (text) => {
      expect(parseQuantity(text)).toBeNull();
    },
  );
});

describe('isQuantityText', () => {
  it.each(['', '  ', '0', '500', ' 50 '])('accepts %j', (text) => {
    expect(isQuantityText(text)).toBe(true);
  });

  it.each(['-5.5abc', '-5', '12.5', '1e3', '50 rounds', '99999999999999999999'])(
    'refuses %j',
    (text) => {
      expect(isQuantityText(text)).toBe(false);
    },
  );
});

describe('parseMeasure', () => {
  it.each([
    ['147', 147],
    [' 4.5 ', 4.5],
    ['0', 0],
    ['1e3', 1000],
    // Swedish number pads type a decimal comma (#1004).
    ['4,5', 4.5],
    [' 124,56 ', 124.56],
    [String(REAL_MAX), REAL_MAX],
    [String(REAL_MIN), REAL_MIN],
  ])('reads %j as %j', (text, expected) => {
    expect(parseMeasure(text)).toBe(expected);
  });

  // The server refuses a real column outside REAL_MIN..REAL_MAX, so the
  // screen stores none rather than a row that never syncs.
  it.each([
    '',
    '  ',
    'abc',
    '1,234.5',
    '4,5,6',
    'Infinity',
    '1e15',
    String(REAL_MAX + 1),
    String(REAL_MIN - 1),
  ])('reads %j as no value', (text) => {
    expect(parseMeasure(text)).toBeNull();
  });
});

describe('isMeasureText', () => {
  it.each(['', '  ', '0', '4.5', '4,5'])('accepts %j', (text) => {
    expect(isMeasureText(text)).toBe(true);
  });

  it.each(['abc', '4,5,6', '124 gr', '1e15'])('refuses %j', (text) => {
    expect(isMeasureText(text)).toBe(false);
  });
});
