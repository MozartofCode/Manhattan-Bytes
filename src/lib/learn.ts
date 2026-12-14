import { kindAt, simulate, type Lessons } from './crowd.ts';
import type { Place } from './types.ts';

/** People said a place was this busy, this many times, at this hour of the New York week. */
export type Answer = [place: string, day: number, hour: number, busy: number, times: number];
const SEEN = [0.22, 0.57, 0.88];
const MOST = 0.35; // a correction, never a takeover
const clamp = (x: number) => Math.round(Math.min(MOST, Math.max(-MOST, x)) * 1000) / 1000;

/**
 * Turns answers into corrections to the guess. A thousand places get few answers each, so places
 * of one kind learn together, hour by hour, with the hours beside it counting a little; then each
 * place learns how it differs from its kind. Few answers move things only slightly.
 */
export function learn(answers: Answer[], places: Place[]): Lessons {
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows = answers.flatMap(([id, day, hour, busy, times]) => {
    const p = byId.get(id); const now = { day, minute: hour * 60 + 30 };
    if (!p || SEEN[busy] === undefined || !(times > 0)) return [];
    return [{ id, hour, kind: kindAt(p, now), off: SEEN[busy] - simulate(p, now), n: Math.min(times, 5) }]; // one busy table can't speak for everyone
  });
  const kinds: Lessons['kinds'] = {};
  for (const kind of new Set(rows.map((r) => r.kind))) {
    const same = rows.filter((r) => r.kind === kind);
    kinds[kind] = Array.from({ length: 24 }, (_, h) => {
      let sum = 0; let weight = 10;
      for (const r of same) { const far = Math.min(Math.abs(r.hour - h), 24 - Math.abs(r.hour - h)); const w = Math.max(0, 1 - far / 3) * r.n; sum += w * r.off; weight += w; }
      return clamp(sum / weight);
    });
  }
  const own: Lessons['places'] = {};
  for (const id of new Set(rows.map((r) => r.id))) {
    const mine = rows.filter((r) => r.id === id);
    const x = clamp(mine.reduce((s, r) => s + r.n * (r.off - kinds[r.kind][r.hour]), 0) / (mine.reduce((s, r) => s + r.n, 0) + 6));
    if (x) own[id] = x;
  }
  return { kinds, places: own };
}
