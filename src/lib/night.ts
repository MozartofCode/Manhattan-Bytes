import { crowdAt, type Crowd } from './crowd.ts';
import { cuisineLabel } from './format.ts';
import { clock, openStatus, type Moment } from './hours.ts';
import { hardToWalkInto, metresBetween, walkMinutes } from './near.ts';
import { quality } from './ranking.ts';
import type { Place } from './types.ts';

/** An evening out: dinner, then drinks and dessert a short walk apart, each open when you get there. */
export type Kind = 'dinner' | 'drinks' | 'dessert';
export type Mood = 'date' | 'friends' | 'classic' | 'easy';
export type Budget = 'cheap' | 'mid' | 'splurge';
export type After = 'both' | 'drinks' | 'dessert';
export interface Wish { mood: Mood; budget: Budget; area: string; after: After; at: Moment }
export interface Stop { kind: Kind; place: Place; arrive: Moment; /** Minutes on foot from the stop before. */ walk: number; crowd: Crowd | null; open: boolean }

export const MOODS: Record<Mood, string> = { date: 'A date night', friends: 'A night with friends', classic: 'A classic New York night', easy: 'An easy night' };
export const BUDGETS: Record<Budget, string> = { cheap: 'on the cheap', mid: 'mid-range', splurge: 'as a splurge' };
export const AFTERS: Record<After, string> = { both: 'drinks and dessert', drinks: 'just drinks', dessert: 'just dessert' };
export const DINNER_TIMES = [1020, 1050, 1080, 1110, 1140, 1170, 1200, 1230, 1260, 1290];
export const ANYWHERE = 'anywhere';

export const kindOf = (p: Place): Kind => (p.group === 'bar-drinks' ? 'drinks' : p.group === 'cafe-dessert' ? 'dessert' : 'dinner');
const after = ({ day, minute }: Moment, by: number): Moment => ({ day: (day + Math.floor((minute + by) / 1440)) % 7, minute: (minute + by) % 1440 });
/** How long people stay, and the least time worth walking in for. */
const STAY: Record<Kind, number> = { dinner: 90, drinks: 75, dessert: 40 };
const LEAST: Record<Kind, number> = { dinner: 75, drinks: 45, dessert: 20 };
const NEAR = 12;
const has = (p: Place, words: string[]) => words.filter((w) => p.vibe.includes(w) || p.tags.includes(w) || p.bestFor.includes(w) || p.cuisine.includes(w)).length;

const SUITS: Record<Mood, Record<Kind, [yes: string[], no: string[]]>> = {
  date: { dinner: [['date night', 'intimate', 'romantic', 'candlelit', 'cozy', 'dim'], ['counter', 'loud', 'quick bite', 'family', 'no-frills']], drinks: [['cocktails', 'wine bar', 'speakeasy', 'date night', 'intimate', 'moody', 'jazz'], ['pub', 'beer bar', 'arcade', 'cheap']], dessert: [['date night', 'ice cream', 'gelato', 'italian', 'french', 'late night'], ['candy', 'snacks']] },
  friends: { dinner: [['group dinner', 'buzzy', 'loud', 'korean', 'barbecue', 'groups', 'outdoor'], ['intimate', 'quiet', 'formal', 'counter', 'omakase', 'solo', 'quick bite']], drinks: [['pub', 'beer bar', 'beer garden', 'bar', 'arcade', 'group dinner', 'live-music', 'outdoor'], ['intimate', 'quiet']], dessert: [['ice cream', 'cookies', 'pie', 'late night'], ['tea']] },
  classic: { dinner: [['iconic', 'classic', 'visitors', 'old-school', 'historic', 'steakhouse', 'pizza', 'jewish'], []], drinks: [['iconic', 'classic', 'historic', 'old-school', 'speakeasy', 'jazz', 'visitors', 'pub'], []], dessert: [['classic', 'iconic', 'old-school', 'visitors', 'cheesecake', 'bakery', 'cupcakes'], []] },
  easy: { dinner: [['casual', 'cozy', 'comfort-food', 'old-school', 'ramen', 'pizza', 'noodles', 'warm'], ['special occasion', 'formal', 'reservation', 'tasting-menu']], drinks: [['wine bar', 'pub', 'cozy', 'bar'], ['loud']], dessert: [['ice cream', 'cookies', 'casual', 'bakery'], []] },
};
/** How far each price level is from what they asked for: [none, $, $$, $$$, $$$$]. */
const PRICE: Record<Budget, number[]> = { cheap: [9, 0, 0.25, 9, 9], mid: [9, 0.3, 0, 0.15, 9], splurge: [9, 9, 9, 0.1, 0] };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((Math.imul(h, 2246822519) ^ (h >>> 13)) >>> 0) / 2 ** 32; };

