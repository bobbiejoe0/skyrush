import { sfx } from '../audio';
import { settings } from '../settings';
import type { BoardEntry } from '../../shared/ranking';
import { renderCard, shareCard, type CardData } from './card';
import { fmt, h, wait } from './dom';

function confetti(host: HTMLElement) {
  if (settings.reducedMotion) return;
  const colors = ['#ffc94d', '#ff6b7a', '#7fd8ff', '#5cf2b5', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    const p = h('i', { class: 'confetti' });
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 1.2}s`;
    p.style.animationDuration = `${2.4 + Math.random() * 2}s`;
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    host.append(p);
  }
}

/** Big-screen winner reveal: drumroll, name, score, confetti and the champion card. */
export async function showReveal(winner: BoardEntry, eventName: string, url: string, opts: { onClose?: () => void } = {}) {
  const overlay = h('div', { class: 'reveal', role: 'dialog', 'aria-label': 'Winner reveal' });
  const stageEl = h('div', { class: 'reveal-inner' }, h('div', { class: 'reveal-drum' }, 'And the sky belongs to...'));
  overlay.append(stageEl);
  document.body.append(overlay);
  sfx.drumroll(2.6);
  await wait(settings.reducedMotion ? 800 : 2800);
  const card: CardData = {
    name: winner.name,
    score: winner.score,
    accuracy: winner.accuracy,
    bestCombo: winner.bestCombo,
    correct: winner.correct,
    eventName,
    champion: true,
    url,
    rank: 1,
  };
  const preview = await renderCard(card);
  preview.className = 'reveal-card';
  stageEl.replaceChildren(
    h('div', { class: 'eyebrow gold' }, 'Event champion'),
    h('div', { class: 'reveal-name' }, winner.name),
    h('div', { class: 'reveal-score' }, `${fmt(winner.score)} pts`),
    preview,
    h(
      'div',
      { class: 'res-actions' },
      h('button', { class: 'btn', onclick: () => shareCard(card) }, 'Download winner card'),
      opts.onClose ? h('button', { class: 'btn ghost', onclick: () => close() }, 'Close') : null,
    ),
  );
  sfx.fanfare();
  confetti(overlay);
  const close = () => {
    overlay.remove();
    opts.onClose?.();
  };
  return close;
}
