import { metresBetween, type Spot } from './near.ts';
import type { Moment } from './hours.ts';

/**
 * Trips by train and on foot, worked out in the browser from a small timetable (data/subway.json):
 * how long each hop takes and how often trains come, for four kinds of hour. Typical times, not live ones.
 */
type Station = [id: number, name: string, lines: string, boro: string, lat: number, lng: number];
type Line = [line: string, waits: number[], hops: number[]];
type Period = 'day' | 'evening' | 'night' | 'weekend';
export interface Subway { stations: Station[]; hoods: [name: string, boro: string, station: number][]; periods: Record<Period, Line[]> }

/** Where someone sets out from: a station, or a neighborhood standing at its station. */
export interface Start { key: string; label: string; detail: string; station: number; spot: Spot }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const starts = new WeakMap<Subway, Start[]>();
export function startsOf(net: Subway): Start[] {
  let all = starts.get(net); if (all) return all;
  const times = new Map<string, number>(); for (const [name] of net.hoods) times.set(name, (times.get(name) ?? 0) + 1);
  const spot = (i: number) => ({ lat: net.stations[i][4], lng: net.stations[i][5] });
  all = [
    ...net.hoods.map(([name, boro, i]): Start => ({ key: slug(times.get(name)! > 1 ? `${name} ${boro}` : name), label: name, detail: boro, station: i, spot: spot(i) })),
    ...net.stations.map(([id, name, lines, boro], i): Start => ({ key: String(id), label: name, detail: `${lines.split(' ').join(', ')} in ${boro === 'Bronx' ? 'the Bronx' : boro}`, station: i, spot: spot(i) })),
  ];
  starts.set(net, all); return all;
}

const SHORT: Record<string, string> = { fidi: 'financial district', les: 'lower east side', uws: 'upper west side', ues: 'upper east side', lic: 'long island city', 'bed stuy': 'bedford stuyvesant', bedstuy: 'bedford stuyvesant', wburg: 'williamsburg', 'st marks': 'astor pl' };
const tidy = (s: string) => ` ${s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `
  .replace(/ (\d+)(?:st|nd|rd|th) /g, ' $1 ').replace(/ street /g, ' st ').replace(/ avenue | ave /g, ' av ').replace(/ square /g, ' sq ').trim();

/** What someone typing a place to set out from most likely means, best first. */
export function findStarts(net: Subway, text: string, most = 5): Start[] {
  const typed = tidy(text); const q = tidy(SHORT[typed] ?? typed); if (!q) return [];
  const scored: [number, Start][] = [];
  startsOf(net).forEach((s, i) => {
    const name = tidy(s.label); const hood = i < net.hoods.length;
    const at = name === q ? 4 : name.startsWith(q) ? 3 : ` ${name}`.includes(` ${q}`) ? 2 : q.split(' ').every((w) => ` ${name} ${tidy(s.detail)}`.includes(` ${w}`)) ? 1 : 0;
    // Busier stations first, so "42 st" starts with Times Square.
    if (at) scored.push([at + (hood ? 0.5 : Math.min(0.45, s.detail.split(',').length * 0.04)), s]);
  });
  return scored.sort((a, b) => b[0] - a[0] || a[1].label.length - b[1].label.length).slice(0, most).map((x) => x[1]);
}
export const nearestStart = (net: Subway, at: Spot): Start | null => {
  const near = startsOf(net).slice(net.hoods.length).map((s) => [metresBetween(s.spot, at), s] as const).sort((a, b) => a[0] - b[0])[0];
  return near && near[0] < 3000 ? near[1] : null;
};

export function periodAt({ day, minute }: Moment): Period {
  if (minute < 330 || minute >= 1410) return 'night';
  if (minute >= 1230) return 'evening';
  return day === 0 || day === 6 ? 'weekend' : 'day';
}

/** Getting down to the platform, and back up from it. */
const IN = 1.5; const OUT = 1;
const FOOT = 80 / 1.3; // metres a minute, stretched for the street grid
const walk = (a: Spot, b: Spot) => metresBetween(a, b) / FOOT;
const FAR = 25; // the longest walk from a station, in minutes

export interface Reach { start: Start; /** Minutes to the street at each station. */ to: Float64Array; /** The stations passed on the way to one. */ way(station: number): number[] }

/** The quickest way from one start to every station. */
export function reach(net: Subway, start: Start, period: Period): Reach {
  const n = net.stations.length; const lines = net.periods[period];
  // A station's street is one node; each line and direction stopping there is another.
  const cost: number[] = new Array(n).fill(Infinity); const from: number[] = new Array(n).fill(-1); const place: number[] = Array.from({ length: n }, (_, i) => i);
  const next: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [, waits, hops] of lines) {
    const node = new Map<number, number>();
    const at = (s: number) => { let k = node.get(s); if (k === undefined) { k = place.length; node.set(s, k); place.push(s); cost.push(Infinity); from.push(-1); next.push([[s, OUT]]); } return k; };
    for (let i = 0; i < hops.length; i += 3) { const a = at(hops[i]); next[a].push([at(hops[i + 1]), hops[i + 2]]); }
    for (let i = 0; i < waits.length; i += 2) next[waits[i]].push([at(waits[i]), waits[i + 1] + IN]);
  }
  const heap: [number, number][] = [[0, start.station]]; cost[start.station] = 0;
  const up = (i: number) => { for (let p = (i - 1) >> 1; i > 0 && heap[p][0] > heap[i][0]; i = p, p = (i - 1) >> 1) [heap[p], heap[i]] = [heap[i], heap[p]]; };
  const down = () => { for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) return; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
  while (heap.length) {
    const [c, v] = heap[0]; const last = heap.pop()!; if (heap.length) { heap[0] = last; down(); }
    if (c > cost[v]) continue;
    for (const [w, d] of next[v]) if (c + d < cost[w]) { cost[w] = c + d; from[w] = v; heap.push([c + d, w]); up(heap.length - 1); }
  }
  return {
    start, to: Float64Array.from(cost.slice(0, n)),
    way(station) { const seen: number[] = []; for (let v = station; v >= 0; v = from[v]) if (seen[0] !== place[v]) seen.unshift(place[v]); return seen; },
  };
}

/** The quickest door to door: walk all the way, or take the train to the best station and walk from there. */
export function tripTo(net: Subway, r: Reach, to: Spot): { minutes: number; station: number | null } {
  let minutes = walk(r.start.spot, to); let station: number | null = null;
  for (let i = 0; i < net.stations.length; i++) {
    if (r.to[i] >= minutes) continue;
    const w = walk({ lat: net.stations[i][4], lng: net.stations[i][5] }, to);
    if (w <= FAR && r.to[i] + w < minutes) { minutes = r.to[i] + w; station = i; }
  }
  return { minutes: Math.max(1, Math.round(minutes)), station };
}
/** The line to draw on the map, station by station. */
export function pathTo(net: Subway, r: Reach, to: Spot): [number, number][] {
  const { station } = tripTo(net, r, to);
  const stops = station === null ? [] : r.way(station).map((i): [number, number] => [net.stations[i][5], net.stations[i][4]]);
  return [...(stops.length ? stops : [[r.start.spot.lng, r.start.spot.lat] as [number, number]]), [to.lng, to.lat]];
}
