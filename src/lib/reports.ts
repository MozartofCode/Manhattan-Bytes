import type { Crowd, Level } from './crowd.ts';

/**
 * What a visitor said with one tap: how busy it is right now, and whether they'd go again.
 * This is their own copy, so the buttons remember; shared.ts sends it and reads everyone's.
 * An answer holds the place, the answer and the time, and nothing about the person. Its
 * ticket, known only to this browser, lets them change it or take it back.
 */
export interface Report { at: number; busy?: Level; again?: boolean }
/** One person's answers for one place. */
export interface Mine { busy?: { level: Level; at: number; ticket?: string }; again?: { yes: boolean; at: number; ticket?: string } }

const KEY = 'manhattan-bytes:answers';
/** Every ticket given out, so old answers can be deleted too. */
const TICKETS = 'manhattan-bytes:tickets';
const TRIP = 'manhattan-bytes:trip';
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

/** A new answer's ticket, remembered so it can be taken back. */
export function newTicket(): string {
  const t = crypto.randomUUID();
  try { localStorage.setItem(TICKETS, JSON.stringify([...tickets(), t])); } catch { /* it can't be deleted later, only by us */ }
  return t;
}
export function tickets(): string[] { try { const x: unknown = JSON.parse(localStorage.getItem(TICKETS) ?? '[]'); return Array.isArray(x) ? x : []; } catch { return []; } }

/** Clears everything this site keeps in this browser. */
export function forgetAll(): boolean { try { for (const k of [KEY, TICKETS, TRIP]) localStorage.removeItem(k); return true; } catch { return false; } }

/**
 * The last place they asked the way to, kept only in this browser, so we can ask once how it was.
 * Soon after they're probably there ("busy?"); later they've probably been ("again?").
 */
export interface Trip { id: string; at: number; asked?: ('busy' | 'again')[] }
export const setOff = (id: string) => { try { localStorage.setItem(TRIP, JSON.stringify({ id, at: Date.now() } satisfies Trip)); } catch { /* then we don't ask */ } };
export function trip(): Trip | null { try { const t = JSON.parse(localStorage.getItem(TRIP) ?? 'null') as Trip | null; return t && typeof t.id === 'string' && t.at > 0 ? t : null; } catch { return null; } }
export function question(t: Trip | null, now: number): 'busy' | 'again' | null {
  if (!t) return null;
  const min = (now - t.at) / 60_000;
  const ask = min >= 10 && min < 75 ? 'busy' : min >= 75 && min < 3 * 1440 ? 'again' : null;
  return ask && !t.asked?.includes(ask) ? ask : null;
}
export function askedAbout(what: 'busy' | 'again') { const t = trip(); if (t) try { localStorage.setItem(TRIP, JSON.stringify({ ...t, asked: [...(t.asked ?? []), what] })); } catch { /* fine */ } }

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
