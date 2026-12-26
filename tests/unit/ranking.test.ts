import { describe, expect, it } from 'vitest';
import { rank, unresolvedTopTie, type BoardEntry } from '../../shared/ranking';

let id = 0;
const e = (name: string, score: number, tiebreakMs: number | null = null, createdAt = ++id): BoardEntry => ({
  id: ++id,
  name,
  score,
  aim: score,
  trivia: 0,
  accuracy: 1,
  correct: 0,
  bestCombo: 0,
  tiebreakMs,
  createdAt,
});

describe('ranking', () => {
  it('sorts by score, then sudden-death time, then earliest', () => {
    const a = e('A', 100, null, 1);
    const b = e('B', 200, null, 2);
    const c = e('C', 100, 900, 3);
    const d = e('D', 100, null, 0);
    expect(rank([a, b, c, d]).map((x) => x.name)).toEqual(['B', 'C', 'D', 'A']);
  });
});

describe('unresolvedTopTie', () => {
  it('is empty when first place is clear', () => {
    expect(unresolvedTopTie([e('A', 300), e('B', 200)])).toEqual([]);
    expect(unresolvedTopTie([e('A', 300)])).toEqual([]);
  });
  it('returns all players tied on the top score', () => {
    const tie = unresolvedTopTie([e('A', 300), e('B', 300), e('C', 300), e('D', 100)]);
    expect(tie.map((x) => x.name).sort()).toEqual(['A', 'B', 'C']);
  });
  it('is resolved once every tied player has a distinct duel time', () => {
    expect(unresolvedTopTie([e('A', 300, 1500), e('B', 300, 1400)])).toEqual([]);
  });
  it('is still open if a duelist has not played', () => {
    expect(unresolvedTopTie([e('A', 300, 1500), e('B', 300, null)])).toHaveLength(2);
  });
  it('reports the leaders when the duel times are identical', () => {
    const t = unresolvedTopTie([e('A', 300, 1500), e('B', 300, 1500), e('C', 300, 1700)]);
    expect(t.map((x) => x.name).sort()).toEqual(['A', 'B']);
  });
});
