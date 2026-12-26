import { api, ApiError } from '../api';
import { storeGet, storeSet } from '../settings';
import type { EventState } from '../../shared/ranking';
import { unresolvedTopTie } from '../../shared/ranking';
import { boardList } from './board';
import { shareCard } from './card';
import { clear, fmt, h, toast } from './dom';
import { playDuel } from './duel';
import type { GameContext } from './game';
import { brand } from './home';
import { qrSvg } from './qr';

const keyFor = (code: string) => `skyrush.op.${code}`;

function eventUrls(code: string) {
  const base = `${location.origin}/`;
  return {
    play: code === 'LIVE' ? base : `${base}?e=${code}`,
    kiosk: `${base}?e=${code}&kiosk`,
    op: `${base}?e=${code}&op`,
  };
}

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast('Copied', 'success'),
    () => toast(text),
  );
}

/** "Host an event": creates a fresh event with its own leaderboard and a one-time operator key. */
export function hostScreen(ctx: GameContext) {
  const name = h('input', { class: 'name-input', maxLength: 40, placeholder: 'e.g. Summer Fan Fest booth', 'aria-label': 'Event name' });
  const out = h('div');
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Create event');
  clear(ctx.ui).append(
    h(
      'main',
      { class: 'home narrow' },
      h('header', { class: 'top' }, brand('Host'), h('a', { class: 'chip link', href: '/' }, 'Play')),
      h(
        'section',
        { class: 'card' },
        h('h1', { class: 'h-sm' }, 'Host a Sky Rush event'),
        h('p', { class: 'muted' }, 'Creates a separate leaderboard with its own big-screen link, QR code and operator controls. Perfect for a booth, a stream or a judge test.'),
        h(
          'form',
          {
            class: 'name-form',
            onsubmit: async (e: Event) => {
              e.preventDefault();
              btn.disabled = true;
              try {
                const ev = await api.createEvent(name.value);
                storeSet(keyFor(ev.code), ev.opKey);
                const urls = eventUrls(ev.code);
                clear(out).append(
                  h('div', { class: 'callout' },
                    h('h2', {}, `Event ${ev.code} is live`),
                    h('p', {}, 'Operator key (shown once, saved on this device):'),
                    h('div', { class: 'keybox' }, h('code', {}, ev.opKey), h('button', { class: 'btn tiny', type: 'button', onclick: () => copy(ev.opKey) }, 'Copy')),
                    h('ul', { class: 'links-list' },
                      h('li', {}, h('a', { href: urls.op }, 'Open operator console')),
                      h('li', {}, h('a', { href: urls.kiosk }, 'Open big screen (kiosk)')),
                      h('li', {}, h('a', { href: urls.play }, 'Player link')),
                    ),
                  ),
                );
              } catch (err) {
                toast((err as ApiError).message, 'error');
              } finally {
                btn.disabled = false;
              }
            },
          },
          h('label', { class: 'name-label' }, 'Event name'),
          h('div', { class: 'name-row' }, name, btn),
        ),
        out,
      ),
    ),
  );
}

