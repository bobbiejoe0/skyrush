import { api, ApiError } from '../api';
import { sfx, unlockAudio } from '../audio';
import { AimRound, type AimStats } from '../game/aim';
import { QUESTIONS } from '../game/questions';
import { mulberry32, shuffle } from '../rng';
import { settings, storeGet, storeSet } from '../settings';
import type { Stage } from '../stage';
import { checkName, NAME_MAX } from '../../shared/profanity';
import type { EventState } from '../../shared/ranking';
import { comboMultiplier, ROUND, totalScore, triviaPoints, type ScoreBreakdown } from '../../shared/rules';
import { boardList } from './board';
import { shareCard } from './card';
import { clear, countUp, fmt, h, toast, wait } from './dom';

export interface GameContext {
  stage: Stage;
  ui: HTMLElement;
  code: string;
  eventName: string;
  kiosk: boolean;
  playUrl: string;
}

export interface GameResult extends ScoreBreakdown {
  score: number;
  ranked: boolean;
  submitted?: { id: number; rank: number; state: EventState };
}

function nextFrame(): Promise<number> {
  return new Promise((r) => requestAnimationFrame(r));
}

async function countdown(ui: HTMLElement) {
  const el = h('div', { class: 'countdown', 'aria-live': 'assertive' });
  ui.append(el);
  for (const n of ['3', '2', '1', 'GO!']) {
    el.textContent = n;
    el.classList.remove('pop');
    void el.offsetWidth; // restart CSS animation
    el.classList.add('pop');
    sfx.count(n === 'GO!');
    await wait(n === 'GO!' ? 450 : ROUND.countdownMs / 3);
  }
  el.remove();
}

function hud() {
  const score = h('div', { class: 'hud-score' }, '0');
  const combo = h('div', { class: 'hud-combo' });
  const phase = h('div', { class: 'hud-phase' }, 'AIM');
  const time = h('div', { class: 'hud-time' }, '40');
  const bar = h('div', { class: 'hud-bar-fill' });
  const el = h(
    'div',
    { class: 'hud' },
    h('div', { class: 'hud-left' }, phase, score),
    h('div', { class: 'hud-right' }, combo, time),
    h('div', { class: 'hud-bar' }, bar),
  );
  return { el, score, combo, phase, time, bar };
}

async function aimPhase(ctx: GameContext, rand: () => number, H: ReturnType<typeof hud>): Promise<AimStats> {
  let lastStreak = 0;
  const round = new AimRound(rand, (s, ev) => {
    H.score.textContent = fmt(s.score);
    if (s.streak >= 2) {
      H.combo.textContent = `x${comboMultiplier(s.streak).toFixed(1)}  ·  ${s.streak} streak`;
      H.combo.classList.add('on');
    } else H.combo.classList.remove('on');
    if (ev === 'storm' || (ev === 'miss' && lastStreak >= 3)) {
      H.el.classList.remove('hurt');
      void H.el.offsetWidth;
      H.el.classList.add('hurt');
    }
    lastStreak = s.streak;
  });
  ctx.stage.setScene(round);
  let lastSec = -1;
  while (!round.done) {
    await nextFrame();
    const left = Math.max(0, ROUND.aimMs / 1000 - round.elapsed);
    const sec = Math.ceil(left);
    if (sec !== lastSec) {
      H.time.textContent = String(sec);
      if (sec <= 5 && sec > 0) sfx.tick();
      H.time.classList.toggle('urgent', sec <= 5);
      lastSec = sec;
    }
    H.bar.style.transform = `scaleX(${left / (ROUND.aimMs / 1000)})`;
  }
  await wait(400);
  ctx.stage.setScene(null);
  return round.stats;
}

interface TriviaStats {
  points: number;
  correct: number;
  answered: number;
  bestStreak: number;
}