const BREAKFAST = ['bagels', 'breakfast', 'sandwiches', 'juice', 'salad'];
/** Right for this evening at all, wherever it is in the night. */
function suits(p: Place, w: Wish, soon: boolean): boolean {
  if (p.status !== 'open' || !p.openingHours || p.bookAhead) return false;
  const kind = kindOf(p);
  if (kind === 'dessert') return p.bestFor.includes('dessert');
  if (kind === 'drinks') return p.priceLevel <= (w.budget === 'cheap' ? 2 : 4);
  return PRICE[w.budget][p.priceLevel] < 9 && !BREAKFAST.includes(p.cuisine[0]) && !(soon && hardToWalkInto(p));
}
/** How well it suits them, around 0.6 to 1.8. Places we can say something about come up a little more. */
function fit(p: Place, w: Wish, seed: number): number {
  const kind = kindOf(p); const [yes, no] = SUITS[w.mood][kind];
  return quality(p) + 0.22 * Math.min(3, has(p, yes)) - 0.25 * has(p, no) - (kind === 'dinner' ? PRICE[w.budget][p.priceLevel] : kind === 'drinks' && w.budget === 'splurge' && p.priceLevel < 2 ? 0.4 : 0)
    + (p.orderThis.length ? 0.08 : 0) + (p.line ? 0.06 : 0) + 0.22 * hash(`${p.id}${w.at.day}${seed}`)
    + (kind === 'dinner' && w.area === ANYWHERE ? 0.45 * hash(`${p.neighborhood}${w.at.day}${seed}`) : 0); // or the East Village would win every night
}
const ORDERS: Record<After, Kind[][]> = { both: [['dinner', 'drinks', 'dessert'], ['dinner', 'dessert', 'drinks']], drinks: [['dinner', 'drinks']], dessert: [['dinner', 'dessert']] };
const lasts = (p: Place, at: Moment) => Boolean(openStatus(p.openingHours, at)?.open && openStatus(p.openingHours, after(at, LEAST[kindOf(p)]))?.open);
const round5 = (m: number) => Math.ceil(m / 5) * 5;

/** When you'd reach each stop, if everything goes to plan. */
export function schedule(places: Place[], at: Moment): Stop[] {
  let t = 0;
  return places.map((place, i) => {
    const walk = i ? walkMinutes(places[i - 1], place) : 0;
    if (i) t += round5(STAY[kindOf(places[i - 1])] + walk);
    const arrive = after(at, t);
    return { kind: kindOf(place), place, arrive, walk, crowd: crowdAt(place, arrive), open: lasts(place, arrive) };
  });
}
/** Whether a whole evening works, and how good it is. */
function worth(places: Place[], fits: Map<string, number>, at: Moment): number | null {
  let sum = 0;
  for (const s of schedule(places, at)) {
    if (!s.open) return null;
    sum += fits.get(s.place.id)! * (s.kind === 'dinner' ? 1.3 : 1) - 0.03 * s.walk - (s.crowd?.name === 'packed' ? 0.35 : 0);
  }
  return sum - (places[1] && places[2] && kindOf(places[1]) === 'dessert' ? 0.25 : 0);
}

/** The best evening for what they asked. `seed` turns over to another one; `soon` means there's no time to book. */
export function planNight(all: Place[], w: Wish, seed = 0, soon = false, not: string[] = []): Place[] | null {
  const usable = all.filter((p) => suits(p, w, soon) && !not.includes(p.id));
  const fits = new Map(usable.map((p) => [p.id, fit(p, w, seed)]));
  const best = (list: Place[], n: number) => list.sort((a, b) => fits.get(b.id)! - fits.get(a.id)!).slice(0, n);
  const dinners = best(usable.filter((p) => kindOf(p) === 'dinner' && (w.area === ANYWHERE || p.neighborhood === w.area) && lasts(p, w.at)), 50);
  for (const reach of [NEAR, 20, 30]) {
    let top: [number, Place[]] | null = null;
    for (const d of dinners) {
      const close = (k: Kind) => best(usable.filter((p) => kindOf(p) === k && metresBetween(d, p) * 1.3 / 80 <= reach), 10);
      const near: Record<Kind, Place[]> = { dinner: [d], drinks: w.after === 'dessert' ? [] : close('drinks'), dessert: w.after === 'drinks' ? [] : close('dessert') };
      for (const order of ORDERS[w.after]) for (const a of near[order[1]]) for (const b of order[2] ? near[order[2]] : [null]) {
        if (b && walkMinutes(a, b) > reach) continue;
        const places = b ? [d, a, b] : [d, a]; const value = worth(places, fits, w.at);
        if (value !== null && (!top || value > top[0])) top = [value, places];
      }
    }
    if (top) return top[1];
  }
  return null;
}

