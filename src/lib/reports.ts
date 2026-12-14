import type { Crowd, Level } from './crowd.ts';

/**
 * What visitors say with one tap: how busy it is right now, and whether they'd go again.
 * For now answers live only in this browser. A shared database later replaces `load`,
 * `save` and `OTHERS`; the counting below stays the same. An answer holds the place,
 * the answer and the time, and nothing about the person.
 */
export interface Report { at: number; busy?: Level; again?: boolean }
/** One person's answers for one place. */
export interface Mine { busy?: { level: Level; at: number }; again?: { yes: boolean; at: number } }

const KEY = 'manhattan-bytes:answers';
const HOUR = 3_600_000;
/** Too few answers say more about who answered than about the place. */
export const ENOUGH = 5;
const AGREE = 2;

function loadAll(): Record<string, Mine> {
  try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, Mine> : {}; } catch { return {}; }
}
export const load = (id: string): Mine => loadAll()[id] ?? {};
/** Returns false when the browser won't keep anything, as in some private windows. */
export function save(id: string, mine: Mine): boolean {
  const all = loadAll();
  if (mine.busy || mine.again) all[id] = mine; else delete all[id];
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}

/** Deletes every answer kept in this browser. */
export function forgetAll(): boolean { try { localStorage.removeItem(KEY); return true; } catch { return false; } }

/** A crowd answer is only news for an hour. */
export const fresh = (mine: Mine, now: number) => (mine.busy && now - mine.busy.at < HOUR ? mine.busy : undefined);

export interface Tally { again: { yes: number; total: number } | null; live: { level: Level; people: number; minutes: number } | null }
export function tally(reports: Report[], now: number): Tally {
  const votes = reports.filter((r) => r.again !== undefined);
  const recent = reports.filter((r) => r.busy && now - r.at < HOUR).sort((a, b) => b.at - a.at);
  const said = (l?: Level) => recent.filter((r) => r.busy === l).length;
  const top = recent.reduce<Report | null>((a, r) => (!a || said(r.busy) > said(a.busy) ? r : a), null); // a tie goes to the latest
  return {
    again: votes.length >= ENOUGH ? { yes: votes.filter((r) => r.again).length, total: votes.length } : null,
    live: top && said(top.busy) >= AGREE ? { level: top.busy!, people: said(top.busy), minutes: Math.max(0, Math.round((now - top.at) / 60_000)) } : null,
  };
}
export const asReports = (m: Mine): Report[] => [...(m.busy ? [{ at: m.busy.at, busy: m.busy.level }] : []), ...(m.again ? [{ at: m.again.at, again: m.again.yes }] : [])];

/** Opening the site with ?example fills cards with made-up answers, to see the design with other people in it. Never in the published site. */
export const EXAMPLE = Boolean(import.meta.env?.DEV) && typeof location !== 'undefined' && new URLSearchParams(location.search).has('example');
const opened = Date.now();
export function exampleAnswers(id: string, crowd: Crowd | null): Report[] {
  const n = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const votes = Array.from({ length: 8 + (n % 30) }, (_, i): Report => ({ at: opened - (i + 2) * 5 * HOUR, again: (n + i * 7) % 10 < 8 }));
  return [...votes, ...(crowd ? [6, 14, 25].slice(0, 2 + (n % 2)).map((m): Report => ({ at: opened - m * 60_000, busy: crowd.name })) : [])];
}
