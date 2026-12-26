import type { EventState } from '../shared/ranking';
import type { ScoreBreakdown } from '../shared/rules';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { opKey?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.opKey) headers['x-op-key'] = init.opKey;
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Offline - check the connection');
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? `Request failed (${res.status})`), data);
  return data as T;
}

const post = (body: unknown, opKey?: string): RequestInit & { opKey?: string } => ({
  method: 'POST',
  body: JSON.stringify(body),
  opKey,
});

export const api = {
  state: (code: string) => call<EventState>(`events/${code}`),
  createEvent: (name: string) => call<{ code: string; name: string; opKey: string }>('events', post({ name })),
  startRun: (code: string, kind: 'main' | 'duel' = 'main') =>
    call<{ runId: string; seed: number }>(`events/${code}/runs`, post({ kind })),
  submitScore: (code: string, payload: ScoreBreakdown & { runId: string; name: string }) =>
    call<{ id: number; score: number; rank: number; state: EventState }>(`events/${code}/scores`, post(payload)),
  submitDuel: (code: string, runId: string, entryId: number, ms: number) =>
    call<{ ok: true; state: EventState }>(`events/${code}/duel`, post({ runId, entryId, ms })),
  op: (code: string, opKey: string, action: string, extra: Record<string, unknown> = {}) =>
    call<{ ok: true; state: EventState }>(`events/${code}/op`, post({ action, ...extra }, opKey)),
};
