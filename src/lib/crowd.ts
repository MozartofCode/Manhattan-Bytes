import { clock, openStatus, type Moment } from './hours.ts';
import type { Place } from './types.ts';

/**
 * How busy a place is, from three things, the surest first:
 *   1. people there now: two who agree within the hour (`hearBusy`)
 *   2. what earlier answers taught us about that place and that kind of place (`teach`)
 *   3. `simulate`, a guess from the kind of place, the hour and the day
 * A level is relative to the place's own busiest hour (1), not a share of seats taken.
 */

export type Level = 'quiet' | 'steady' | 'packed';
export interface Crowd { level: number; name: Level; color: string }
export const LEVELS: { name: Level; label: string; from: number; color: string }[] = [
  { name: 'quiet', label: 'Quiet', from: 0, color: '#35d6c6' },
  { name: 'steady', label: 'Steady', from: 0.42, color: '#ffc04a' },
  { name: 'packed', label: 'Packed', from: 0.72, color: '#ff4d6d' },
];
/** One color per level, so the key on the map is exact. */
const nameOf = (level: number) => LEVELS.findLast((l) => level >= l.from)!;
export const CLOSED_COLOR = '#8390b5';

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 2 ** 32; };
const bump = (h: number, at: number, width: number) => Math.exp(-(((h - at) / width) ** 2) / 2);

export function simulate(p: Place, { day, minute }: Moment) {
  // After midnight still belongs to the night before.
  const late = minute < 300;
  const d = late ? (day + 6) % 7 : day; const h = minute / 60 + (late ? 24 : 0);
  const weekend = d === 0 || d === 6; const night = d === 5 || d === 6;
  const drift = (hash(p.id) - 0.5) * 1.2; // places don't all peak at once
  const has = (...w: string[]) => w.some((x) => p.cuisine.includes(x) || p.tags.includes(x) || p.bestFor.includes(x));
  let v: number;
  if (p.group === 'bar-drinks') v = Math.max(0.35 * bump(h, 18.5, 1.5), bump(h, 22.8 + drift, 2));
  else if (p.group === 'cafe-dessert') v = Math.max(0.8 * bump(h, 11 + drift, 2), bump(h, 16 + drift, 2.4), 0.8 * bump(h, 21, 1.2));
  else if (has('bagels', 'bagel')) v = Math.max(bump(h, 9.8 + drift, 1.6), 0.6 * bump(h, 13, 1.2));
  else if (p.priceLevel <= 1) v = Math.max(0.95 * bump(h, 12.9 + drift, 1.2), bump(h, 19.2 + drift, 1.8), night ? 0.9 * bump(h, 25, 1.6) : 0.4 * bump(h, 24, 1.2));
  else v = Math.max((weekend ? 0.85 : 0.6) * bump(h, 13 + drift, 1.3), bump(h, 19.9 + drift, 1.5));
  const week = [0.85, 0.68, 0.74, 0.82, 0.92, 1, 1][d];
  return Math.min(1, Math.max(0.07, v * week * (0.62 + 0.5 * hash(`${p.name}!`))));
}

/** What people there said, and since when. It holds for an hour from then. */
let told = new Map<string, { level: Level; from: Moment }>();
export const hearBusy = (t: typeof told) => { told = t; };
const SAID: Record<Level, number> = { quiet: 0.22, steady: 0.57, packed: 0.88 };
function saidAt(id: string, now: Moment): Level | null {
  const t = told.get(id); if (!t) return null;
  const since = (now.day - t.from.day + 7) % 7 * 1440 + now.minute - t.from.minute;
  return since >= 0 && since < 60 ? t.level : null;
}

/** Corrections worked out from everyone's answers once a week (learn.ts). Empty until there are enough. */
export interface Lessons { kinds: Record<string, number[]>; places: Record<string, number> }
let lessons: Lessons = { kinds: {}, places: {} };
export const teach = (l: Lessons) => { lessons = l; };
/** Places that fill up alike: the same kind, on a school night or a weekend. After midnight still belongs to the night before. */
export function kindAt(p: Place, { day, minute }: Moment): string {
  const d = minute < 300 ? (day + 6) % 7 : day;
  return `${p.group} ${d === 0 || d >= 5 ? 'weekend' : 'week'}`;
}
/** Between two hours the correction slides, so the day's line has no steps in it. Each one counts for the middle of its hour. */
function lesson(p: Place, now: Moment): number {
  const hours = lessons.kinds[kindAt(p, now)]; const own = lessons.places[p.id] ?? 0; if (!hours) return own;
  const h = (now.minute / 60 + 23.5) % 24; const a = Math.floor(h); const part = h - a;
  return hours[a] * (1 - part) + hours[(a + 1) % 24] * part + own;
}

/** How busy a place is at a moment, or null when it's closed or we don't know its hours. */
export function crowdAt(p: Place, now: Moment): Crowd | null {
  const open = openStatus(p.openingHours, now)?.open; const said = saidAt(p.id, now);
  if (open === false || (open === undefined && !said)) return null;
  const guess = Math.min(1, Math.max(0.07, simulate(p, now) + lesson(p, now)));
  const level = said && nameOf(guess).name !== said ? SAID[said] : guess;
  const { name, color } = nameOf(level);
  return { level, name, color };
}

const STEP = 30;
const at = (day: number, minute: number): Moment => ({ day: (day + Math.floor(minute / 1440)) % 7, minute: minute % 1440 });

export interface Slot { minute: number; crowd: Crowd | null; now: boolean; past: boolean }
/** Today in half hours, from opening to closing. Minutes run past 1440 for the small hours. */
export function crowdDay(p: Place, now: Moment): Slot[] {
  if (!p.openingHours) return [];
  const late = now.minute < 300; // after midnight is still last night
  const day = late ? (now.day + 6) % 7 : now.day; const minute = now.minute + (late ? 1440 : 0);
  const slots: Slot[] = [];
  for (let m = 300; m < 1740; m += STEP) {
    const current = minute >= m && minute < m + STEP;
    slots.push({ minute: m, crowd: crowdAt(p, current ? now : at(day, m)), now: current, past: minute >= m + STEP }); // the bar for now agrees with the headline
  }
  return slots.slice(slots.findIndex((s) => s.crowd), slots.findLastIndex((s) => s.crowd) + 1);
}

/** The current packed spell, or the next one today. `to` is null when it stays packed until closing. */
export function packedSpell(slots: Slot[]): { now: boolean; from: number; to: number | null } | null {
  const ahead = slots.filter((s) => !s.past);
  const start = ahead.findIndex((s) => s.crowd?.name === 'packed');
  if (start < 0) return null;
  const calm = ahead.slice(start).find((s) => s.crowd && s.crowd.name !== 'packed');
  return { now: ahead[start].now, from: ahead[start].minute, to: calm?.minute ?? null };
}

/** "7:30 to 9:30 pm", naming am or pm once when it's the same. */
export function spellText({ from, to }: { from: number; to: number | null }): string {
  if (to === null) return `from ${clock(from)}`;
  const [a, b] = [clock(from), clock(to)]; const half = / [ap]m$/;
  return `${a.match(half)?.[0] === b.match(half)?.[0] ? a.replace(half, '') : a} to ${b}`;
}
