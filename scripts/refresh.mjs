// The weekly check-up, run by .github/workflows/weekly.yml (or by hand: npm run data:refresh).
// Plain requests to open records; no AI and no keys.
//   1. Hours: takes changes made on OpenStreetMap for cards whose hours come from there
//   2. Crowds: learns from visitors' answers (src/lib/learn.ts)
//   3. Closures: notes places that left the open map or the city's records, for a person to look at
// Facts it isn't sure of go in the report (REPORT, default .cache/report.md), never on the site.
import fs from 'node:fs';
import { applyHours, believable, fromMap } from './osm-hours.mjs';
import { learn } from '../src/lib/learn.ts';

const UA = { 'User-Agent': 'restaurant-map-build/1.0' };
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const report = []; const data = read('data/curated.json'); const { places } = data;
const before = JSON.stringify(places);
const today = new Date().toISOString().slice(0, 10);
const plain = (s) => (s ?? '').normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();

// 1. Hours. Only a change since last time counts, so hours we once turned down don't come back by themselves.
const osm = read('data/osm.json');
const ids = places.filter((p) => p.osmId);
const query = `[out:json][timeout:120];(${['node', 'way', 'relation'].map((t) => { const n = ids.filter((p) => p.osmId.startsWith(`${t}/`)).map((p) => p.osmId.split('/')[1]); return n.length ? `${t}(id:${n.join(',')});` : ''; }).join('')});out tags;`;
let found = null;
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
  try {
    const r = await fetch(url, { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(150_000) });
    if (r.ok) { const x = await r.json(); if (!x.remark && x.elements.length > ids.length * 0.8) { found = new Map(x.elements.map((e) => [`${e.type}/${e.id}`, e.tags ?? {}])); break; } }
    console.warn(url, r.status);
  } catch (e) { console.warn(url, e.message); }
  await new Promise((ok) => setTimeout(ok, 15_000));
}
const gone = [];
if (found) {
  const first = !osm.checkedAt;
  for (const p of ids) {
    const t = found.get(p.osmId); const was = osm.seen[p.osmId];
    if (!t || !t.name || !(t.amenity || t.shop || t.leisure || t.tourism || t.craft)) { gone.push(`${p.name} (${p.neighborhood}): no longer on the open map, https://www.openstreetmap.org/${p.osmId}`); continue; }
    const a = plain(t.name); const b = plain(p.name);
    if (!a.includes(b) && !b.includes(a) && was && was.name !== t.name) { gone.push(`${p.name} (${p.neighborhood}): the open map now calls it "${t.name}", https://www.openstreetmap.org/${p.osmId}`); continue; }
    const hours = t.opening_hours?.trim() ?? '';
    if (!first && hours !== (was?.hours ?? '') && hours && (fromMap(p) || !p.openingHours)) {
      if (believable(hours)) { if (p.openingHours !== hours) console.log(`HOURS ${p.name}: ${p.openingHours ?? 'none'} -> ${hours}`); osm.hours[p.id] = hours; }
      else report.push(`- Hours we couldn't read for ${p.name}: \`${hours.slice(0, 160)}\``);
    }
    osm.seen[p.osmId] = { name: t.name, ...(hours && { hours }) };
  }
  osm.checkedAt = today;
  applyHours(places, osm.hours);
  fs.writeFileSync('data/osm.json', `${JSON.stringify(osm, null, 0).replace(/("(?:node|way|relation)\/)/g, '\n$1')}\n`);
} else report.push('- OpenStreetMap didn\'t answer, so hours were not checked this week.');

// 3. The city's records: a restaurant that shuts gives up its permit and drops off the list.
const camis = new Map(places.flatMap((p) => { const n = p.sources.map((s) => s.url.match(/camis=(\d+)/)?.[1]).find(Boolean); return n ? [[n, p]] : []; }));
try {
  const all = [...camis.keys()]; const here = new Set();
  for (let i = 0; i < all.length; i += 200) {
    const r = await fetch(`https://data.cityofnewyork.us/resource/43nn-pn8j.json?${new URLSearchParams({ $select: 'camis', $group: 'camis', $limit: '1000', $where: `camis in(${all.slice(i, i + 200).map((x) => `'${x}'`).join(',')})` })}`, { headers: UA, signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`city records: ${r.status}`);
    for (const x of await r.json()) here.add(x.camis);
  }
  if (here.size < all.length * 0.8) throw new Error(`city records: only ${here.size} of ${all.length} came back`);
  for (const [n, p] of camis) if (!here.has(n)) gone.push(`${p.name} (${p.neighborhood}): no longer in the city's restaurant records`);
} catch (e) { report.push(`- ${e.message}, so closures were not checked there this week.`); }
if (gone.length) report.unshift(`**May have closed, moved or changed name (${gone.length}).** Please check each one:`, ...gone.map((x) => `- ${x}`), '');

// 2. Crowds.
try {
  const src = fs.readFileSync('src/lib/shared.ts', 'utf8'); const [, api] = src.match(/API = '([^']+)'/); const [, key] = src.match(/KEY = '([^']+)'/);
  const r = await fetch(`${api}mb_learn`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(r.status);
  const answers = await r.json(); const known = new Set(places.map((p) => p.id));
  const count = answers.filter((a) => known.has(a[0])).reduce((s, a) => s + a[4], 0);
  fs.writeFileSync('data/learned.json', `${JSON.stringify({ answers: count, ...learn(answers, places) })}\n`);
  console.log(`crowds: ${count} answers from visitors in the last year`);
} catch (e) { report.push(`- Visitors' answers couldn't be read (${e.message}).`); }

// Open pages only take data with a later stamp, so it moves only when a card did.
if (JSON.stringify(places) !== before) { data.updatedAt = new Date().toISOString(); fs.writeFileSync('data/curated.json', JSON.stringify(data, null, 1)); }
fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(process.env.REPORT ?? '.cache/report.md', report.join('\n').replaceAll('@', '@\u200b'));
console.log(report.join('\n') || 'Nothing for a person to look at.');
