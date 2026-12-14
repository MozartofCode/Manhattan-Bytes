import type { Place } from './types.ts';
import type { Moment } from './hours.ts';
import { openStatus } from './hours.ts';
import { crowdAt } from './crowd.ts';

export interface Spot { lat: number; lng: number }

export const metresBetween = (a: Spot, b: Spot) => Math.hypot((a.lng - b.lng) * 84300, (a.lat - b.lat) * 111000);
/** Straight-line distance, stretched for the street grid, at an ordinary walking pace. */
export const walkMinutes = (a: Spot, b: Spot) => Math.max(1, Math.round((metresBetween(a, b) * 1.3) / 80));
export const distanceText = (a: Spot, b: Spot) => {
  const min = walkMinutes(a, b);
  return min <= 45 ? `${min} min walk` : `${(metresBetween(a, b) / 1609).toFixed(1)} mi`;
};

const REACH = 20; // minutes on foot
const ENOUGH = 3;

/** Booked out weeks ahead, invitation only, or known for very long waits: no use to someone who is hungry now. */
export const hardToWalkInto = (p: Place) => (!p.researched && p.priceLevel === 4) || (p.goodToKnow ?? []).some((t) =>
  (/^(tables open|book(ing)? |invitation|set menu)/i.test(t) && !/skip the wait|weekend|parlor|in back/i.test(t)) || /waits? of|lines of|leave your name/i.test(t));

/** Open, not packed, and close: the nearest first. `walkIn` also leaves out places you can't just turn up at. */
export function nearby(list: Place[], here: Spot, now: Moment, walkIn = false): { matches: Place[]; note?: string } {
  const by = [...list].sort((a, b) => metresBetween(a, here) - metresBetween(b, here));
  // "Open" must be known, not assumed, before we send someone walking.
  const good = by.filter((p) => openStatus(p.openingHours, now)?.open === true && crowdAt(p, now)?.name !== 'packed' && !(walkIn && hardToWalkInto(p)));
  if (!good.length) return { matches: by, note: by.length ? 'Everything here is packed or closed. Nearest first.' : undefined };
  const close = good.filter((p) => walkMinutes(p, here) <= REACH);
  if (close.length >= ENOUGH) return { matches: close };
  const some = good.slice(0, 8);
  return { matches: some, note: close.length ? 'Not much within a 20 minute walk, so some are farther.' : 'Nothing within a 20 minute walk. These are the nearest.' };
}

const SWEETS_OR_DRINKS = ['cafe-dessert', 'bar-drinks'];
/** Somewhere like it, a short walk away and about the same price, that you can walk into now and that will still be open in an hour. */
export function backup(p: Place, all: Place[], now: Moment): Place | null {
  const soon = { day: (now.day + (now.minute >= 1380 ? 1 : 0)) % 7, minute: (now.minute + 60) % 1440 };
  const kind = (x: Place) => (SWEETS_OR_DRINKS.includes(x.group) ? x.group : 'meal');
  const cost = (x: Place) => walkMinutes(p, x) + Math.abs(x.priceLevel - p.priceLevel) * 4
    + (x.cuisine.some((c) => p.cuisine.includes(c)) ? 0 : x.group === p.group ? 6 : 14);
  return all.filter((x) => x.id !== p.id && x.status === 'open' && !hardToWalkInto(x) && Math.abs(x.priceLevel - p.priceLevel) <= 1 && kind(x) === kind(p) && walkMinutes(p, x) <= REACH
    && openStatus(x.openingHours, now)?.open && openStatus(x.openingHours, soon)?.open && crowdAt(x, now)?.name !== 'packed')
    .sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

/**
 * Asks the browser once where the visitor is. The answer stays in this page's memory:
 * it is never saved, never put in a link, and we never receive it.
 */
export const whereAmI = () => new Promise<Spot>((ok, no) => {
  if (!('geolocation' in navigator)) { no(new Error('This browser can’t share a location.')); return; }
  navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
    (e) => no(new Error(e.code === e.PERMISSION_DENIED ? 'Location is turned off for this site. Try searching a neighborhood instead.' : 'Couldn’t find where you are. Try again, or search a neighborhood.')),
    { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
  );
});
