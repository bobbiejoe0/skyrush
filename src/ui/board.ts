import type { BoardEntry } from '../../shared/ranking';
import { fmt, h } from './dom';

export function boardList(entries: BoardEntry[], opts: { highlight?: number; limit?: number; empty?: string; onRemove?: (e: BoardEntry) => void } = {}) {
  const list = entries.slice(0, opts.limit ?? 10);
  if (!list.length) return h('p', { class: 'board-empty' }, opts.empty ?? 'No scores yet. Be the first!');
  return h(
    'ol',
    { class: 'board' },
    ...list.map((e, i) =>
      h(
        'li',
        { class: `board-row r${i + 1}${e.id === opts.highlight ? ' me' : ''}`, 'data-id': String(e.id) },
        h('span', { class: 'board-rank' }, String(i + 1)),
        h('span', { class: 'board-name' }, e.name),
        e.tiebreakMs !== null ? h('span', { class: 'board-tb', title: 'Sudden-death time' }, `${(e.tiebreakMs / 1000).toFixed(2)}s`) : null,
        h('span', { class: 'board-score' }, fmt(e.score)),
        opts.onRemove ? h('button', { class: 'btn tiny danger', onclick: () => opts.onRemove!(e), 'aria-label': `Remove ${e.name}` }, 'Remove') : null,
      ),
    ),
  );
}
