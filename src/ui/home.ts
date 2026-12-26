import { api } from '../api';
import { drawDrone, gustSprite, LOGO_SVG, puffSprite, stormSprite } from '../art';
import { settings, updateSettings } from '../settings';
import type { EventState } from '../../shared/ranking';
import { boardList } from './board';
import { clear, h } from './dom';
import { playRun, type GameContext } from './game';
import { shouldShowHowToPlay } from './how-to-play';
import { showReveal } from './reveal';

export function brand(sub?: string) {
  return h('div', { class: 'brand' }, h('span', { class: 'logo', html: LOGO_SVG }), h('span', { class: 'wordmark' }, 'SKY', h('b', {}, 'RUSH')), sub ? h('span', { class: 'chip' }, sub) : null);
}

export function legend() {
  const icon = (cv: HTMLCanvasElement, label: string, pts: string, cls = '') =>
    h('li', { class: `legend-item ${cls}` }, h('img', { src: cv.toDataURL(), alt: '', width: 44, height: 44 }), h('span', {}, label), h('b', {}, pts));
  const droneCv = document.createElement('canvas');
  droneCv.width = droneCv.height = 128;
  drawDrone(droneCv.getContext('2d')!, 64, 64, 56, 0.4, true);
  const droneIcon = icon(droneCv, 'Scout drone', '150');
  return h(
    'ul',
    { class: 'legend' },
    icon(puffSprite(), 'Cloud puff', '100'),
    droneIcon,
    icon(gustSprite(), 'Golden gust', '300'),
    icon(stormSprite(), 'Storm cell', '-150', 'bad'),
  );
}

export function settingsBar() {
  const sound = h('button', { class: 'toggle', 'aria-pressed': String(settings.sound), onclick: () => flip('sound') }, 'Sound');
  const motion = h('button', { class: 'toggle', 'aria-pressed': String(settings.reducedMotion), onclick: () => flip('reducedMotion') }, 'Reduced motion');
  function flip(k: 'sound' | 'reducedMotion') {
    updateSettings({ [k]: !settings[k] });
    sound.setAttribute('aria-pressed', String(settings.sound));
    motion.setAttribute('aria-pressed', String(settings.reducedMotion));
  }
  return h('div', { class: 'settings' }, sound, motion);
}

export async function homeScreen(ctx: GameContext) {
  let state: EventState | null = null;
  let poll = 0;
  let revealShown = false;
  const status = h('div', { class: 'status-line', 'aria-live': 'polite' });
  const boardHost = h('div', { class: 'board-host' }, h('p', { class: 'muted' }, 'Loading leaderboard...'));
  const playBtn = h('button', { class: 'btn primary huge', id: 'play' }, 'PLAY');
  const howToPlayBtn = h('button', { class: 'btn', type: 'button' }, 'How to play');
  let howToPlayOpener: HTMLElement = playBtn;
  const howToPlayDialog = h(
    'dialog',
    { class: 'how-dialog', 'aria-labelledby': 'how-title' },
    h('h2', { id: 'how-title' }, 'How to play'),
    h(
      'ol',
      { class: 'how-rules' },
      h('li', {}, 'You have 60 seconds.'),
      h('li', {}, 'Aim round (40 s): tap clouds and drones to score. Gold gusts are worth triple. Hit the dead centre for bonus points.'),
      h('li', {}, 'Hit targets in a row to build a combo up to x4. Missing breaks the combo.'),
      h('li', {}, 'Avoid dark storm cells: they cost 150 points.'),
      h('li', {}, 'Lightning round (20 s): answer esports trivia. Faster answers score more.'),
      h('li', {}, 'Enter your name to join the leaderboard.'),
    ),
    h('div', { class: 'how-actions' }, h('button', { class: 'btn primary', type: 'button', onclick: () => howToPlayDialog.close() }, 'Got it')),
  );
  const gotItButton = howToPlayDialog.querySelector<HTMLButtonElement>('.how-actions button')!;

  const openHowToPlay = (opener: HTMLElement) => {
    if (howToPlayDialog.open) return;
    howToPlayOpener = opener;
    howToPlayDialog.showModal();
    gotItButton.focus();
  };
  howToPlayBtn.addEventListener('click', () => openHowToPlay(howToPlayBtn));
  howToPlayDialog.addEventListener('close', () => howToPlayOpener.focus());

  const render = () => {
    if (!state) return;
    ctx.eventName = state.name;
    clear(boardHost).append(boardList(state.board, { limit: 5 }));
    if (state.status === 'open') {
      status.textContent = `${state.players} ${state.players === 1 ? 'player has' : 'players have'} flown today`;
      playBtn.textContent = 'PLAY';
    } else if (state.status === 'sudden_death') {
      status.textContent = 'Sudden death for first place is live on the big screen!';
      playBtn.textContent = 'PRACTICE';
    } else {
      status.textContent = state.reveal ? `Champion: ${state.winner?.name ?? ''}` : 'Scoring is paused. Practice runs are open.';
      playBtn.textContent = 'PRACTICE';
    }
    if (state.reveal && state.winner && !revealShown) {
      revealShown = true;
      void showReveal(state.winner, state.name, ctx.playUrl, { onClose: () => undefined });
    }
    if (!state.reveal) revealShown = false;
  };

  const refresh = async () => {
    try {
      state = await api.state(ctx.code);
      render();
    } catch (err) {
      status.textContent = (err as Error).message.includes('not found') ? `Event ${ctx.code} was not found` : 'Leaderboard offline - you can still play';
    }
  };

  playBtn.addEventListener('click', async () => {
    window.clearInterval(poll);
    await playRun(ctx, { ranked: !state || state.status === 'open' });
    void homeScreen(ctx);
  });

  clear(ctx.ui).append(
    h(
      'main',
      { class: 'home' },
      h('header', { class: 'top' }, brand(), h('a', { class: 'chip link', href: `?e=${ctx.code}&kiosk` }, 'Big screen')),
      h(
        'section',
        { class: 'hero' },
        h('h1', {}, 'Clear the sky in ', h('span', { class: 'grad' }, '60 seconds'), '.'),
        h('p', { class: 'lead' }, '40 seconds of reflex aim, then a 20 second lightning trivia round. Highest score at close takes the top spot.'),
        h('div', { class: 'hero-actions' }, playBtn, howToPlayBtn),
        status,
      ),
      h(
        'section',
        { class: 'card how' },
        h('h2', {}, 'How to score'),
        legend(),
        h('p', { class: 'muted small' }, 'Tap dead centre for up to +50% precision bonus. Chain hits to build a combo up to x4. Misses and storm cells break it.'),
      ),
      h('section', { class: 'card' }, h('h2', {}, 'Live top 5'), boardHost),
      h(
        'footer',
        { class: 'foot' },
        settingsBar(),
        h('nav', { class: 'links' }, h('a', { href: '?host' }, 'Host an event'), h('a', { href: `?e=${ctx.code}&op` }, 'Operator'), h('a', { href: 'https://github.com/bobbiejoe0/skyrush', target: '_blank', rel: 'noopener' }, 'Source')),
      ),
      howToPlayDialog,
    ),
  );
  if (shouldShowHowToPlay(() => window.localStorage)) openHowToPlay(playBtn);
  await refresh();
  poll = window.setInterval(() => {
    if (document.body.contains(boardHost)) void refresh();
    else window.clearInterval(poll);
  }, 8000);
}
