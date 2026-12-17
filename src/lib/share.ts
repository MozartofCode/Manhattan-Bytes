import { crowdDay, type Level } from './crowd.ts';
import { cuisineLabel } from './format.ts';
import { clock, type Moment } from './hours.ts';
import { MOODS, dish, kindOf, timeText, type Stop, type Wish } from './night.ts';
import type { Place } from './types.ts';

/**
 * What lands in a chat when someone shares: a small skyline made of emoji, like the map.
 * The busier a place is likely to be, the taller and redder its building. It's plain text, so it
 * looks right anywhere. Only emoji of one code point are used: the others can be narrower and break the grid.
 */
const SKY = '⬛'; const MOON = '🌙'; const SUN = '🌞';
const WALL: Record<Level | 'unknown', string> = { quiet: '🟩', steady: '🟨', packed: '🟥', unknown: '🟪' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The first match wins, so the more particular ones come first. */
const FOOD: [string, string[]][] = [
  ['🍕', ['pizza']], ['🥯', ['bagels', 'bagel']], ['🍔', ['burgers', 'burger']], ['🌭', ['hot dogs']], ['🌮', ['tacos', 'mexican', 'tex-mex']], ['🥟', ['dumplings', 'dim sum']], ['🍣', ['sushi', 'omakase']],
  ['🍜', ['ramen', 'noodles', 'soba', 'udon', 'vietnamese', 'chinese', 'taiwanese', 'thai', 'malaysian']], ['🥩', ['steakhouse', 'argentine', 'brazilian', 'barbecue']], ['🦞', ['seafood']], ['🍝', ['italian', 'italian american']],
  ['🍛', ['indian', 'pakistani', 'south asian']], ['🍱', ['japanese']], ['🍲', ['korean']], ['🥙', ['greek', 'falafel', 'halal', 'middle eastern', 'israeli', 'lebanese', 'turkish', 'mediterranean', 'egyptian']], ['🥘', ['spanish', 'moroccan', 'persian', 'ethiopian']],
  ['🥪', ['deli', 'sandwiches', 'jewish']], ['🥞', ['diner', 'brunch']], ['🥗', ['vegetarian', 'vegan']], ['🥐', ['french', 'bakery']],
];
const DRINK: [string, string[]][] = [['🍶', ['sake bar']], ['🍸', ['cocktails', 'speakeasy']], ['🍷', ['wine bar']], ['🥃', ['whiskey', 'whisky']], ['🍺', ['pub', 'beer bar', 'beer garden', 'irish', 'sports bar', 'bar']]];
const SWEET: [string, string[]][] = [['🍦', ['ice cream', 'gelato']], ['🥧', ['pie']], ['🍩', ['doughnuts']], ['🍪', ['cookies']], ['🧁', ['cupcakes']], ['🍫', ['chocolate']], ['🍬', ['candy']], ['🧋', ['bubble tea']], ['🍵', ['tea', 'matcha']], ['🍰', ['cheesecake', 'cakes', 'dessert']], ['🥐', ['bakery', 'french']], ['☕', ['coffee', 'cafe']]];
export function emojiFor(p: Place): string {
  const kind = kindOf(p); const [list, or] = kind === 'drinks' ? [DRINK, '🍸'] as const : kind === 'dessert' ? [SWEET, '🍰'] as const : [FOOD, '🍴'] as const;
  for (const c of p.cuisine) { const hit = list.find(([, words]) => words.includes(c)); if (hit) return hit[0]; } // what it's known for is listed first
  return or;
}

const HEIGHT: Record<Level, number> = { quiet: 2, steady: 3, packed: 4 };
/** Each stop is a building two windows wide, with what you'll have by the door. */
function street(stops: Stop[]): string {
  const rows: string[] = [];
  for (let y = 5; y >= 1; y--) rows.push(stops.map(({ place, crowd }) => { const wall = WALL[crowd?.name ?? 'unknown']; const tall = crowd ? HEIGHT[crowd.name] : 2; return y > tall ? SKY + SKY : y === 1 ? wall + emojiFor(place) : wall + wall; }).join(SKY));
  return [[...rows[0]].with(-2, MOON).join(''), ...rows.slice(1)].join('\n');
}

export function nightText(stops: Stop[], wish: Wish, url: string): string {
  const walk = stops.reduce((n, s) => n + s.walk, 0); const packed = stops.find((s) => s.crowd?.name === 'packed'); const unsure = stops.some((s) => !s.crowd);
  return ['Manhattan Bytes 🗽', `${MOODS[wish.mood]}, ${DAYS[wish.at.day]}`, '', street(stops), '',
    ...stops.map((s) => `${emojiFor(s.place)} ${timeText(s.arrive)}, ${s.place.name}`),
    `🚶 ${walk} min on foot${packed ? `, ${packed.place.name} likely packed` : unsure ? '' : ', none likely packed'}`, '', url].join('\n');
}

const WIDE = 8;
/** The place's day, from opening to closing, or one unlit tower when we don't know its hours. */
function day(p: Place, now: Moment): { grid: string; note: string | null } {
  const slots = crowdDay(p, now);
  if (!slots.length) { const s = SKY; const w = WALL.unknown; return { note: null, grid: [s + s + s + s + s + MOON + s, s + s + s + w + s + s + s, s + s + w + w + w + s + s, s + s + w + emojiFor(p) + w + s + s].join('\n') }; }
  const n = Math.min(WIDE, slots.length);
  const tops = Array.from({ length: n }, (_, i) => slots.slice(Math.floor((i * slots.length) / n), Math.floor(((i + 1) * slots.length) / n)).map((s) => s.crowd).reduce((a, b) => (b && (!a || b.level > a.level) ? b : a), null));
  const tall = tops.map((c) => (c ? 1 + Math.round(c.level * 3) : 0));
  const rows = [4, 3, 2, 1].map((y) => tops.map((c, i) => (c && y <= tall[i] ? WALL[c.name] : SKY)).join(''));
  const peak = slots.reduce((a, b) => ((b.crowd?.level ?? 0) > (a.crowd?.level ?? 0) ? b : a));
  const today = DAYS[now.minute < 300 ? (now.day + 6) % 7 : now.day];
  return { grid: [Array.from({ length: n }, (_, i) => (i === Math.max(0, n - 2) ? (peak.minute >= 1020 ? MOON : SUN) : SKY)).join(''), ...rows].join('\n'), note: `${today}, likely busiest around ${clock(peak.minute)}` };
}

export function placeText(p: Place, now: Moment, url: string): string {
  const { grid, note } = day(p, now); const order = p.orderThis[0];
  return ['Manhattan Bytes 🗽', `${p.name} ${emojiFor(p)}`, `${cuisineLabel(p)} in ${p.neighborhood}, ${'$'.repeat(p.priceLevel)}`, '', grid, '', ...(note ? [note] : []), ...(order ? [`👉 Try ${dish(order)}`] : []), ...(note || order ? [''] : []), url].join('\n');
}

/** Phones get their own share sheet; computers get it copied. The link is inside the text, because some apps keep only one of the two. */
export async function send(text: string, url: string): Promise<'copied' | 'sent' | null> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text }); return 'sent'; } catch { return null; } }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { window.prompt('Copy this link', url); return null; }
}
