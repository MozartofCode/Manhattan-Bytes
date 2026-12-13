import { nycNow } from './hours.ts';

/** Map colors at one moment. The city stays dark enough all day for the lights to read. */
export interface Sky {
  land: string; park: string; water: string; roadS: string; roadM: string; roadL: string;
  away: string; awayO: number; glow: string; glowO: number; shore: string; shoreO: number;
  low: string; mid: string; high: string; street: string; hood: string; halo: string;
  /** The time slider's track, brighter than the map so the day reads at a glance. */
  track: string;
}

const NIGHT: Sky = { land: '#0c101b', park: '#0c2420', water: '#06171f', roadS: '#1a2236', roadM: '#26304a', roadL: '#2a3552', away: '#05080e', awayO: 0.82, glow: '#3f7fa8', glowO: 0.5, shore: '#7fb4d6', shoreO: 0.4, low: '#121828', mid: '#1a2238', high: '#28345a', street: '#66718f', hood: '#8792b3', halo: '#0a0e18', track: '#232c55' };
const DAWN: Sky = { land: '#23243c', park: '#1f3a3a', water: '#202f4c', roadS: '#333655', roadM: '#46466a', roadL: '#514f74', away: '#121427', awayO: 0.8, glow: '#e0908f', glowO: 0.55, shore: '#f3bba9', shoreO: 0.5, low: '#2b2d4c', mid: '#3a3c60', high: '#565280', street: '#a3a3c4', hood: '#c3bdd8', halo: '#17182b', track: '#d58a94' };
const MORNING: Sky = { land: '#3a4c6c', park: '#2f6560', water: '#2a5f80', roadS: '#4f648a', roadM: '#6279a3', roadL: '#6f87b2', away: '#1e2d48', awayO: 0.76, glow: '#9fdcf7', glowO: 0.55, shore: '#d8f2ff', shoreO: 0.6, low: '#455980', mid: '#556b97', high: '#7a93c4', street: '#cbd7f0', hood: '#e1e9fa', halo: '#27364f', track: '#9ccdf0' };
const AFTERNOON: Sky = { land: '#303f59', park: '#285751', water: '#234e67', roadS: '#425373', roadM: '#53668a', roadL: '#5f7397', away: '#18233a', awayO: 0.78, glow: '#7dc1e0', glowO: 0.5, shore: '#bfe2f5', shoreO: 0.5, low: '#394a6b', mid: '#485b80', high: '#677dac', street: '#b7c4df', hood: '#d2dcf1', halo: '#1f2b40', track: '#77add6' };
const GOLDEN: Sky = { land: '#332d40', park: '#344a42', water: '#2d3e57', roadS: '#514457', roadM: '#6b5562', roadL: '#7b6068', away: '#191522', awayO: 0.78, glow: '#f5a65f', glowO: 0.6, shore: '#ffd3a3', shoreO: 0.6, low: '#433a4f', mid: '#5c4a60', high: '#916a70', street: '#cdb9bd', hood: '#ead5cf', halo: '#211c2b', track: '#f3a85d' };
const DUSK: Sky = { land: '#1a1930', park: '#17302f', water: '#15203d', roadS: '#2a2947', roadM: '#3b375d', roadL: '#46406a', away: '#0b0b18', awayO: 0.8, glow: '#a974c9', glowO: 0.55, shore: '#d7aee3', shoreO: 0.5, low: '#211f3c', mid: '#2f2b50', high: '#4a3f74', street: '#8f88ad', hood: '#aea5cb', halo: '#111020', track: '#7a519c' };

/** Sunrise and sunset in New York, in minutes of the local day (good to a few minutes). */
export function sunTimes(date = new Date()) {
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const rad = Math.PI / 180;
  const b = (2 * Math.PI * (day - 81)) / 364;
  const equation = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const tilt = 23.45 * rad * Math.sin(b);
  const half = (4 * Math.acos((Math.sin(-0.833 * rad) - Math.sin(40.77 * rad) * Math.sin(tilt)) / (Math.cos(40.77 * rad) * Math.cos(tilt)))) / rad;
  const utc = date.getUTCHours() * 60 + date.getUTCMinutes();
  const offset = ((nycNow(date).minute - utc - 720 + 2880) % 1440) - 720; // -300 in winter, -240 in summer
  const noon = 720 + 4 * 73.97 - equation + offset;
  return { rise: Math.round(noon - half), set: Math.round(noon + half) };
}

const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map((i) => {
  const x = parseInt(a.slice(i, i + 2), 16); const y = parseInt(b.slice(i, i + 2), 16);
  return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
}).join('');

export type Phase = 'night' | 'sunrise' | 'day' | 'sunset';
type Sun = ReturnType<typeof sunTimes>;

export function skyAt(minute: number, { rise, set }: Sun): Sky {
  const stops: [number, Sky][] = [[0, NIGHT], [rise - 70, NIGHT], [rise, DAWN], [rise + 75, MORNING], [rise + 180, MORNING], [(rise + set) / 2 + 60, AFTERNOON], [set - 100, AFTERNOON], [set - 30, GOLDEN], [set + 15, DUSK], [set + 75, NIGHT], [1440, NIGHT]];
  const i = stops.findIndex(([m], n) => n > 0 && minute <= m);
  const [m0, a] = stops[i - 1]; const [m1, b] = stops[i];
  const t = m1 > m0 ? (minute - m0) / (m1 - m0) : 0;
  return Object.fromEntries((Object.keys(a) as (keyof Sky)[]).map((k) => {
    const x = a[k]; const y = b[k];
    return [k, typeof x === 'number' ? x + ((y as number) - x) * t : mix(x, y as string, t)];
  })) as unknown as Sky;
}

export const phaseAt = (minute: number, { rise, set }: Sun): Phase =>
  Math.abs(minute - rise) < 45 ? 'sunrise' : Math.abs(minute - set) < 50 ? 'sunset' : minute > rise && minute < set ? 'day' : 'night';