async function triviaPhase(ctx: GameContext, rand: () => number, H: ReturnType<typeof hud>, base: number): Promise<TriviaStats> {
  const stats: TriviaStats = { points: 0, correct: 0, answered: 0, bestStreak: 0 };
  let streak = 0;
  const order = shuffle(QUESTIONS, rand);
  const panel = h('div', { class: 'trivia', role: 'group', 'aria-label': 'Lightning round question' });
  ctx.ui.append(panel);
  H.phase.textContent = 'LIGHTNING';
  H.combo.classList.remove('on');
  const start = performance.now();
  const end = start + ROUND.triviaMs;
  let qi = 0;
  let lastSec = -1;
  let finished = false;

  const timer = (async () => {
    while (performance.now() < end) {
      await nextFrame();
      const left = Math.max(0, (end - performance.now()) / 1000);
      const sec = Math.ceil(left);
      if (sec !== lastSec) {
        H.time.textContent = String(sec);
        H.time.classList.toggle('urgent', sec <= 5);
        if (sec <= 5 && sec > 0) sfx.tick();
        lastSec = sec;
      }
      H.bar.style.transform = `scaleX(${left / (ROUND.triviaMs / 1000)})`;
    }
    finished = true;
  })();

  while (!finished) {
    const q = order[qi++ % order.length];
    const opts = shuffle(q.o.map((text, i) => ({ text, ok: i === q.a })), rand);
    const shownAt = performance.now();
    const answer = await new Promise<number | null>((resolve) => {
      const finish = (v: number | null) => {
        clearInterval(poll);
        window.removeEventListener('keydown', onKey);
        resolve(v);
      };
      const onKey = (e: KeyboardEvent) => {
        const raw = 'abcd1234'.indexOf(e.key.toLowerCase());
        if (raw >= 0) finish(raw % 4);
      };
      const poll = setInterval(() => finished && finish(null), 50);
      window.addEventListener('keydown', onKey);
      clear(panel).append(
        h('div', { class: 'trivia-q' }, q.q),
        h(
          'div',
          { class: 'trivia-opts' },
          ...opts.map((o, i) =>
            h('button', { class: 'trivia-opt', 'data-ok': o.ok ? '1' : '0', onclick: () => finish(i) }, h('span', { class: 'key' }, 'ABCD'[i]), o.text),
          ),
        ),
      );
    });
    if (answer === null) break;
    const ok = opts[answer].ok;
    const ms = performance.now() - shownAt;
    const pts = triviaPoints(ok, ms, streak);
    stats.answered++;
    stats.points += pts;
    if (ok) {
      stats.correct++;
      streak++;
      stats.bestStreak = Math.max(stats.bestStreak, streak);
      sfx.correct();
    } else {
      streak = 0;
      sfx.wrong();
    }
    H.score.textContent = fmt(base + stats.points);
    if (streak >= 2) {
      H.combo.textContent = `${streak} in a row`;
      H.combo.classList.add('on');
    } else H.combo.classList.remove('on');
    const buttons = panel.querySelectorAll<HTMLButtonElement>('.trivia-opt');
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (b.dataset.ok === '1') b.classList.add('right');
      else if (i === answer) b.classList.add('wrong');
    });
    panel.append(h('div', { class: `trivia-pts ${ok ? 'ok' : 'bad'}` }, ok ? `+${pts}` : `${pts}`));
    await wait(ok ? 280 : 520);
  }
  await timer;
  panel.remove();
  return stats;
}

async function phaseCard(ui: HTMLElement, title: string, sub: string, ms: number) {
  const el = h('div', { class: 'phase-card' }, h('div', { class: 'phase-title' }, title), h('div', { class: 'phase-sub' }, sub));
  ui.append(el);
  sfx.phase();
  await wait(ms);
  el.remove();
}

/** Plays one full 60 second run and resolves once the player leaves the results screen. */
export async function playRun(ctx: GameContext, opts: { ranked: boolean }): Promise<GameResult | null> {
  unlockAudio();
  let runId = '';
  let seed = Math.floor(Math.random() * 2 ** 31);
  let ranked = opts.ranked;
  if (ranked) {
    try {
      const run = await api.startRun(ctx.code);
      runId = run.runId;
      seed = run.seed;
    } catch (err) {
      const e = err as ApiError;
      toast(e.status === 423 ? 'Event is paused - this is a practice run' : `${e.message} - practice run`, 'info');
      ranked = false;
    }
  }
  const rand = mulberry32(seed);
  clear(ctx.ui);
  document.body.classList.add('in-game');
  const H = hud();
  ctx.ui.append(H.el);
  await countdown(ctx.ui);
  const aim = await aimPhase(ctx, rand, H);
  await phaseCard(ctx.ui, 'LIGHTNING ROUND', '20 seconds. Answer fast. Streaks pay.', 1600);
  const trivia = await triviaPhase(ctx, rand, H, aim.score);
  H.el.remove();
  document.body.classList.remove('in-game');
  sfx.fanfare();

  const result: GameResult = {
    aim: aim.score,
    trivia: trivia.points,
    accuracy: aim.shots ? Math.round((aim.hits / aim.shots) * 1000) / 1000 : 0,
    correct: trivia.correct,
    bestCombo: aim.bestCombo,
    score: totalScore(aim.score, trivia.points),
    ranked,
  };
  return resultsScreen(ctx, result, runId);
}

