// Sky Rush API - Cloudflare Pages Function backed by D1.
// One catch-all route keeps the whole API in a single, readable file.

import { checkName } from '../../shared/profanity';
import { rank, unresolvedTopTie, type BoardEntry, type EventState } from '../../shared/ranking';
import { LIMITS, totalScore, validateBreakdown, type ScoreBreakdown } from '../../shared/rules';

interface Env {
  DB: D1Database;
}

type Ctx = EventContext<Env, string, unknown>;

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Z0-9]{3,8}$/;
const BOARD_LIMIT = 10;

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function randomString(len: number, alphabet = CODE_ALPHABET): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function body<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

interface EventRow {
  code: string;
  name: string;
  op_hash: string;
  status: EventState['status'];
  reset_at: number;
  reveal: number;
  sd_ids: string | null;
}

interface ScoreRow {
  id: number;
  name: string;
  score: number;
  aim: number;
  trivia: number;
  accuracy: number;
  correct: number;
  best_combo: number;
  tiebreak_ms: number | null;
  created_at: number;
}

function toEntry(r: ScoreRow): BoardEntry {
  return {
    id: r.id,
    name: r.name,
    score: r.score,
    aim: r.aim,
    trivia: r.trivia,
    accuracy: r.accuracy,
    correct: r.correct,
    bestCombo: r.best_combo,
    tiebreakMs: r.tiebreak_ms,
    createdAt: r.created_at,
  };
}

async function getEvent(db: D1Database, code: string): Promise<EventRow> {
  if (!CODE_RE.test(code)) throw new HttpError(400, 'Bad event code');
  const row = await db.prepare('SELECT * FROM events WHERE code = ?').bind(code).first<EventRow>();
  if (!row) throw new HttpError(404, 'Event not found');
  return row;
}

const SCORE_COLS = 'id, name, score, aim, trivia, accuracy, correct, best_combo, tiebreak_ms, created_at';
const BOARD_ORDER = 'score DESC, tiebreak_ms IS NULL, tiebreak_ms ASC, created_at ASC';

async function topEntries(db: D1Database, ev: EventRow, limit: number): Promise<BoardEntry[]> {
  const { results } = await db
    .prepare(
      `SELECT ${SCORE_COLS} FROM scores WHERE event_code = ? AND hidden = 0 AND created_at >= ?
       ORDER BY ${BOARD_ORDER} LIMIT ?`,
    )
    .bind(ev.code, ev.reset_at, limit)
    .all<ScoreRow>();
  return rank(results.map(toEntry));
}

