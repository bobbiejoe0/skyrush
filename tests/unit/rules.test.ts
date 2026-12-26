import { describe, expect, it } from 'vitest';
import { comboMultiplier, hitPoints, LIMITS, ROUND, totalScore, triviaPoints, validateBreakdown } from '../../shared/rules';

describe('round timing', () => {
  it('is a 60 second game: 40s aim + 20s trivia', () => {
    expect(ROUND.aimMs + ROUND.triviaMs).toBe(60_000);
    expect(ROUND.totalMs).toBe(60_000);
  });
});

describe('combo multiplier', () => {
  it('starts at x1 and caps at x4', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(5)).toBeCloseTo(2);
    expect(comboMultiplier(15)).toBeCloseTo(4);
    expect(comboMultiplier(99)).toBeCloseTo(4);
    expect(comboMultiplier(-3)).toBe(1);
  });
});

describe('hit points', () => {
  it('rewards precision with up to +50%', () => {
    expect(hitPoints('puff', 0, 0)).toBe(100);
    expect(hitPoints('puff', 1, 0)).toBe(150);
    expect(hitPoints('puff', 2, 0)).toBe(150); // clamped
  });
  it('applies combo multiplier and target value', () => {
    expect(hitPoints('drone', 0, 5)).toBe(300);
    expect(hitPoints('gust', 1, 15)).toBe(1800);
  });
  it('storm cells always cost a flat penalty', () => {
    expect(hitPoints('storm', 1, 10)).toBe(-150);
  });
});

describe('trivia points', () => {
  it('pays base + speed + streak for correct answers', () => {
    expect(triviaPoints(true, 0, 0)).toBe(350);
    expect(triviaPoints(true, 3000, 0)).toBe(200);
    expect(triviaPoints(true, 1500, 2)).toBe(200 + 75 + 50);
    expect(triviaPoints(true, 0, 50)).toBe(350 + 250); // streak capped at 10
  });
  it('penalises wrong answers', () => {
    expect(triviaPoints(false, 100, 5)).toBe(-50);
  });
});

describe('server-side validation', () => {
  const ok = { aim: 12_000, trivia: 2_400, accuracy: 0.82, correct: 8, bestCombo: 14 };
  it('accepts a plausible run', () => {
    expect(validateBreakdown(ok)).toBeNull();
  });
  it('rejects forged or impossible values', () => {
    expect(validateBreakdown({ ...ok, aim: LIMITS.maxAim + 1 })).toMatch(/Aim/);
    expect(validateBreakdown({ ...ok, accuracy: 1.5 })).toMatch(/Accuracy/);
    expect(validateBreakdown({ ...ok, aim: 1.5 })).toMatch(/integers/);
    expect(validateBreakdown({ ...ok, trivia: 5000, correct: 2 })).toMatch(/inconsistent/);
    expect(validateBreakdown({ ...ok, accuracy: Number.NaN })).toMatch(/Accuracy/);
  });
  it('never produces a negative total', () => {
    expect(totalScore(-500, -50)).toBe(0);
    expect(totalScore(1000, 250)).toBe(1250);
  });
});
