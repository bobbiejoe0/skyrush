// Game rules shared by the browser game and the Pages Functions API.
// Keeping them in one module means the server validates exactly what the client plays.

export const ROUND = {
  countdownMs: 3000,
  aimMs: 40_000,
  triviaMs: 20_000,
  totalMs: 60_000,
} as const;

export type TargetKind = 'puff' | 'drone' | 'gust' | 'storm';

export const TARGETS: Record<TargetKind, { base: number; label: string }> = {
  puff: { base: 100, label: 'Cloud puff' },
  drone: { base: 150, label: 'Scout drone' },
  gust: { base: 300, label: 'Golden gust' },
  storm: { base: -150, label: 'Storm cell (avoid!)' },
};

export const MAX_COMBO_STEPS = 15;

/** Combo multiplier: x1.0 at 0 streak, +0.2 per consecutive hit, capped at x4.0. */
export function comboMultiplier(streak: number): number {
  const s = Math.max(0, Math.min(MAX_COMBO_STEPS, Math.floor(streak)));
  return 1 + s * 0.2;
}

/**
 * Points for hitting a target.
 * precision: 0 (edge) .. 1 (dead centre). Centre hits are worth up to +50%.
 * Storm cells always cost their flat penalty and break the combo.
 */
export function hitPoints(kind: TargetKind, precision: number, streak: number): number {
  const t = TARGETS[kind];
  if (kind === 'storm') return t.base;
  const p = Math.max(0, Math.min(1, precision));
  return Math.round(t.base * (1 + 0.5 * p) * comboMultiplier(streak));
}

export const TRIVIA = {
  correctBase: 200,
  speedBonusMax: 150, // decays to 0 over speedWindowMs
  speedWindowMs: 3000,
  streakBonus: 25,
  streakCap: 10,
  wrongPenalty: -50,
} as const;

export function triviaPoints(correct: boolean, answerMs: number, streak: number): number {
  if (!correct) return TRIVIA.wrongPenalty;
  const speed = Math.max(0, 1 - answerMs / TRIVIA.speedWindowMs) * TRIVIA.speedBonusMax;
  return Math.round(TRIVIA.correctBase + speed + Math.min(streak, TRIVIA.streakCap) * TRIVIA.streakBonus);
}

// Plausibility ceilings used by the server to reject forged submissions.
export const LIMITS = {
  maxAim: 75_000,
  maxTrivia: 20_000,
  minTrivia: -2_000,
  minAim: -10_000,
  maxCorrect: 40,
  /** A full run cannot finish faster than this after the server issued its run id. */
  minRunMs: ROUND.totalMs - 3_000,
  /** Run ids expire after this long (covers countdown, name entry, slow networks). */
  maxRunAgeMs: 15 * 60_000,
  duelTargets: 5,
  duelMinMs: 5 * 120, // 5 targets x 120 ms: faster than humanly possible
  duelMaxMs: 60_000,
} as const;

export interface ScoreBreakdown {
  aim: number;
  trivia: number;
  accuracy: number; // 0..1
  correct: number;
  bestCombo: number;
}

export interface ScoreSubmission extends ScoreBreakdown {
  runId: string;
  name: string;
}

export function validateBreakdown(s: ScoreBreakdown): string | null {
  const ints = [s.aim, s.trivia, s.correct, s.bestCombo];
  if (ints.some((n) => !Number.isInteger(n))) return 'Score fields must be integers';
  if (s.aim < LIMITS.minAim || s.aim > LIMITS.maxAim) return 'Aim score out of range';
  if (s.trivia < LIMITS.minTrivia || s.trivia > LIMITS.maxTrivia) return 'Trivia score out of range';
  if (s.correct < 0 || s.correct > LIMITS.maxCorrect) return 'Correct answers out of range';
  if (s.bestCombo < 0 || s.bestCombo > 500) return 'Combo out of range';
  if (typeof s.accuracy !== 'number' || !(s.accuracy >= 0 && s.accuracy <= 1)) return 'Accuracy out of range';
  const maxTriviaForCorrect =
    s.correct * (TRIVIA.correctBase + TRIVIA.speedBonusMax + TRIVIA.streakCap * TRIVIA.streakBonus);
  if (s.trivia > maxTriviaForCorrect) return 'Trivia score inconsistent with answers';
  return null;
}

export function totalScore(aim: number, trivia: number): number {
  return Math.max(0, aim + trivia);
}
