// Turns scripts/seed-places.txt into data/curated.json (schema: SPEC 6.2).
// Addresses are geocoded with NYC GeoSearch (free, no key) and cached; opening
// hours and osmId come from the OpenStreetMap baseline when the place matches.
import fs from 'node:fs';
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
const today = Date.UTC(2026, 11, 13);
const day = (n) => new Date(today - n * 864e5).toISOString().slice(0, 10);

// Hours read from the web, for places OpenStreetMap has none (or wrong ones) for.
const webHours = new Map(fs.readFileSync('scripts/seed-hours.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim())).map(([name, spec, url]) => [name, { spec, url }]));
for (const name of webHours.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-hours.txt: no place called ${name}`);

// Real summaries, for every place.
const { _about, ...summaries } = JSON.parse(fs.readFileSync('scripts/seed-summaries.json', 'utf8'));
for (const name of Object.keys(summaries)) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-summaries.json: no place called ${name}`);

// The quick decision: go if, skip if, good to know, and where critics and diners differ.
const guide = new Map(fs.readFileSync('scripts/seed-guide.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim())).map(([name, goIf, skipIf, know, split = '']) => {
  const [critics, diners] = split.split('>').map((s) => s.trim());
  return [name, { goIf, skipIf, goodToKnow: know.split(';').map((s) => s.trim()).filter(Boolean), ...(diners && { split: { critics, diners } }) }];
}));
for (const name of guide.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-guide.txt: no place called ${name}`);

const lines = new Map(fs.readFileSync('scripts/seed-lines.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim())));
for (const name of lines.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-lines.txt: no place called ${name}`);
const said = new Map(fs.readFileSync('scripts/seed-said.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim())).map(([name, love, but]) => [name, { love, but }]));
for (const name of said.keys()) if (!rows.some((r) => r[0] === name)) throw new Error(`seed-said.txt: no place called ${name}`);
// What each source says, in our words, and the overall ratings as printed on the pages we read.
const ratings = JSON.parse(fs.readFileSync('scripts/seed-ratings.json', 'utf8'));
const comments = new Map();
for (const l of fs.readFileSync('scripts/seed-comments.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#')) {
  if (l.startsWith('== ')) { comments.set(l.slice(3).trim(), []); continue; }
  const m = l.match(/^(\d) (?:([1-5])\* (\w{3} \d{4}): )?(.+)$/);
  if (!m) throw new Error(`seed-comments.txt: can't read "${l}"`);
  [...comments.values()].at(-1).push({ source: +m[1], text: m[4].trim(), ...(m[2] && { stars: +m[2], when: m[3] }) });
}
for (const [name, list] of comments) for (const c of list) if (!summaries[name]?.sources[c.source]) throw new Error(`seed-comments.txt: ${name} has no source ${c.source}`);
const contacts = JSON.parse(fs.readFileSync('scripts/seed-contacts.json', 'utf8'));

// Facts the research agent has checked since. They win over everything above.
const checked = JSON.parse(fs.readFileSync('data/agent/checked.json', 'utf8'));

const places = [];
for (const [i, r] of rows.entries()) {
  const [name, address, neighborhood, group, cuisine, price, score, tags, vibe, bestFor, order, skip, verdict] = r;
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
  const q = encodeURIComponent(`"${name}"`);
  places.push({
    id: `${slug(name)}-${slug(neighborhood)}`,
    ...(near && { osmId: osm.osmId }),
    name, lat: +at.lat.toFixed(5), lng: +at.lng.toFixed(5), neighborhood, address, group,
    cuisine: list(cuisine), priceLevel: +price, verdict,
    orderThis: list(order), skipThis: skip ? [skip] : [],
    tags: list(tags), vibe: list(vibe), bestFor: list(bestFor),
    ...(webHours.has(name) ? { openingHours: webHours.get(name).spec, hoursSource: webHours.get(name).url } : near && osm.openingHours && { openingHours: osm.openingHours }),
    score: +score,
    // Sample evidence level so every confidence state shows up in the UI.
    confidence: i % 11 === 6 ? 0.42 : +(0.62 + ((i * 37) % 34) / 100).toFixed(2),
    sources: [
      { title: `${name} on r/FoodNYC`, url: `https://www.reddit.com/r/FoodNYC/search/?q=${q}&restrict_sr=1`, publisher: 'Reddit', retrievedAt: day(i % 40) },
      ...(i % 11 === 6 ? [] : [{ title: `${name} on Eater NY`, url: `https://www.google.com/search?q=site%3Any.eater.com+${q}`, publisher: 'Eater NY', retrievedAt: day(i % 40) }]),
      ...(i % 3 === 0 && i % 11 !== 6 ? [{ title: `${name} on The Infatuation`, url: `https://www.google.com/search?q=site%3Atheinfatuation.com+${q}`, publisher: 'The Infatuation', retrievedAt: day(i % 40) }] : []),
    ],
    firstResearchedAt: day(60 + (i % 30)), lastResearchedAt: day(i % 40), status: 'open',
  });
}
for (const p of places) {
  const s = summaries[p.name]; if (!s) { console.warn('NO SUMMARY', p.name); continue; }
  if (!guide.has(p.name)) console.warn('NO GUIDE', p.name);
  Object.assign(p, {
    researched: true, verdict: s.verdict, line: lines.get(p.name), ...said.get(p.name), ...guide.get(p.name), ...contacts[p.name], orderThis: s.order, skipThis: [],
    sources: s.sources.map(([publisher, url, title], i) => {
      const notes = (comments.get(p.name) ?? []).filter((c) => c.source === i).map(({ source, ...c }) => c);
      return { title, url, publisher, retrievedAt: s.readAt, ...(notes.length && { notes }) };
    }),
    ratings: ratings[p.name] ?? [],
    firstResearchedAt: s.readAt, lastResearchedAt: s.readAt,
  });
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
fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
// Open pages only take data with a later stamp, so it has to move whenever a place changes, and only then.
const last = fs.existsSync('data/curated.json') ? JSON.parse(fs.readFileSync('data/curated.json', 'utf8')) : null;
const updatedAt = last && JSON.stringify(last.places) === JSON.stringify(places) ? last.updatedAt : new Date().toISOString();
fs.writeFileSync('data/curated.json', JSON.stringify({ updatedAt, sample: true, places }, null, 1));
console.log(`curated: ${places.length} places, ${places.filter((p) => p.openingHours).length} with hours`);
