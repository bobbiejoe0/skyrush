export interface BoardEntry {
  id: number;
  name: string;
  score: number;
  aim: number;
  trivia: number;
  accuracy: number;
  correct: number;
  bestCombo: number;
  tiebreakMs: number | null;
  createdAt: number;
}

/** Higher score first; equal scores are split by sudden-death time (lower wins), then by who scored first. */
export function compareEntries(a: BoardEntry, b: BoardEntry): number {
  if (b.score !== a.score) return b.score - a.score;
  const at = a.tiebreakMs ?? Number.POSITIVE_INFINITY;
  const bt = b.tiebreakMs ?? Number.POSITIVE_INFINITY;
  if (at !== bt) return at - bt;
  return a.createdAt - b.createdAt;
}

export function rank(entries: BoardEntry[]): BoardEntry[] {
  return [...entries].sort(compareEntries);
}

/**
 * Entries tied for first place that still need a sudden-death duel.
 * Returns [] when the top spot is already decided.
 */
export function unresolvedTopTie(entries: BoardEntry[]): BoardEntry[] {
  if (entries.length < 2) return [];
  const sorted = rank(entries);
  const top = sorted[0].score;
  const tied = sorted.filter((e) => e.score === top);
  if (tied.length < 2) return [];
  const times = tied.map((e) => e.tiebreakMs);
  if (times.every((t) => t !== null)) {
    const best = Math.min(...(times as number[]));
    const leaders = tied.filter((e) => e.tiebreakMs === best);
    return leaders.length > 1 ? leaders : [];
  }
  return tied;
}

export interface EventState {
  code: string;
  name: string;
  status: 'open' | 'closed' | 'sudden_death';
  reveal: boolean;
  resetAt: number;
  players: number;
  board: BoardEntry[];
  duel: BoardEntry[]; // entries in the current sudden-death duel
  winner: BoardEntry | null; // only while reveal is on
  serverTime: number;
}