async function duelEntries(db: D1Database, ev: EventRow): Promise<BoardEntry[]> {
  if (!ev.sd_ids) return [];
  const ids = (JSON.parse(ev.sd_ids) as number[]).filter(Number.isInteger).slice(0, 8);
  if (!ids.length) return [];
  const { results } = await db
    .prepare(`SELECT ${SCORE_COLS} FROM scores WHERE id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all<ScoreRow>();
  return rank(results.map(toEntry));
}

async function eventState(db: D1Database, ev: EventRow): Promise<EventState> {
  const [board, countRow, duel] = await Promise.all([
    topEntries(db, ev, BOARD_LIMIT),
    db
      .prepare('SELECT COUNT(*) AS n FROM scores WHERE event_code = ? AND hidden = 0 AND created_at >= ?')
      .bind(ev.code, ev.reset_at)
      .first<{ n: number }>(),
    ev.status === 'sudden_death' ? duelEntries(db, ev) : Promise.resolve([]),
  ]);
  return {
    code: ev.code,
    name: ev.name,
    status: ev.status,
    reveal: ev.reveal === 1,
    resetAt: ev.reset_at,
    players: countRow?.n ?? 0,
    board,
    duel,
    winner: ev.reveal === 1 ? (board[0] ?? null) : null,
    serverTime: Date.now(),
  };
}

async function requireOperator(request: Request, ev: EventRow): Promise<void> {
  const key = request.headers.get('x-op-key') ?? '';
  if (key.length < 8 || (await sha256(key)) !== ev.op_hash) throw new HttpError(401, 'Operator key required');
}

async function consumeRun(db: D1Database, ev: EventRow, runId: unknown, kind: 'main' | 'duel', minMs: number) {
  if (typeof runId !== 'string' || runId.length > 40) throw new HttpError(400, 'Missing run');
  const run = await db
    .prepare('SELECT * FROM runs WHERE id = ? AND event_code = ? AND kind = ?')
    .bind(runId, ev.code, kind)
    .first<{ started_at: number; used: number }>();
  if (!run) throw new HttpError(400, 'Unknown run');
  if (run.used) throw new HttpError(409, 'This run was already submitted');
  const age = Date.now() - run.started_at;
  if (age < minMs) throw new HttpError(400, 'Run finished impossibly fast');
  if (age > LIMITS.maxRunAgeMs) throw new HttpError(400, 'Run expired');
  const upd = await db.prepare('UPDATE runs SET used = 1 WHERE id = ? AND used = 0').bind(runId).run();
  if (!upd.meta.changes) throw new HttpError(409, 'This run was already submitted');
  return age;
}

async function handle(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx;
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const method = request.method;
  const db = env.DB;

  if (parts[0] === 'health') return json({ ok: true, time: Date.now() });

  // POST /api/events  -> create a new event (booth) and return its one-time operator key
  if (parts[0] === 'events' && parts.length === 1 && method === 'POST') {
    const b = await body<{ name?: string }>(request);
    const name = (typeof b.name === 'string' ? b.name : '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Sky Rush Event';
    const nameOk = checkName(name.slice(0, 14));
    if (!nameOk.ok && nameOk.reason === 'Pick a booth-friendly name') throw new HttpError(400, 'Pick a booth-friendly event name');
    const opKey = randomString(24, 'abcdefghijkmnopqrstuvwxyz23456789');
    for (let i = 0; i < 5; i++) {
      const code = randomString(5);
      const res = await db
        .prepare('INSERT OR IGNORE INTO events (code, name, op_hash, created_at) VALUES (?, ?, ?, ?)')
        .bind(code, name, await sha256(opKey), Date.now())
        .run();
      if (res.meta.changes) return json({ code, name, opKey }, 201);
    }
    throw new HttpError(500, 'Could not allocate an event code');
  }

  if (parts[0] !== 'events' || !parts[1]) throw new HttpError(404, 'Not found');
  const ev = await getEvent(db, parts[1].toUpperCase());
  const action = parts[2] ?? '';

  // GET /api/events/:code  -> public live state (leaderboard, status, duel, reveal)
  if (!action && method === 'GET') return json(await eventState(db, ev));

  // POST /api/events/:code/runs  -> start a run; the server clock is the source of truth for duration
  if (action === 'runs' && method === 'POST') {
    const b = await body<{ kind?: string }>(request);
    const kind = b.kind === 'duel' ? 'duel' : 'main';
    if (kind === 'main' && ev.status !== 'open') throw new HttpError(423, 'The event is not accepting new runs right now');
    if (kind === 'duel' && ev.status !== 'sudden_death') throw new HttpError(423, 'No sudden-death duel is running');
    const id = crypto.randomUUID();
    await db
      .prepare('INSERT INTO runs (id, event_code, kind, started_at) VALUES (?, ?, ?, ?)')
      .bind(id, ev.code, kind, Date.now())
      .run();
    return json({ runId: id, seed: crypto.getRandomValues(new Uint32Array(1))[0] }, 201);
  }

  // POST /api/events/:code/scores  -> submit a finished 60s run
  if (action === 'scores' && method === 'POST') {
    const b = await body<Partial<ScoreBreakdown> & { runId?: string; name?: string }>(request);
    const nameCheck = checkName(b.name);
    if (!nameCheck.ok) throw new HttpError(400, nameCheck.reason, { field: 'name' });
    const breakdown: ScoreBreakdown = {
      aim: Number(b.aim),
      trivia: Number(b.trivia),
      accuracy: Number(b.accuracy),
      correct: Number(b.correct),
      bestCombo: Number(b.bestCombo),
    };
    const invalid = validateBreakdown(breakdown);
    if (invalid) throw new HttpError(400, invalid);
    await consumeRun(db, ev, b.runId, 'main', LIMITS.minRunMs);
    const score = totalScore(breakdown.aim, breakdown.trivia);
    const now = Date.now();
    const ins = await db
      .prepare(
        `INSERT INTO scores (event_code, name, score, aim, trivia, accuracy, correct, best_combo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(ev.code, nameCheck.name, score, breakdown.aim, breakdown.trivia, breakdown.accuracy, breakdown.correct, breakdown.bestCombo, now)
      .run();
    const id = Number(ins.meta.last_row_id);
    const better = await db
      .prepare('SELECT COUNT(*) AS n FROM scores WHERE event_code = ? AND hidden = 0 AND created_at >= ? AND score > ?')
      .bind(ev.code, ev.reset_at, score)
      .first<{ n: number }>();
    const state = await eventState(db, ev);
    return json({ id, score, rank: (better?.n ?? 0) + 1, state }, 201);
  }

  // POST /api/events/:code/duel  -> record a sudden-death reaction time for a tied player
  if (action === 'duel' && method === 'POST') {
    if (ev.status !== 'sudden_death') throw new HttpError(423, 'No sudden-death duel is running');
    const b = await body<{ runId?: string; entryId?: number; ms?: number }>(request);
    const ids: number[] = ev.sd_ids ? JSON.parse(ev.sd_ids) : [];
    const entryId = Number(b.entryId);
    if (!ids.includes(entryId)) throw new HttpError(400, 'That player is not in the duel');
    const ms = Math.round(Number(b.ms));
    if (!Number.isFinite(ms) || ms < LIMITS.duelMinMs || ms > LIMITS.duelMaxMs) throw new HttpError(400, 'Duel time out of range');
    const age = await consumeRun(db, ev, b.runId, 'duel', LIMITS.duelMinMs);
    if (ms > age + 2000) throw new HttpError(400, 'Duel time longer than the run');
    const upd = await db
      .prepare('UPDATE scores SET tiebreak_ms = ? WHERE id = ? AND tiebreak_ms IS NULL')
      .bind(ms, entryId)
      .run();
    if (!upd.meta.changes) throw new HttpError(409, 'That player already played the duel');
    // When every duelist has a time and the tie is resolved, close the duel automatically.
    const duel = await duelEntries(db, ev);
    const done = duel.every((e) => e.tiebreakMs !== null);
    if (done) {
      const stillTied = unresolvedTopTie(duel);
      if (stillTied.length) {
        // Exact same time (very rare): clear the leaders' times so they replay.
        await db
          .prepare(`UPDATE scores SET tiebreak_ms = NULL WHERE id IN (${stillTied.map(() => '?').join(',')})`)
          .bind(...stillTied.map((e) => e.id))
          .run();
        await db.prepare('UPDATE events SET sd_ids = ? WHERE code = ?').bind(JSON.stringify(stillTied.map((e) => e.id)), ev.code).run();
      } else {
        await db.prepare("UPDATE events SET status = 'closed' WHERE code = ?").bind(ev.code).run();
      }
    }
    return json({ ok: true, state: await eventState(db, await getEvent(db, ev.code)) });
  }

  // POST /api/events/:code/op  -> booth operator controls (requires X-Op-Key)
  if (action === 'op' && method === 'POST') {
    await requireOperator(request, ev);
    const b = await body<{ action?: string; entryId?: number; name?: string }>(request);
    const run = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args).run();
    switch (b.action) {
      case 'verify':
        break;
      case 'open':
        await run("UPDATE events SET status = 'open', reveal = 0, sd_ids = NULL WHERE code = ?", ev.code);
        break;
      case 'close':
        await run("UPDATE events SET status = 'closed' WHERE code = ?", ev.code);
        break;
      case 'reset':
        // Soft reset: old scores are kept for the record but hidden from the board.
        await run("UPDATE events SET reset_at = ?, reveal = 0, sd_ids = NULL, status = 'open' WHERE code = ?", Date.now(), ev.code);
        break;
      case 'remove': {
        const id = Number(b.entryId);
        if (!Number.isInteger(id)) throw new HttpError(400, 'entryId required');
        await run('UPDATE scores SET hidden = 1 WHERE id = ? AND event_code = ?', id, ev.code);
        break;
      }
      case 'rename-event': {
        const name = (b.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!name) throw new HttpError(400, 'Name required');
        await run('UPDATE events SET name = ? WHERE code = ?', name, ev.code);
        break;
      }
      case 'sudden-death': {
        const top = await topEntries(db, ev, 50);
        const tied = unresolvedTopTie(top);
        if (tied.length < 2) throw new HttpError(409, 'There is no tie for first place');
        await run(
          `UPDATE scores SET tiebreak_ms = NULL WHERE id IN (${tied.map(() => '?').join(',')})`,
          ...tied.map((e) => e.id),
        );
        await run("UPDATE events SET status = 'sudden_death', reveal = 0, sd_ids = ? WHERE code = ?", JSON.stringify(tied.map((e) => e.id)), ev.code);
        break;
      }
      case 'reveal': {
        const top = await topEntries(db, ev, 50);
        if (!top.length) throw new HttpError(409, 'No scores yet');
        const tied = unresolvedTopTie(top);
        if (tied.length) throw new HttpError(409, 'First place is tied - run a sudden-death duel first', { tie: tied });
        await run("UPDATE events SET reveal = 1, status = 'closed' WHERE code = ?", ev.code);
        break;
      }
      case 'rehearse-tie': {
        // Staff training: two clearly labelled entries tie for first so the crew can rehearse
        // sudden death and the reveal before doors open. "Reset board" archives them.
        const top = await topEntries(db, ev, 1);
        const score = Math.max(1000, (top[0]?.score ?? 0) + 100);
        const now = Date.now();
        for (const [i, name] of ['Rehearsal A', 'Rehearsal B'].entries()) {
          await run(
            `INSERT INTO scores (event_code, name, score, aim, trivia, accuracy, correct, best_combo, created_at)
             VALUES (?, ?, ?, ?, 0, 0.9, 0, 10, ?)`,
            ev.code, name, score, score, now + i,
          );
        }
        await run("UPDATE events SET status = 'open', reveal = 0, sd_ids = NULL WHERE code = ?", ev.code);
        break;
      }
      case 'hide-reveal':
        await run('UPDATE events SET reveal = 0 WHERE code = ?', ev.code);
        break;
      default:
        throw new HttpError(400, 'Unknown operator action');
    }
    return json({ ok: true, state: await eventState(db, await getEvent(db, ev.code)) });
  }

  throw new HttpError(404, 'Not found');
}

export const onRequest: PagesFunction<Env> = async (ctx) => {
  try {
    return await handle(ctx);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message, ...err.extra }, err.status);
    console.error(err);
    return json({ error: 'Server error' }, 500);
  }
};
