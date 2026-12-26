import { api } from '../api';
import { setAudioSuppressed } from '../audio';
import { AimRound } from '../game/aim';
import { mulberry32 } from '../rng';
import type { BoardEntry, EventState } from '../../shared/ranking';
import { boardList } from './board';
import { clear, fmt, h } from './dom';
import { playDuel } from './duel';
import { playRun, type GameContext } from './game';
import { brand, legend } from './home';
import { qrSvg } from './qr';
import { showReveal } from './reveal';

const SLIDES = [
  { title: ['Clear the sky', 'in 60 seconds'], body: 'Tap clouds and drones. Hit dead centre for a precision bonus. Chain hits for up to x4 combo.' },
  { title: ['Dodge the', 'storm cells'], body: 'Storms cost 150 points and break your combo. Golden gusts are rare, fast and worth triple.' },
  { title: ['Then: the', 'lightning round'], body: '20 seconds of rapid-fire esports trivia. Speed and streaks pay. Wrong answers sting.' },
  { title: ['Top score', 'takes the sky'], body: 'Highest score at close wins. Ties for first go to a sudden-death reaction duel on this screen.' },
];

/**
 * Big-screen booth mode: attract loop with a ghost-player demo, QR to play on a phone,
 * live top 10, sudden-death duels and the winner reveal. Polls the API every 2.5 s.
 */