/** The next best place for one stop, with the others left as they are. */
export function swap(all: Place[], w: Wish, now: Place[], i: number, not: string[], soon = false): Place | null {
  const kind = kindOf(now[i]);
  const list = all.filter((p) => kindOf(p) === kind && suits(p, w, soon) && p.id !== now[i].id && !not.includes(p.id) && (kind !== 'dinner' || w.area === ANYWHERE || p.neighborhood === w.area));
  const fits = new Map([...list, ...now].map((p) => [p.id, fit(p, w, 0)]));
  for (const reach of [NEAR, 20]) {
    let top: [number, Place] | null = null;
    for (const p of list) {
      if ([now[i - 1], now[i + 1]].some((x) => x && walkMinutes(x, p) > reach)) continue;
      const value = worth(now.map((x, k) => (k === i ? p : x)), fits, w.at);
      if (value !== null && (!top || value > top[0])) top = [value, p];
    }
    if (top) return top[1];
  }
  return null;
}

/** Tonight at seven, or sooner than that if the evening is already under way. */
export function dinnerTime({ day, minute }: Moment): Moment {
  if (minute < 1120) return { day, minute: 1140 };
  const next = DINNER_TIMES.find((t) => t >= minute + 20);
  return next ? { day, minute: next } : { day: (day + 1) % 7, minute: 1140 };
}
/** Too late to book: dinner is today and within two hours. */
export const isSoon = (at: Moment, live: Moment) => at.day === live.day && at.minute - live.minute < 120 && at.minute >= live.minute;
/** Neighborhoods where dinner offers a real choice. */
export function areasOf(all: Place[]): string[] {
  const n = new Map<string, number>(); for (const p of all) if (kindOf(p) === 'dinner' && p.openingHours) n.set(p.neighborhood, (n.get(p.neighborhood) ?? 0) + 1);
  return [...n].filter(([, c]) => c >= 8).map(([a]) => a).sort();
}

const THE = /^((Upper|Lower) (East|West) Side|Financial District|(East|West) Village)$/;
export const areaText = (a: string) => (THE.test(a) ? `the ${a}` : a);
/** "Pork Buns" reads as "the pork buns", but "Pad Thai" keeps its capitals. */
export const dish = (s: string) => { const t = s.replace(/\s*\(.*\)/, '').replace(/^(the|an?) /i, ''); return `the ${/[A-Z]/.test(t.slice(1)) ? t : t.charAt(0).toLowerCase() + t.slice(1)}`; };
const DRINK: [string, string][] = [['cocktails', 'cocktails'], ['speakeasy', 'cocktails'], ['wine bar', 'wine'], ['sake bar', 'sake'], ['whiskey', 'whiskey'], ['whisky', 'whisky'], ['beer bar', 'a beer'], ['beer garden', 'a beer'], ['pub', 'a pint'], ['irish', 'a pint']];
const SWEET: [string, string][] = [['ice cream', 'ice cream'], ['gelato', 'gelato'], ['cheesecake', 'cheesecake'], ['pie', 'pie'], ['cookies', 'cookies'], ['cupcakes', 'cupcakes'], ['doughnuts', 'doughnuts'], ['cakes', 'cake'], ['chocolate', 'chocolate']];
const WORDS = ['No', 'One', 'Two', 'Three'];
const what = ({ kind, place }: Stop) => (kind === 'dinner' ? (place.orderThis[0] ? dish(place.orderThis[0]) : 'dinner')
  : (kind === 'drinks' ? DRINK : SWEET).find(([c]) => place.cuisine.includes(c))?.[1] ?? (kind === 'drinks' ? 'a drink' : place.researched && place.orderThis[0] ? dish(place.orderThis[0]) : 'something sweet'));

