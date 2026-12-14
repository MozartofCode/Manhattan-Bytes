// Fails (exit 1) when data/curated.json breaks the rules in SPEC 7.3.
import fs from 'node:fs';
import { parseHours } from '../src/lib/hours.ts';
const errors = [];
let data;
try { data = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')); } catch (e) { console.error(`curated.json does not parse: ${e.message}`); process.exit(1); }
const REQUIRED = ['id', 'name', 'lat', 'lng', 'neighborhood', 'address', 'group', 'cuisine', 'priceLevel', 'verdict', 'orderThis', 'skipThis', 'tags', 'vibe', 'bestFor', 'score', 'confidence', 'sources', 'lastResearchedAt', 'status'];
const REVIEWS = /(^|\.)(wanderlog|tripexpert|timeout|theinfatuation|yelp|tripadvisor|google|reddit|eater|nymag|grubstreet|michelin|opentable|resy|atly|zabihah|foodle|frankiapp|nyc|aaa|joinpearl|evgrieve|finedininglovers)\.(com|co|ie|pro|co\.uk)$/;
const ids = new Set();
for (const p of data.places) {
  const bad = (m) => errors.push(`${p.id ?? p.name ?? '?'}: ${m}`);
  for (const k of REQUIRED) if (p[k] === undefined || p[k] === null || (p[k] === '' && !(k === 'verdict' && !p.researched))) bad(`missing ${k}`);
  if (ids.has(p.id)) bad('duplicate id'); ids.add(p.id);
  if (!(p.lat >= 40.68 && p.lat <= 40.88 && p.lng >= -74.03 && p.lng <= -73.9)) bad('outside Manhattan');
  for (const k of ['score', 'confidence']) if (!(p[k] >= 0 && p[k] <= 1)) bad(`${k} outside 0–1`);
  if (![1, 2, 3, 4].includes(p.priceLevel)) bad('priceLevel must be 1–4');
  if (!['open', 'closed', 'unsure'].includes(p.status)) bad('unknown status');
  if (p.verdict?.length > 200) bad(`verdict is ${p.verdict.length} characters`);
  if (!p.sources?.length) bad('needs a source');
  // Only the places' own sites and open records: nothing from review or listing sites, and no reviews or scores.
  for (const s of p.sources ?? []) if (!['Its own site', 'NYC Open Data', 'OpenStreetMap'].includes(s.publisher) || s.notes) bad(`${s.publisher} is not a source we use`);
  for (const k of ['ratings', 'love', 'but', 'goIf', 'skipIf', 'split']) if (p[k]) bad(`${k} came from review sites`);
  for (const u of [p.website, p.hoursSource, ...(p.sources ?? []).map((s) => s.url)]) if (u && REVIEWS.test(new URL(u).hostname)) bad(`review or listing site: ${u}`);
  if (p.openingHours && !parseHours(p.openingHours)) bad(`hours we can't read: ${p.openingHours}`);
  if (p.openingHours && !p.hoursSource) bad('hours need a source');
  if (p.line && (p.line.length > 62 || /[.]$/.test(p.line))) bad('line must be one short phrase without a full stop');
  if (p.goodToKnow && (p.goodToKnow.length > 3 || p.goodToKnow.some((t) => t.length > 42))) bad('goodToKnow takes up to 3 short facts');
  if (p.researched) {
    if (!p.line) bad('a full card needs a line');
    if (!p.orderThis.length) bad('a full card needs something to order');
  } else { // a shorter card may leave things out, but never claim more than it can show
    if (p.goodToKnow?.length) bad('only a full card has tips');
    if (p.orderThis.length && !p.website) bad('dishes come from the place\'s own site');
  }
  if (p.website && !/^https?:\/\//.test(p.website)) bad('website must be a link');
  if (p.phone && !/^\+1\d{10}$/.test(p.phone)) bad('phone must look like +12125551234');
  for (const s of p.sources ?? []) if (!/^https?:\/\//.test(s.url)) bad(`bad source URL ${s.url}`);
  if (new Set(p.sources?.map((s) => s.publisher)).size < 2 && p.confidence >= 0.5) bad('fewer than 2 publishers needs confidence below 0.5');
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${data.places.length} places`);