export function kioskScreen(ctx: GameContext) {
  let state: EventState | null = null;
  let slide = 0;
  let busy = false; // a game, duel or reveal is in progress on this screen
  let closeReveal: (() => void) | null = null;
  let lastTopId: number | null = null;
  const seen = new Set<number>();
  let firstLoad = true;

  const demo = new AimRound(mulberry32(7), () => undefined, 1e12);
  const startDemo = () => {
    setAudioSuppressed(true);
    ctx.stage.setScene(demo);
  };
  let botTimer = 0;
  const bot = () => {
    if (!busy) {
      const p = demo.botPick();
      if (p) demo.pointer(p.x, p.y);
    }
    botTimer = window.setTimeout(bot, 550 + Math.random() * 600);
  };

  const slideTitle = h('h1', { class: 'k-title' });
  const slideBody = h('p', { class: 'k-body' });
  const boardHost = h('div', { class: 'k-board' });
  const players = h('span', { class: 'chip' });
  const ticker = h('div', { class: 'k-ticker', 'aria-live': 'polite' });
  const overlayHost = h('div', { class: 'k-overlay' });
  const statusChip = h('span', { class: 'chip status' });

  const showSlide = () => {
    const s = SLIDES[slide % SLIDES.length];
    slideTitle.replaceChildren(s.title[0], h('br'), h('span', { class: 'grad' }, s.title[1]));
    slideBody.textContent = s.body;
    slideTitle.parentElement?.classList.remove('fade');
    void slideTitle.offsetWidth;
    slideTitle.parentElement?.classList.add('fade');
    slide++;
  };

  const announce = (msg: string, big = false) => {
    ticker.textContent = msg;
    ticker.classList.remove('flash', 'big');
    void ticker.offsetWidth;
    ticker.classList.add('flash');
    if (big) ticker.classList.add('big');
  };

  const playHere = async () => {
    if (busy) return;
    busy = true;
    setAudioSuppressed(false);
    root.classList.add('hidden');
    await playRun(ctx, { ranked: state?.status === 'open' });
    root.classList.remove('hidden');
    clear(ctx.ui).append(root);
    busy = false;
    startDemo();
    void refresh();
  };

  const duel = async (e: BoardEntry) => {
    if (busy) return;
    busy = true;
    setAudioSuppressed(false);
    root.classList.add('hidden');
    await playDuel(ctx.stage, ctx.ui, ctx.code, e);
    root.classList.remove('hidden');
    clear(ctx.ui).append(root);
    busy = false;
    startDemo();
    void refresh();
  };

  const renderOverlay = () => {
    if (!state) return;
    if (state.status === 'sudden_death' && state.duel.length) {
      clear(overlayHost).append(
        h(
          'div',
          { class: 'duel-panel' },
          h('div', { class: 'eyebrow coral' }, 'Sudden death'),
          h('h2', {}, `Tie for first at ${fmt(state.duel[0].score)} pts`),
          h('p', { class: 'muted' }, 'Each player taps 5 clouds. Fastest total time takes the top spot.'),
          h(
            'ul',
            { class: 'duelists' },
            ...state.duel.map((d) =>
              h(
                'li',
                {},
                h('span', { class: 'board-name' }, d.name),
                d.tiebreakMs !== null
                  ? h('span', { class: 'board-score' }, `${(d.tiebreakMs / 1000).toFixed(2)}s`)
                  : h('button', { class: 'btn primary', onclick: () => duel(d) }, `${d.name}: play duel`),
              ),
            ),
          ),
        ),
      );
    } else clear(overlayHost);
  };

  const render = () => {
    if (!state) return;
    ctx.eventName = state.name;
    eventName.textContent = state.name;
    players.textContent = `${state.players} players`;
    statusChip.textContent = state.status === 'open' ? 'LIVE' : state.status === 'sudden_death' ? 'SUDDEN DEATH' : 'CLOSED';
    statusChip.dataset.status = state.status;
    clear(boardHost).append(boardList(state.board, { empty: 'Waiting for the first pilot...' }));
    // announce new scores
    for (const e of state.board) {
      if (!seen.has(e.id)) {
        seen.add(e.id);
        if (!firstLoad) {
          announce(`${e.name} just scored ${fmt(e.score)}!`);
          boardHost.querySelector(`[data-id="${e.id}"]`)?.classList.add('new');
        }
      }
    }
    const top = state.board[0];
    if (top && lastTopId !== null && top.id !== lastTopId && !firstLoad) announce(`NEW LEADER: ${top.name} with ${fmt(top.score)}`, true);
    lastTopId = top?.id ?? null;
    firstLoad = false;
    renderOverlay();
    if (state.reveal && state.winner && !closeReveal && !busy) {
      busy = true;
      void showReveal(state.winner, state.name, ctx.playUrl).then((close) => (closeReveal = close));
    }
    if (!state.reveal && closeReveal) {
      closeReveal();
      closeReveal = null;
      busy = false;
    }
  };

  const refresh = async () => {
    try {
      state = await api.state(ctx.code);
      render();
      root.classList.remove('offline');
    } catch {
      root.classList.add('offline');
    }
  };

  const eventName = h('span', { class: 'k-event' });
  const qr = h('div', { class: 'qr', html: qrSvg(ctx.playUrl) });
  const root = h(
    'div',
    { class: 'kiosk' },
    h('header', { class: 'k-head' }, brand(), eventName, h('span', { class: 'spacer' }), statusChip, players,
      h('button', { class: 'btn tiny ghost', onclick: () => document.documentElement.requestFullscreen?.().catch(() => undefined), 'aria-label': 'Full screen' }, 'Full screen')),
    h(
      'div',
      { class: 'k-main' },
      h(
        'section',
        { class: 'k-attract' },
        h('div', { class: 'k-slide fade' }, slideTitle, slideBody),
        legend(),
        h('button', { class: 'btn primary huge', onclick: playHere }, 'Tap to play here'),
      ),
      h(
        'aside',
        { class: 'k-side' },
        h('div', { class: 'k-qr card' }, qr, h('div', {}, h('div', { class: 'k-qr-title' }, 'Scan to play on your phone'), h('div', { class: 'k-qr-url' }, ctx.playUrl.replace(/^https?:\/\//, '')))),
        h('div', { class: 'card k-board-card' }, h('h2', {}, 'Live top 10'), boardHost),
      ),
    ),
    ticker,
    overlayHost,
  );

  clear(ctx.ui).append(root);
  document.body.classList.add('kiosk-mode');
  showSlide();
  window.setInterval(() => !busy && showSlide(), 7000);
  startDemo();
  bot();
  void refresh();
  window.setInterval(() => void refresh(), 2500);
  void botTimer;

  // Hide the cursor on the big screen when idle.
  let idle = 0;
  window.addEventListener('pointermove', () => {
    document.body.classList.remove('idle');
    window.clearTimeout(idle);
    idle = window.setTimeout(() => document.body.classList.add('idle'), 4000);
  });
}
