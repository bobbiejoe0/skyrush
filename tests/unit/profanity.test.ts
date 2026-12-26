import { describe, expect, it } from 'vitest';
import { checkName, isProfane } from '../../shared/profanity';

describe('profanity filter', () => {
  it.each(['fuck', 'FuCk3r', 'f u c k', 'sh1t', 'b1tch', 'fuuuuck', 'a$$hole', 'xXsh!tXx', 'ass', 'nazi99', 'fuuuuuuck'])('blocks %s', (n) => {
    expect(isProfane(n)).toBe(true);
  });
  it.each(['Testimony', 'Classic', 'Grape', 'Cumulus', 'Peacock', 'Hancock', 'Scunthorpe', 'SkyAce', 'Analyst', 'Essex', 'Glasshopper', 'Passion', 'Bob', 'Connor', 'Brooke'])(
    'allows %s',
    (n) => {
      expect(isProfane(n)).toBe(false);
    },
  );
});

describe('checkName', () => {
  it('trims and accepts valid names', () => {
    expect(checkName('  Ace  Pilot ')).toEqual({ ok: true, name: 'Ace Pilot' });
  });
  it('enforces length, charset and at least one letter', () => {
    expect(checkName('a').ok).toBe(false);
    expect(checkName('abcdefghijklmnopq').ok).toBe(false);
    expect(checkName('<script>').ok).toBe(false);
    expect(checkName('12345').ok).toBe(false);
    expect(checkName(42).ok).toBe(false);
  });
  it('gives a friendly reason for blocked names', () => {
    const r = checkName('sh1thead');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/booth-friendly/);
  });
});