/** Why this evening, in two sentences: how it hangs together, and what you'll have. */
export function story(stops: Stop[]): [string, string] {
  const areas = [...new Set(stops.map((s) => s.place.neighborhood))]; const walk = stops.reduce((n, s) => n + s.walk, 0);
  const where = areas.length === 1 ? `${/Side$/.test(areas[0]) ? 'on' : 'in'} ${areaText(areas[0])}` : areas.length === 2 ? `between ${areaText(areas[0])} and ${areaText(areas[1])}` : `from ${areaText(areas[0])} to ${areaText(areas.at(-1)!)}`;
  const packed = stops.filter((s) => s.crowd?.name === 'packed'); const shut = stops.find((s) => !s.open);
  const crowds = shut ? `but ${shut.place.name} may be closed by then` : packed.length ? `though ${packed[0].place.name} will likely be packed` : 'none likely to be packed when you arrive';
  const last = stops.length - 1;
  const tell = stops.map((s, i) => (i === 0 ? `Start with ${what(s)} at ${s.place.name}` : i < last ? `move on to ${s.place.name} for ${what(s)}` : `end with ${what(s)} at ${s.place.name}`));
  return [`${WORDS[stops.length]} stop${last ? 's' : ''} ${where}, ${walk} minute${walk === 1 ? '' : 's'} on foot in all, ${crowds}.`, `${tell.length < 3 ? tell.join(' and ') : `${tell.slice(0, -1).join(', ')} and ${tell.at(-1)}`}.`];
}
/** One line under a stop. */
export const stopText = ({ kind, place, arrive }: Stop) => `${cuisineLabel(place)}${kind === 'dinner' && place.priceLevel >= 3 ? ', worth booking' : `, ${(openStatus(place.openingHours, arrive)?.text ?? 'hours unknown').replace(/^Open until/, 'until').replace('Open 24 hours', 'open all night').replace(/^C/, 'c')}`}`;

/** A gentle arc from stop to stop. Not a route: it shows the order of the evening, not which streets to take. */
export function arc(places: Place[]): [number, number][] {
  const out: [number, number][] = [];
  places.slice(1).forEach((b, i) => {
    const a = places[i]; const side = i % 2 ? -1 : 1; const bend = 0.2 * side;
    const mx = (a.lng + b.lng) / 2 - (b.lat - a.lat) * 1.32 * bend; const my = (a.lat + b.lat) / 2 + ((b.lng - a.lng) / 1.32) * bend;
    for (let k = i ? 1 : 0; k <= 24; k++) { const t = k / 24; const u = 1 - t; out.push([u * u * a.lng + 2 * u * t * mx + t * t * b.lng, u * u * a.lat + 2 * u * t * my + t * t * b.lat]); }
  });
  return out;
}

/** Five letters that stand for a name, so a whole evening fits in a short link. A test checks that no two places share one. */
const code = (s: string) => Math.floor(hash(s) * 36 ** 5).toString(36).padStart(5, '0');
const keys = <T extends string>(of: Record<T, string>) => Object.keys(of) as T[];
/** A plan fits in a link, after the #, which browsers never send to a server: #n=places-day and time-kind, budget, after(-neighborhood) */
export const nightHash = (ids: string[], w: Wish) => `#n=${[...ids.map(code), `${w.at.day}${String(w.at.minute).padStart(4, '0')}`, `${keys(MOODS).indexOf(w.mood)}${keys(BUDGETS).indexOf(w.budget)}${keys(AFTERS).indexOf(w.after)}`, ...(w.area === ANYWHERE ? [] : [code(w.area)])].join('-')}`;
export function readNight(link: string, all: Place[]): { ids: string[]; wish: Wish } | null {
  const m = link.match(/^#n=([a-z0-9]{5}(?:-[a-z0-9]{5}){1,2})-([0-6])(\d{4})-([0-3])([0-2])([0-2])(?:-([a-z0-9]{5}))?$/); if (!m || Number(m[3]) >= 1440) return null;
  const ids = [...new Set(m[1].split('-'))].flatMap((c) => all.find((p) => code(p.id) === c)?.id ?? []); if (ids.length < 2) return null;
  return { ids, wish: { mood: keys(MOODS)[Number(m[4])], budget: keys(BUDGETS)[Number(m[5])], after: keys(AFTERS)[Number(m[6])], area: areasOf(all).find((a) => code(a) === m[7]) ?? ANYWHERE, at: { day: Number(m[2]), minute: Number(m[3]) } } };
}
export const timeText = (m: Moment) => clock(m.minute);
