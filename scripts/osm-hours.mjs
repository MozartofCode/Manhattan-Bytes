// Opening hours that follow OpenStreetMap after the first build. Used by build-seed.mjs and refresh.mjs.
import { parseHours } from '../src/lib/hours.ts';

export const fromMap = (p) => /openstreetmap\.org/.test(p.hoursSource ?? '');

/** Anyone can edit the open map, so hours must be readable and make sense before they reach a card. */
export function believable(spec) {
  if (!spec || spec.length > 160 || /sunrise|sunset|week|"|\|\||\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|easter)\b/.test(spec)) return false;
  const week = parseHours(spec); if (!week) return false;
  const all = week.flat(); if (!all.length) return false;
  if (/24\/7|00:00-24:00/.test(spec)) return true;
  if (all.some(([open, close]) => close - open < 60 || close - open > 1260 || (open > 0 && open < 300))) return false;
  return week.filter((d) => !d.length).length <= 3;
}

/** Only for cards whose hours come from the open map, or that have none. A restaurant's own site always wins. */
export function applyHours(places, hours) {
  for (const p of places) {
    const spec = hours[p.id];
    if (!spec || !p.osmId || !(fromMap(p) || !p.openingHours)) continue;
    p.openingHours = spec; p.hoursSource = `https://www.openstreetmap.org/${p.osmId}`;
  }
}