function resultsScreen(ctx: GameContext, r: GameResult, runId: string): Promise<GameResult> {
  return new Promise((resolve) => {
    const total = h('div', { class: 'res-total' }, '0');
    const nameInput = h('input', {
      class: 'name-input',
      type: 'text',
      maxLength: NAME_MAX,
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: false,
      placeholder: 'Your name',
      'aria-label': 'Name for the leaderboard',
      value: ctx.kiosk ? '' : (storeGet('skyrush.name') ?? ''),
    });
    const nameErr = h('div', { class: 'name-err', role: 'alert' });
    const submitBtn = h('button', { class: 'btn primary', type: 'submit' }, 'Post my score');
    const after = h('div', { class: 'res-after' });
    let kioskTimer = 0;

    const done = () => {
      window.clearInterval(kioskTimer);
      resolve(r);
    };

    const showBoard = (rank: number, state: EventState, id: number) => {
      clear(after).append(
        h('div', { class: 'res-rank' }, h('span', {}, 'You placed'), h('strong', {}, `#${rank}`), h('span', {}, `of ${state.players}`)),
        boardList(state.board, { highlight: id }),
      );
      form.replaceWith(
        h(
          'div',
          { class: 'res-actions' },
          h('button', { class: 'btn', onclick: () => shareCard(cardData(rank, state.players)) }, 'Share my card'),
          h('button', { class: 'btn primary', onclick: done }, ctx.kiosk ? 'Next player' : 'Play again'),
        ),
      );
      if (ctx.kiosk) {
        let left = 25;
        const note = h('p', { class: 'muted small' }, `Returning to the big screen in ${left}s`);
        after.append(note);
        kioskTimer = window.setInterval(() => {
          left--;
          note.textContent = `Returning to the big screen in ${left}s`;
          if (left <= 0) done();
        }, 1000);
      }
    };

    const cardData = (rank?: number, players?: number) => ({
      name: (r.submitted ? nameInput.value.trim() : nameInput.value.trim()) || 'Sky Runner',
      score: r.score,
      rank,
      players,
      accuracy: r.accuracy,
      bestCombo: r.bestCombo,
      correct: r.correct,
      eventName: ctx.eventName,
      champion: false,
      url: ctx.playUrl,
    });

    const form = h(
      'form',
      {
        class: 'name-form',
        onsubmit: async (e: Event) => {
          e.preventDefault();
          const check = checkName(nameInput.value);
          if (!check.ok) {
            nameErr.textContent = check.reason;
            nameInput.focus();
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = 'Posting...';
          try {
            const res = await api.submitScore(ctx.code, { runId, name: check.name, aim: r.aim, trivia: r.trivia, accuracy: r.accuracy, correct: r.correct, bestCombo: r.bestCombo });
            if (!ctx.kiosk) storeSet('skyrush.name', check.name);
            r.submitted = res;
            showBoard(res.rank, res.state, res.id);
          } catch (err) {
            const e = err as ApiError;
            nameErr.textContent = e.message;
            submitBtn.disabled = false;
            submitBtn.textContent = e.status === 0 ? 'Retry' : 'Post my score';
          }
        },
      },
      h('label', { class: 'name-label' }, 'Name for the leaderboard'),
      h('div', { class: 'name-row' }, nameInput, submitBtn),
      nameErr,
    );
    nameInput.addEventListener('input', () => {
      nameInput.value = nameInput.value.replace(/[^A-Za-z0-9 ._-]/g, '');
      nameErr.textContent = '';
    });

    const practiceActions = h(
      'div',
      { class: 'res-actions' },
      h('button', { class: 'btn', onclick: () => shareCard(cardData()) }, 'Share my card'),
      h('button', { class: 'btn primary', onclick: done }, 'Back'),
    );

    clear(ctx.ui).append(
      h(
        'section',
        { class: 'panel results', 'aria-label': 'Results' },
        h('div', { class: 'eyebrow' }, r.ranked ? 'Run complete' : 'Practice run complete'),
        total,
        h('div', { class: 'res-label' }, 'points'),
        h(
          'div',
          { class: 'res-stats' },
          stat('Aim', fmt(r.aim)),
          stat('Trivia', fmt(r.trivia)),
          stat('Accuracy', `${Math.round(r.accuracy * 100)}%`),
          stat('Best streak', String(r.bestCombo)),
          stat('Answers right', String(r.correct)),
        ),
        r.ranked ? form : h('p', { class: 'muted' }, 'Practice runs are not posted to the leaderboard.'),
        r.ranked ? null : practiceActions,
        after,
      ),
    );
    countUp(total, r.score, 1400, settings.reducedMotion);
    if (r.ranked) setTimeout(() => nameInput.focus(), 300);
  });
}

function stat(label: string, value: string) {
  return h('div', { class: 'stat' }, h('div', { class: 'stat-v' }, value), h('div', { class: 'stat-l' }, label));
}
