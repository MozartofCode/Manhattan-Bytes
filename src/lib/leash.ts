import { LngLat, type TransformConstrainFunction } from 'maplibre-gl';
import outline from '../../data/manhattan.json';

/** Manhattan's avenues run 29° off north; turning the map by that makes uptown "up". */
export const BEARING = 29;

const rad = (BEARING * Math.PI) / 180;
const ORIGIN = { lng: -73.97, lat: 40.78 };
const M_LNG = 84300; const M_LAT = 111000;
/** Metres along the avenues (u) and across them (v). */
const toGrid = (lng: number, lat: number) => {
  const e = (lng - ORIGIN.lng) * M_LNG; const n = (lat - ORIGIN.lat) * M_LAT;
  return { u: e * Math.sin(rad) + n * Math.cos(rad), v: e * Math.cos(rad) - n * Math.sin(rad) };
};

const rings = (outline as unknown as { geometry: { coordinates: [number, number][][][] } }).geometry.coordinates.map((p) => p[0]);
const main = rings.reduce((a, b) => (b.length > a.length ? b : a)).map(([lng, lat]) => toGrid(lng, lat));
const span = (k: 'u' | 'v') => [Math.min(...main.map((p) => p[k])), Math.max(...main.map((p) => p[k]))];
const [u0, u1] = span('u'); const [v0, v1] = span('v');
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Shoreline points the resting view must contain: the Battery up to Washington Heights. */
export const FRAME = rings.reduce((a, b) => (b.length > a.length ? b : a)).filter(([, lat], i) => i % 12 === 0 && lat < 40.852);

export interface Rest { zoom: number; lng: number; lat: number }

/**
 * Keeps the camera on the island. `rest()` is the resting view: zoom never goes
 * below it, and the centre starts out tied to it along the avenues, then gains
 * the island's full length over two zoom levels. Sideways there is always room
 * for a side panel's width.
 */
export const leash = (rest: () => Rest | null): TransformConstrainFunction => (at, zoom) => {
  const r = rest();
  if (!r) return { center: at, zoom };
  const z = clamp(zoom, r.zoom, 18);
  const slack = 230 * ((78271.5 * Math.cos((ORIGIN.lat * Math.PI) / 180)) / 2 ** z);
  const free = clamp((z - r.zoom) / 2, 0, 1);
  const g = toGrid(at.lng, at.lat);
  const h = toGrid(r.lng, r.lat);
  const reach = (edge: number, side: number) => { const tied = h.u + side * 1500; return tied + (edge - tied) * free; };
  const lo = Math.min(reach(u0, -1), h.u); const hi = Math.max(reach(u1, 1), h.u);
  const u = clamp(g.u, lo, hi); const v = clamp(g.v, v0 - slack, v1 + slack);
  if (u === g.u && v === g.v) return { center: at, zoom: z };
  const e = u * Math.sin(rad) + v * Math.cos(rad); const n = u * Math.cos(rad) - v * Math.sin(rad);
  // A new object: `at` can be an animation's own target, which must not move.
  return { center: new LngLat(ORIGIN.lng + e / M_LNG, ORIGIN.lat + n / M_LAT), zoom: z };
};
