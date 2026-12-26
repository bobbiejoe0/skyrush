import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../../src/game/questions';
import { mulberry32, shuffle } from '../../src/rng';

describe('trivia bank', () => {
  it('has enough questions that a 20s round never repeats', () => {
    // fastest realistic answer ~0.6s -> ~33 questions in 20s
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(40);
  });
  it('every question has 4 distinct options and a valid answer', () => {
    for (const q of QUESTIONS) {
      expect(new Set(q.o).size).toBe(4);
      expect(q.a).toBeGreaterThanOrEqual(0);
      expect(q.a).toBeLessThan(4);
      expect(q.q.length).toBeLessThanOrEqual(80); // readable on a phone at a glance
    }
  });
  it('has no duplicate questions', () => {
    expect(new Set(QUESTIONS.map((q) => q.q)).size).toBe(QUESTIONS.length);
  });
});

describe('seeded rng', () => {
  it('is deterministic for a seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('shuffle keeps every item', () => {
    const s = shuffle([1, 2, 3, 4, 5, 6], mulberry32(1));
    expect([...s].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
