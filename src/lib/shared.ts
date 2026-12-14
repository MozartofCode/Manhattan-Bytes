import { LEVELS, type Level } from './crowd.ts';
import { fresh, newTicket, save, type Mine, type Tally } from './reports.ts';

/**
 * Everyone's answers, kept in a small shared database (supabase/migrations). This key is meant
 * to be public: it can only call the four mb_* functions, and they never say who answered.
 * Only the published site talks to it; while developing, answers stay in the browser.
 */
const API = 'https://twtxvxynebwmmiyuibgv.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_lT3zYw42j4EyU-vtc-RvzA_UkCZuE6w';
const ON = Boolean(import.meta.env?.PROD);

async function call(name: string, body: object): Promise<unknown> {
  const r = await fetch(API + name, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.status === 204 ? null : r.json();
}

/** Sends one answer. False when it didn't arrive, or someone is tapping far too much. */
export async function say(ticket: string, place: string, answer: { busy: Level } | { again: boolean }): Promise<boolean> {
  if (!ON) return false;
  const what = 'busy' in answer ? { busy: LEVELS.findIndex((l) => l.name === answer.busy) } : answer;
  try { return (await call('mb_say', { ticket, place, ...what })) === true; } catch { return false; }
}
/** Takes answers back. True when they're gone, or were never sent. */
export async function forget(tickets: string[]): Promise<boolean> {
  if (!ON || !tickets.length) return true;
  try { for (let i = 0; i < tickets.length; i += 500) await call('mb_forget', { tickets: tickets.slice(i, i + 500) }); return true; } catch { return false; }
}

/** Where an answer ended up: with everyone's, only in this browser, or nowhere. */
export type Kept = 'shared' | 'here' | 'nowhere';
/** Records a tap: remembers it here at once, then sends, changes or takes back the shared copy. */
export function record(id: string, was: Mine, next: Mine): { mine: Mine; done: Promise<Kept> } {
  const mine: Mine = { ...next }; const gone: string[] = []; const sent: Promise<boolean>[] = [];
  if (next.busy !== was.busy) {
    const same = fresh(was, Date.now())?.ticket; // after an hour it's a new answer, not a change of mind
    if (next.busy) { const ticket = same ?? newTicket(); mine.busy = { ...next.busy, ticket }; sent.push(say(ticket, id, { busy: next.busy.level })); } else if (same) gone.push(same);
  }
  if (next.again !== was.again) {
    const same = was.again?.ticket;
    if (next.again) { const ticket = same ?? newTicket(); mine.again = { ...next.again, ticket }; sent.push(say(ticket, id, { again: next.again.yes })); } else if (same) gone.push(same);
  }
  const here = save(id, mine);
  if (gone.length) sent.push(forget(gone));
  return { mine, done: Promise.all(sent).then((x) => (x.every(Boolean) ? 'shared' : here ? 'here' : 'nowhere')) };
}

type Votes = Map<string, [yes: number, total: number]>;
type Rooms = Map<string, { level: Level; people: number; since: number }>;
export interface Heard { votes: Votes; rooms: Rooms }
export const NOTHING: Heard = { votes: new Map(), rooms: new Map() };
/** What the card says about one place. */
export function toldOf({ votes, rooms }: Heard, id: string, now: number): Tally {
  const v = votes.get(id); const r = rooms.get(id); const minutes = r ? Math.max(0, Math.floor((now - r.since) / 60_000)) : 60;
  return { again: v ? { yes: v[0], total: v[1] } : null, live: r && minutes < 60 ? { level: r.level, people: r.people, minutes } : null };
}

/** Reads what came back, skipping anything that isn't what we asked for. */
export function read(raw: unknown, now: number): Heard {
  const { again, busy } = (raw ?? {}) as { again?: Record<string, [number, number]>; busy?: [string, number, number, number][] };
  return {
    votes: new Map(Object.entries(again ?? {}).filter(([, v]) => v[1] > 0 && v[0] <= v[1])),
    rooms: new Map((busy ?? []).filter((x) => LEVELS[x[1]]).map(([id, l, people, minutes]) => [id, { level: LEVELS[l].name, people, since: now - minutes * 60_000 }])),
  };
}

export const ready = ON;
export const hear = async () => read(await call('mb_heard', {}), Date.now());
