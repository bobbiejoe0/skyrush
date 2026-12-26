import { api, ApiError } from '../api';
import { unlockAudio, sfx } from '../audio';
import { DuelRound } from '../game/duel';
import { mulberry32 } from '../rng';
import type { Stage } from '../stage';
import type { BoardEntry } from '../../shared/ranking';
import { clear, h, toast, wait } from './dom';

/** Runs one sudden-death attempt for a tied player on this device and posts the time. */
export async function playDuel(stage: Stage, ui: HTMLElement, code: string, entry: BoardEntry): Promise<boolean> {
  unlockAudio();
  let runId: string;
  let seed: number;
  try {
    ({ runId, seed } = await api.startRun(code, 'duel'));
  } catch (err) {
    toast((err as ApiError).message, 'error');
    return false;
  }
  const status = h('div', { class: 'duel-hud' }, h('strong', {}, entry.name), h('span', { class: 'duel-left' }, 'Tap 5 clouds as fast as you can'));
  clear(ui).append(
    h('div', { class: 'phase-card' }, h('div', { class: 'phase-title' }, 'SUDDEN DEATH'), h('div', { class: 'phase-sub' }, `${entry.name}: 5 clouds. Fastest total time wins. Stray taps +0.25s.`)),
  );
  sfx.phase();
  await wait(2200);
  clear(ui).append(status);
  document.body.classList.add('in-game');
  const left = status.querySelector('.duel-left')!;
  const round = new DuelRound(mulberry32(seed), (hits, ms) => {
    left.textContent = `${hits} left  ·  ${(ms / 1000).toFixed(2)}s`;
  });
  stage.setScene(round);
  while (!round.done) await new Promise((r) => requestAnimationFrame(r));
  stage.setScene(null);
  document.body.classList.remove('in-game');
  sfx.fanfare();
  try {
    await api.submitDuel(code, runId, entry.id, round.totalMs);
    clear(ui).append(
      h('div', { class: 'phase-card' }, h('div', { class: 'phase-title' }, `${(round.totalMs / 1000).toFixed(2)}s`), h('div', { class: 'phase-sub' }, `${entry.name}'s sudden-death time is locked in.`)),
    );
    await wait(2500);
    return true;
  } catch (err) {
    toast((err as ApiError).message, 'error');
    return false;
  }
}
