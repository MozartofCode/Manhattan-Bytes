// Fails (exit 1) when data/curated.json breaks the rules in SPEC 7.3.
import fs from 'node:fs';
const errors = [];
let data;
try { data = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')); } catch (e) { console.error(`curated.json does not parse: ${e.message}`); process.exit(1); }
const REQUIRED = ['id', 'name', 'lat', 'lng', 'neighborhood', 'address', 'group', 'cuisine', 'priceLevel', 'verdict', 'orderThis', 'skipThis', 'tags', 'vibe', 'bestFor', 'score', 'confidence', 'sources', 'lastResearchedAt', 'status'];
const ids = new Set();
for (const p of data.places) {
  const bad = (m) => errors.push(`${p.id ?? p.name ?? '?'}: ${m}`);
  for (const k of REQUIRED) if (p[k] === undefined || p[k] === null || (p[k] === '' && !(k === 'verdict' && !p.researched))) bad(`missing ${k}`);
  if (ids.has(p.id)) bad('duplicate id'); ids.add(p.id);
  if (!(p.lat >= 40.68 && p.lat <= 40.88 && p.lng >= -74.03 && p.lng <= -73.9)) bad('outside Manhattan');
  for (const k of ['score', 'confidence']) if (!(p[k] >= 0 && p[k] <= 1)) bad(`${k} outside 0–1`);
  if (![1, 2, 3, 4].includes(p.priceLevel)) bad('priceLevel must be 1–4');
  if (!['open', 'closed', 'unsure'].includes(p.status)) bad('unknown status');
  if (p.verdict?.length > (p.researched ? 240 : 200)) bad(`verdict is ${p.verdict.length} characters`);
  if (p.researched) {
    if (!(p.sources?.length >= 3)) bad('a researched summary needs at least 3 sources');
    if (p.sources?.some((s) => /\/search[/?]/.test(s.url))) bad('a researched summary must link pages, not searches');
    for (const k of ['goIf', 'skipIf']) if (!p[k] || p[k].length > 60) bad(`${k} must be 1–60 characters`);
    if (!p.line || p.line.length > 52 || /[.]$/.test(p.line)) bad('line must be one short phrase without a full stop');
    for (const k of ['love', 'but']) if (!p[k] || p[k].length > 46 || /[.]$/.test(p[k])) bad(`${k} must be one short phrase without a full stop`);
    if (!Array.isArray(p.goodToKnow) || p.goodToKnow.length > 3 || p.goodToKnow.some((t) => t.length > 42)) bad('goodToKnow takes up to 3 short facts');
    if (p.split && !(p.split.critics && p.split.diners)) bad('split needs both sides');
    for (const r of p.ratings ?? []) if (!r.by || !(r.value > 0 && r.value <= r.outOf) || !/^https:/.test(r.url)) bad(`bad rating from ${r.by}`);
    if (new Set(p.ratings?.map((r) => r.by)).size !== p.ratings?.length) bad('two ratings from one source');
    if (p.sources.filter((s) => s.notes?.length).length < 3) bad('at least 3 sources need a note on what they say');
    for (const n of p.sources.flatMap((s) => s.notes ?? [])) {
      if (!n.text || n.text.length > 96) bad(`note must be 1–96 characters: ${n.text}`);
      if (/["“”]/.test(n.text)) bad(`notes are in our own words, never quotes: ${n.text}`);
      if (n.stars !== undefined && !(n.stars >= 1 && n.stars <= 5 && n.when)) bad('a diner\'s note needs 1–5 stars and a month');
    }
    if (new Set(p.sources?.map((s) => s.url)).size !== p.sources?.length) bad('duplicate source');
  }
  if (!p.researched) { // a shorter card may leave things out, but never claim more than it can show
    if (p.ratings || p.love || p.but || p.goodToKnow || p.sources.some((s) => s.notes)) bad('only a researched card has reviews, ratings or tips');
    if (p.openingHours && !p.hoursSource) bad('hours need a source');
    if (p.line && (p.line.length > 62 || /[.]$/.test(p.line))) bad('line must be one short phrase without a full stop');
    if (p.orderThis.length && !p.website) bad('dishes come from the place\'s own site');
  }
  if (p.website && !/^https?:\/\//.test(p.website)) bad('website must be a link');
  if (p.phone && !/^\+1\d{10}$/.test(p.phone)) bad('phone must look like +12125551234');
  for (const s of p.sources ?? []) if (!/^https?:\/\//.test(s.url)) bad(`bad source URL ${s.url}`);
  if (new Set(p.sources?.map((s) => s.publisher)).size < 2 && p.confidence >= 0.5) bad('fewer than 2 publishers needs confidence below 0.5');
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${data.places.length} places`);
