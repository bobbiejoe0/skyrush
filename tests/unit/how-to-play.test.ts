import { describe, expect, it } from 'vitest';
import { shouldShowHowToPlay } from '../../src/ui/how-to-play';

describe('how to play first-visit prompt', () => {
  it('shows once and remembers the visit', () => {
    const values = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });

    expect(shouldShowHowToPlay(storage)).toBe(true);
    expect(shouldShowHowToPlay(storage)).toBe(false);
  });

  it('shows the instructions if storage is unavailable', () => {
    expect(shouldShowHowToPlay(() => {
      throw new Error('Storage unavailable');
    })).toBe(true);
  });
});