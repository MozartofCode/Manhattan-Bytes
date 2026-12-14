// Turns scripts/seed-places.txt into data/curated.json (schema: SPEC 6.2).
// Addresses are geocoded with NYC GeoSearch (free, no key) and cached; opening
// hours and osmId come from the OpenStreetMap baseline when the place matches.
import fs from 'node:fs';
import { applyHours } from './osm-hours.mjs';
const CACHE = '.cache/geo.json';
fs.mkdirSync('.cache', { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE)) : {};
const norm = (s) => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase().replace(/^(the|original) /, '').trim();
const slug = (s) => norm(s).replace(/\s+/g, '-');
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
const meters = (a, b) => Math.hypot((a.lng - b.lng) * 84300, (a.lat - b.lat) * 111000);
const baseline = JSON.parse(fs.readFileSync('data/baseline.json')).places;
const rows = fs.readFileSync('scripts/seed-places.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim()));

// Fixed positions for places the address geocoder can't resolve (kiosks, plazas).
const FIXED = { 'Shake Shack': [40.74153, -73.98816], 'The Halal Guys': [40.76178, -73.97915], Tatiana: [40.77272, -73.98305] };
// Moved recently: use the new address, because the OpenStreetMap pin may still be the old shop.
const MOVED = new Set(['Mei Lai Wah']);
const today = '2026-12-13';

// Hours read on the restaurants' own sites, for places OpenStreetMap has none (or wrong ones) for.
const webHours = new Map(fs.readFileSync('scripts/seed-hours.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim())).map(([name, spec, url]) => [name, { spec, url }]));
for (const name of webHours.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-hours.txt: no place called ${name}`);

// The words on each card, and the open records and own sites its facts come from. No review sites, critics or diners.
const cards = new Map(fs.readFileSync('scripts/seed-cards.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim()))
  .map(([name, line, order, tips = '', book = '']) => [name, { line, verdict: `${line}.`, orderThis: list(order), goodToKnow: tips.split(';').map((s) => s.trim()).filter(Boolean), ...(book && { bookAhead: true }) }]));
for (const name of cards.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-cards.txt: no place called ${name}`);
const origins = JSON.parse(fs.readFileSync('scripts/seed-sources.json', 'utf8'));
const contacts = JSON.parse(fs.readFileSync('scripts/seed-contacts.json', 'utf8'));

// Facts the research agent has checked since. They win over everything above.
const checked = JSON.parse(fs.readFileSync('data/agent/checked.json', 'utf8'));

const places = [];
for (const r of rows) {
  const [name, address, neighborhood, group, cuisine, price, score, tags, vibe, bestFor] = r;
  const card = cards.get(name); if (!card) throw new Error(`seed-cards.txt: nothing for ${name}`);
  if (!FIXED[name] && !cache[address]) {
    const u = `https://geosearch.planninglabs.nyc/v2/search?size=1&text=${encodeURIComponent(address + ', Manhattan, New York, NY')}`;
    const f = (await (await fetch(u)).json()).features?.[0];
    cache[address] = f && { lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], label: f.properties.label };
    await new Promise((ok) => setTimeout(ok, 120));
  }
  const geo = FIXED[name] ? { lat: FIXED[name][0], lng: FIXED[name][1] } : cache[address];
  if (!geo) { console.warn('NO GEOCODE', name); continue; }
  const n = norm(name);
  const osm = baseline
    .filter((p) => { const q = norm(p.name); return q === n || q.includes(n) || (n.includes(q) && q.length > 4); })
    .map((p) => ({ ...p, d: meters(p, geo) })).sort((a, b) => a.d - b.d)[0];
  const near = osm && osm.d < 150;
  if (!near) console.warn(`CHECK ${name} @ ${geo.label ?? address}: ${osm ? `nearest OSM match ${Math.round(osm.d)} m away` : 'no OSM match'}`);
  const at = near && !MOVED.has(name) ? osm : geo;
  places.push({
    id: `${slug(name)}-${slug(neighborhood)}`,
    ...(near && { osmId: osm.osmId }),
    name, lat: +at.lat.toFixed(5), lng: +at.lng.toFixed(5), neighborhood, address, group,
    cuisine: list(cuisine), priceLevel: +price, researched: true, ...card, ...contacts[name], skipThis: [],
    tags: list(tags), vibe: list(vibe), bestFor: list(bestFor),
    ...(webHours.get(name)?.spec === 'none' ? {} : webHours.has(name) ? { openingHours: webHours.get(name).spec, hoursSource: webHours.get(name).url } : near && osm.openingHours && { openingHours: osm.openingHours, hoursSource: `https://www.openstreetmap.org/${osm.osmId}` }),
    score: +score,
    confidence: 0.9,
    sources: [...origins[name].map(([publisher, url, title]) => ({ title, url, publisher, retrievedAt: today })), ...(near ? [{ title: `${name} on the open map`, url: `https://www.openstreetmap.org/${osm.osmId}`, publisher: 'OpenStreetMap', retrievedAt: today }] : [])],
    firstResearchedAt: today, lastResearchedAt: today, status: 'open',
  });
  const p = places.at(-1); if (p.sources.length < 2) p.confidence = 0.42;
}
for (const [id, c] of Object.entries(checked)) {
  const p = places.find((x) => x.id === id); if (!p) throw new Error(`checked.json: no place called ${id}`);
  for (const k of ['openingHours', 'phone', 'website']) if (c[k]) { if (c[k].value === null) delete p[k]; else p[k] = c[k].value; }
  if (c.openingHours) p.hoursSource = c.openingHours.from;
  if (c.tips) p.goodToKnow = [...new Set([...p.goodToKnow, ...c.tips])];
}
// The other 900: shorter cards, made only of what open records and the places' own sites say (scripts/more/build.mjs).
for (const p of JSON.parse(fs.readFileSync('scripts/more/places.json', 'utf8'))) {
  if (places.some((x) => x.id === p.id)) throw new Error(`more/places.json: ${p.id} is already a card`);
  places.push(p);
}
// Web addresses that died, moved or were taken over since (npm run data:links). Nothing that rested on a lost site stays.
for (const [name, url] of Object.entries(JSON.parse(fs.readFileSync('scripts/links.json', 'utf8')))) {
  const p = places.find((x) => x.name === name); if (!p) throw new Error(`links.json: no place called ${name}`);
  const was = p.website; delete p.website;
  if (url) { p.website = url; for (const s of p.sources) if (s.url === was) s.url = url; continue; }
  p.sources = p.sources.filter((s) => s.publisher !== 'Its own site'); if (!p.researched) p.orderThis = [];
  if (p.hoursSource === was) { delete p.openingHours; delete p.hoursSource; }
  if (p.sources.length < 2) p.confidence = 0.42;
}
// Hours that changed on OpenStreetMap since (npm run data:refresh).
applyHours(places, JSON.parse(fs.readFileSync('data/osm.json', 'utf8')).hours);
fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
// Open pages only take data with a later stamp, so it has to move whenever a place changes, and only then.
const last = fs.existsSync('data/curated.json') ? JSON.parse(fs.readFileSync('data/curated.json', 'utf8')) : null;
const updatedAt = last && JSON.stringify(last.places) === JSON.stringify(places) ? last.updatedAt : new Date().toISOString();
fs.writeFileSync('data/curated.json', JSON.stringify({ updatedAt, places }, null, 1));
console.log(`curated: ${places.length} places, ${places.filter((p) => p.openingHours).length} with hours`);
