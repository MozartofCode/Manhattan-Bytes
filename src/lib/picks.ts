import type { Place } from './types.ts';
import { openStatus, type Moment } from './hours.ts';
import { crowdAt } from './crowd.ts';
import { hardToWalkInto } from './near.ts';
import { quality } from './ranking.ts';

export interface Pick { why: string; place: Place }
type Fits = (p: Place) => boolean;
/** A shortcut under the search box: its name, and the words it searches for. */
export interface Option { label: string; words: string }
interface Occasion { name: string; slots: [why: string, fits: Fits][]; options: Option[] }

const cuisine = (...w: string[]): Fits => (p) => w.some((x) => p.cuisine.includes(x));
const best = (w: string): Fits => (p) => p.bestFor.includes(w);
const sweet: Fits = (p) => p.group === 'cafe-dessert';
const drinks: Fits = (p) => p.group === 'bar-drinks';
const bagels = cuisine('bagels');
/** Somewhere to eat a meal after noon. */
const meal: Fits = (p) => !sweet(p) && !drinks(p) && !cuisine('bagels', 'breakfast')(p);
const price = (from: number, to: number): Fits => (p) => p.priceLevel >= from && p.priceLevel <= to;
const all = (...f: Fits[]): Fits => (p) => f.every((x) => x(p));

const o = (label: string, words = label.toLowerCase()): Option => ({ label, words });
const [CHEAP, QUICK, SOLO, GROUPS, DATE, FANCY, DRINKS] = [o('Cheap', 'cheap eats'), o('Quick bite'), o('Solo'), o('Groups'), o('Date night'), o('Fancy'), o('Drinks')];

/** Each time of day answers three different needs, and offers the five shortcuts people want then. */
const OCCASIONS: Record<string, Occasion> = {
  breakfast: { name: 'breakfast', slots: [['Grab and go', all(bagels, price(1, 1))], ['Sit down', all(best('breakfast'), price(1, 2), (p) => !bagels(p) && !sweet(p))], ['Something sweet', sweet]],
    options: [o('Breakfast'), CHEAP, QUICK, SOLO, o('Bakery')] },
  brunch: { name: 'brunch', slots: [['Grab and go', all(bagels, price(1, 1))], ['Proper brunch', all(best('brunch'), price(2, 4))], ['Not brunch', all(meal, price(1, 2), (p) => !best('brunch')(p))]],
    options: [o('Brunch'), CHEAP, GROUPS, QUICK, SOLO] },
  lunch: { name: 'lunch', slots: [['Cheap and quick', all(meal, price(1, 1))], ['Sit down', all(meal, price(2, 2))], ['A long lunch', all(meal, price(3, 4))]],
    options: [QUICK, CHEAP, SOLO, GROUPS, o('Veggie')] },
  afternoon: { name: 'an afternoon stop', slots: [['Something sweet', sweet], ['A small bite', all(meal, price(1, 1))], ['An early drink', drinks]],
    options: [o('Dessert'), QUICK, CHEAP, DRINKS, SOLO] },
  dinner: { name: 'dinner', slots: [['Cheap and good', all(meal, price(1, 1))], ['An easy night out', all(meal, price(2, 2))], ['A treat', all(meal, price(3, 4))]],
    options: [DATE, CHEAP, GROUPS, FANCY, DRINKS] },
  late: { name: 'a late night', slots: [['A late bite', all(meal, price(1, 1))], ['Sit down', all(meal, price(2, 4))], ['A drink', drinks]],
    options: [o('Late night'), CHEAP, DRINKS, DATE, GROUPS] },
};

export function occasionAt({ day, minute }: Moment): Occasion {
  if (minute < 300 || minute >= 1290) return OCCASIONS.late;
  if (minute < 630) return OCCASIONS.breakfast;
  if (minute < 870) return day === 0 || day === 6 ? OCCASIONS.brunch : OCCASIONS.lunch;
  return minute < 1020 ? OCCASIONS.afternoon : OCCASIONS.dinner;
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((Math.imul(h, 2246822519) ^ (h >>> 13)) >>> 0) / 2 ** 32; };
const later = ({ day, minute }: Moment, by: number): Moment => ({ day: (day + Math.floor((minute + by) / 1440)) % 7, minute: (minute + by) % 1440 });

/**
 * Three places to go right now: open for another hour, not packed or about to be, and
 * no booking needed. Good places come up more, the order changes daily, and `turn`
 * moves on to the next ones.
 */
export function picksFor(places: Place[], now: Moment, turn = 0): Pick[] {
  const ready = places.filter((p) => p.status === 'open' && !hardToWalkInto(p)
    && openStatus(p.openingHours, now)?.open && openStatus(p.openingHours, later(now, 60))?.open
    && crowdAt(p, now)?.name !== 'packed' && crowdAt(p, later(now, 30))?.name !== 'packed');
  const rank = new Map(ready.map((p) => [p, quality(p) + hash(`${p.id}${now.day}`) * 0.3]));
  const picks: Pick[] = [];
  for (const [why, fits] of occasionAt(now).slots) {
    const fit = ready.filter((p) => fits(p) && !picks.some((x) => x.place === p)).sort((a, b) => rank.get(b)! - rank.get(a)!);
    if (!fit.length) continue;
    const at = turn % fit.length; const round = [...fit.slice(at), ...fit.slice(0, at)];
    // Three of the same thing, or three on the same block, isn't a choice.
    const fresh = round.find((p) => !picks.some((x) => x.place.cuisine[0] === p.cuisine[0] || x.place.neighborhood === p.neighborhood));
    picks.push({ why, place: fresh ?? round[0] });
  }
  return picks;
}

const ROUNDS = 4;
/** Enough for a tray that moves: the best three, then the next three, without repeats. */
export function trayFor(places: Place[], now: Moment): Pick[] {
  const seen = new Map<string, Pick>();
  for (let turn = 0; turn < ROUNDS; turn++) for (const x of picksFor(places, now, turn)) if (!seen.has(x.place.id)) seen.set(x.place.id, x);
  return [...seen.values()];
}
