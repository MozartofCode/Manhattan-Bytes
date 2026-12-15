import { crowdAt, type Crowd } from './crowd.ts';
import { clock, openStatus, type Moment } from './hours.ts';
import { hardToWalkInto } from './near.ts';
import { quality } from './ranking.ts';
import { tripTo, type Reach, type Start, type Subway } from './subway.ts';
import type { Place } from './types.ts';

/** Somewhere everyone can get to: each person's minutes, and how it will be when the last one walks in. */
export interface Meeting { place: Place; minutes: number[]; longest: number; arrive: Moment; crowd: Crowd | null }
export const MOST = 5;
/** How many places light up: the middle ground, not the whole island. */
export const FAIREST = 60;

const later = ({ day, minute }: Moment, by: number): Moment => ({ day: (day + Math.floor((minute + by) / 1440)) % 7, minute: (minute + by) % 1440 });
const STAY = 60;
/** Nobody said they'd split a steakhouse bill, so dear places need a better reason. */
const DEAR = [0, 0, 0, 3, 9];
/** At meal times people want a meal, so a bar or a bakery has to be a lot handier. */
const offMeal = (p: Place, { minute }: Moment) => {
  if (p.group === 'bar-drinks') return minute >= 300 && minute < 900 ? 14 : minute >= 1020 && minute < 1260 ? 9 : 0;
  return p.group === 'cafe-dessert' && ((minute >= 690 && minute < 870) || (minute >= 1050 && minute < 1290)) ? 9 : 0;
};

/**
 * The fairest places first. What counts most is the longest trip, then how uneven the trips are,
 * then everyone's total; a better place is worth a few minutes more. `planned` means the moment is
 * when they meet, so there's time to book. Otherwise everyone leaves at that moment.
 */
export function meet(net: Subway, all: Place[], people: Reach[], now: Moment, planned = false): Meeting[] {
  const fair: [number, Meeting][] = [];
  for (const place of all) {
    if (place.status === 'closed' || !place.openingHours || (!planned && hardToWalkInto(place))) continue;
    const minutes = people.map((r) => tripTo(net, r, place).minutes);
    const longest = Math.max(...minutes); const arrive = planned ? now : later(now, longest);
    if (!openStatus(place.openingHours, arrive)?.open || !openStatus(place.openingHours, later(arrive, STAY))?.open) continue;
    const crowd = crowdAt(place, arrive);
    const cost = longest + 0.5 * (longest - Math.min(...minutes)) + 0.4 * (minutes.reduce((a, b) => a + b) / minutes.length)
      + offMeal(place, arrive) + DEAR[place.priceLevel] - 22 * quality(place) + (crowd?.name === 'packed' ? (planned ? 4 : 12) : crowd?.name === 'steady' ? 2 : 0);
    fair.push([cost, { place, minutes, longest, arrive, crowd }]);
  }
  fair.sort((a, b) => a[0] - b[0]);
  // Eight places on one block isn't a choice, so the first few spread out a little.
  const first: Meeting[] = []; const pool = fair.slice(0, 80);
  while (first.length < 8 && pool.length) {
    const cost = ([c, m]: [number, Meeting]) => c + 2.5 * first.filter((x) => x.place.neighborhood === m.place.neighborhood).length + 2 * first.filter((x) => x.place.cuisine[0] === m.place.cuisine[0]).length;
    const i = pool.reduce((b, x, k) => (cost(x) < cost(pool[b]) ? k : b), 0); first.push(pool.splice(i, 1)[0][1]);
  }
  return [...first, ...fair.slice(0, FAIREST).map((x) => x[1]).filter((m) => !first.includes(m))].slice(0, FAIREST);
}

const about = (m: number) => Math.round(m / 5) * 5;
const list = (s: string[]) => (s.length < 2 ? s.join() : `${s.slice(0, -1).join(', ')} and ${s.at(-1)}`);
const THE = /^((Upper|Lower) (East|West) Side|Financial District|(East|West) Village|Civic Center)$/;
const from = (s: Start) => (THE.test(s.label) ? `the ${s.label}` : s.label);
/** "18 min from Astoria and 21 from Park Slope", or just the longest when there are many. */
export function tripsText(minutes: number[], starts: Start[]): string {
  if (minutes.length > 3) return `nobody travels more than ${Math.max(...minutes)} min`;
  return list(minutes.map((m, i) => `${m}${i ? '' : ' min'} from ${from(starts[i])}`));
}
/** "Brisket" reads as "the brisket", but "Pad Thai" keeps its capitals. */
const dish = (s: string) => { const t = s.replace(/\s*\(.*\)/, '').replace(/^(the|an?) /i, ''); return /[A-Z]/.test(t.slice(1)) ? t : t.charAt(0).toLowerCase() + t.slice(1); };

/** Why here, in two sentences: is it fair, and what happens when you get there. */
export function why({ place, minutes, longest, arrive, crowd }: Meeting, starts: Start[]): [string, string] {
  const gap = longest - Math.min(...minutes); const both = minutes.length === 2 ? 'both of you' : 'everyone';
  const fair = gap <= 5 ? `An even trip for ${both}` : gap <= 12 ? `A fair trip for ${both}` : `The best balance for ${both}`;
  const open = openStatus(place.openingHours, arrive)!.text.replace('Open 24 hours', 'open all night').replace('Open until', 'open until');
  const busy = `${crowd ? `${crowd.name} around ${clock((about(arrive.minute)) % 1440)} and ` : ''}${open}`;
  return [`${fair}: ${tripsText(minutes, starts)}.`, `Expect it ${busy}${place.orderThis[0] ? `, and try the ${dish(place.orderThis[0])}` : ''}.`];
}

/** A plan fits in a link, after the #, which browsers never send to a server. */
export interface Plan { starts: string[]; at: Moment | null }
export const planHash = ({ starts, at }: Plan) => (starts.length ? `#meet=${starts.join('+')}${at ? `&at=${at.day}-${at.minute}` : ''}` : '');
export function readPlan(hash: string): Plan | null {
  const m = hash.match(/^#meet=([a-z0-9+-]+)(?:&at=([0-6])-(\d{1,4}))?$/); if (!m) return null;
  const minute = Number(m[3]);
  return { starts: [...new Set(m[1].split('+').filter(Boolean))].slice(0, MOST), at: m[2] && minute < 1440 ? { day: Number(m[2]), minute } : null };
}
