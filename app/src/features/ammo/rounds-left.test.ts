import { LOW_STOCK_SHARE, roundsLeft } from './rounds-left';

describe('roundsLeft', () => {
  it('is null when the quantity is blank, however much was fired', () => {
    expect(roundsLeft(null, 0)).toBeNull();
    expect(roundsLeft(null, 120)).toBeNull();
  });

  it('is the quantity minus rounds fired', () => {
    expect(roundsLeft(500, 120)).toEqual({ remaining: 380, level: 'ok' });
    expect(roundsLeft(500, 0)).toEqual({ remaining: 500, level: 'ok' });
  });

  it('runs low at a tenth of the quantity, not above it', () => {
    expect(LOW_STOCK_SHARE).toBe(0.1);
    expect(roundsLeft(50, 44)).toEqual({ remaining: 6, level: 'ok' });
    expect(roundsLeft(50, 45)).toEqual({ remaining: 5, level: 'low' });
    expect(roundsLeft(50, 49)).toEqual({ remaining: 1, level: 'low' });
    expect(roundsLeft(1000, 899)).toEqual({ remaining: 101, level: 'ok' });
    expect(roundsLeft(1000, 900)).toEqual({ remaining: 100, level: 'low' });
  });

  it('is out when nothing is left', () => {
    expect(roundsLeft(50, 50)).toEqual({ remaining: 0, level: 'out' });
    expect(roundsLeft(0, 0)).toEqual({ remaining: 0, level: 'out' });
  });

  it('goes negative, and out, when more were fired than the quantity', () => {
    expect(roundsLeft(50, 70)).toEqual({ remaining: -20, level: 'out' });
  });
});