/** Booth operator console: open/close, reset, moderation, sudden death and winner reveal. */
export function operatorScreen(ctx: GameContext) {
  let opKey = storeGet(keyFor(ctx.code)) ?? '';
  const hashKey = new URLSearchParams(location.hash.slice(1)).get('k');
  if (hashKey) {
    opKey = hashKey;
    storeSet(keyFor(ctx.code), hashKey);
    history.replaceState(null, '', location.pathname + location.search);
  }

  const gate = () => {
    const input = h('input', { class: 'name-input', type: 'password', placeholder: 'Operator key', 'aria-label': 'Operator key', autocomplete: 'off' });
    clear(ctx.ui).append(
      h(
        'main',
        { class: 'home narrow' },
        h('header', { class: 'top' }, brand('Operator'), h('a', { class: 'chip link', href: '?host' }, 'Host new event')),
        h(
          'section',
          { class: 'card' },
          h('h1', { class: 'h-sm' }, `Operator console: ${ctx.code}`),
          h('p', { class: 'muted' }, 'Enter the operator key you received when the event was created. Want to try it? Host your own event - it takes 5 seconds.'),
          h(
            'form',
            {
              class: 'name-form',
              onsubmit: async (e: Event) => {
                e.preventDefault();
                try {
                  await api.op(ctx.code, input.value.trim(), 'verify');
                  opKey = input.value.trim();
                  storeSet(keyFor(ctx.code), opKey);
                  void consoleView();
                } catch (err) {
                  toast((err as ApiError).message, 'error');
                }
              },
            },
            h('div', { class: 'name-row' }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Unlock')),
          ),
        ),
      ),
    );
  };

  const consoleView = async () => {
    let state: EventState | null = null;
    const urls = eventUrls(ctx.code);
    const statusEl = h('div', { class: 'op-status' });
    const boardHost = h('div');
    const tieHost = h('div');
    const buttons = {
      open: h('button', { class: 'btn', onclick: () => act('open') }, 'Open event'),
      close: h('button', { class: 'btn', onclick: () => act('close') }, 'Close event'),
      sd: h('button', { class: 'btn coral', onclick: () => act('sudden-death') }, 'Start sudden death'),
      reveal: h('button', { class: 'btn primary', onclick: () => act('reveal') }, 'Reveal winner'),
      hide: h('button', { class: 'btn ghost', onclick: () => act('hide-reveal') }, 'Hide reveal'),
      reset: h('button', { class: 'btn danger', onclick: () => confirm('Reset the leaderboard for a new session? Old scores are archived, not deleted.') && act('reset') }, 'Reset board'),
      rehearse: h('button', { class: 'btn ghost', title: 'Adds two labelled entries tied for first so staff can practise sudden death and the reveal', onclick: () => confirm('Add two "Rehearsal" entries tied for first? Use Reset board afterwards.') && act('rehearse-tie') }, 'Rehearse tie'),
      card: h('button', { class: 'btn', onclick: () => state?.board[0] && shareCard({ ...state.board[0], eventName: state.name, champion: true, url: urls.play, rank: 1 }) }, 'Winner card'),
    };

    const render = () => {
      if (!state) return;
      const tie = unresolvedTopTie(state.board);
      clear(statusEl).append(
        h('span', { class: 'chip status', 'data-status': state.status }, state.status.replace('_', ' ').toUpperCase()),
        h('span', { class: 'chip' }, `${state.players} players`),
        state.reveal ? h('span', { class: 'chip gold' }, 'Reveal on screen') : '',
        state.board[0] ? h('span', { class: 'chip' }, `Leader: ${state.board[0].name} (${fmt(state.board[0].score)})`) : '',
      );
      buttons.open.disabled = state.status === 'open' && !state.reveal;
      buttons.close.disabled = state.status !== 'open';
      buttons.sd.disabled = tie.length < 2 || state.status === 'sudden_death';
      buttons.reveal.disabled = !state.board.length || state.reveal || state.status === 'sudden_death';
      buttons.hide.disabled = !state.reveal;
      buttons.card.disabled = !state.board.length;
      clear(boardHost).append(boardList(state.board, { onRemove: (e) => confirm(`Hide ${e.name} from the leaderboard?`) && act('remove', { entryId: e.id }) }));
      clear(tieHost);
      if (tie.length >= 2 && state.status !== 'sudden_death') {
        tieHost.append(h('div', { class: 'callout coral' }, `Tie for first: ${tie.map((t) => t.name).join(' vs ')}. Start sudden death before revealing the winner.`));
      }
      if (state.status === 'sudden_death') {
        tieHost.append(
          h(
            'div',
            { class: 'callout coral' },
            h('strong', {}, 'Sudden death running. '),
            'Players can duel on the big screen, or here:',
            h('div', { class: 'res-actions' },
              ...state.duel.map((d) =>
                d.tiebreakMs !== null
                  ? h('span', { class: 'chip' }, `${d.name}: ${(d.tiebreakMs / 1000).toFixed(2)}s`)
                  : h('button', { class: 'btn tiny', onclick: () => void playDuel(ctx.stage, ctx.ui, ctx.code, d).then(() => consoleView()) }, `Duel: ${d.name}`),
              ),
            ),
          ),
        );
      }
    };

    const act = async (action: string, extra: Record<string, unknown> = {}) => {
      try {
        const res = await api.op(ctx.code, opKey, action, extra);
        state = res.state;
        render();
        toast(`Done: ${action.replace('-', ' ')}`, 'success');
      } catch (err) {
        const e = err as ApiError;
        if (e.status === 401) return gate();
        toast(e.message, 'error');
      }
    };

    const refresh = async () => {
      try {
        state = await api.state(ctx.code);
        render();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    };

    clear(ctx.ui).append(
      h(
        'main',
        { class: 'home wide' },
        h('header', { class: 'top' }, brand('Operator'), h('span', { class: 'chip' }, `Event ${ctx.code}`)),
        h(
          'div',
          { class: 'op-grid' },
          h(
            'section',
            { class: 'card' },
            h('h2', {}, 'Event controls'),
            statusEl,
            tieHost,
            h('div', { class: 'op-buttons' }, ...Object.values(buttons)),
            h('h2', {}, 'Top 10'),
            boardHost,
          ),
          h(
            'section',
            { class: 'card' },
            h('h2', {}, 'Links'),
            h('div', { class: 'qr small', html: qrSvg(urls.play) }),
            ...(['play', 'kiosk', 'op'] as const).map((k) =>
              h('div', { class: 'keybox' }, h('span', { class: 'muted small' }, { play: 'Players', kiosk: 'Big screen', op: 'Operator' }[k]), h('code', {}, urls[k]), h('button', { class: 'btn tiny', onclick: () => copy(urls[k]) }, 'Copy')),
            ),
            h('p', { class: 'muted small' }, 'Booth flow: open the big screen on the TV, keep this console on a tablet. Close the event at the end, resolve any tie with sudden death, then reveal the winner.'),
          ),
        ),
      ),
    );
    await refresh();
    const poll = window.setInterval(() => {
      if (document.body.contains(boardHost)) void refresh();
      else window.clearInterval(poll);
    }, 3000);
  };

  if (!opKey) gate();
  else
    api
      .op(ctx.code, opKey, 'verify')
      .then(() => consoleView())
      .catch(() => gate());
}
