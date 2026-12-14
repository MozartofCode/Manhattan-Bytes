// Writes scripts/more/places.json: one light card for each new place, made only of things we can point to.
//   Place, address, phone   New York City's open restaurant records (or the open map)
//   Hours                   the restaurant's own site, else OpenStreetMap
//   Dishes                  ours, kept only if the restaurant's own site names them
//   The one-line take       ours, kept only if its words are backed by the site or the records
// Which places are here, the cuisine and the price level are our own picks (scripts/more/*.txt). There are no scores and no reviews.
import fs from 'node:fs';
import { hoursOf } from '../agent/hours.mjs';
import { parseHours } from '../../src/lib/hours.ts';
import { shows, spots } from './sites.mjs';

const WANT = 900; const DAY = '2026-12-13';
const plain = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ'’.]/g, '').toLowerCase();
const slug = (s) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^the-|^-|-$/g, '');
const kept = JSON.parse(fs.readFileSync('.cache/open/kept.json', 'utf8'));
const first = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places.filter((p) => p.researched);
const metres = (a, b) => Math.hypot((a.lng - b.lng) * 84300, (a.lat - b.lat) * 111000);

// Looked at by hand: not the place we meant, or not a place for visitors.
const DROP = new Set(['Gotham', 'Bar Nine', 'Chopped Parsley', 'Maxwell Social', "Dudley's", 'The Little Beet Table', 'Levain', 'Artichoke Pizza', 'Barn Joo 35', 'Silver Moon Bakery', 'Benvenuto Cafe', 'Silk Road Cafe', 'The Little Shop', 'Nerolab', 'Sagaponack', 'Society Cafe', 'Little Italy Pizza', 'Five Guys', 'Sweetgreen', 'Blank Street', 'The Perfect Pint', 'Printers Alley', 'The Long Room', 'Matto Espresso', 'Spice', 'Primo\'s']);
// The branch or neighborhood in our notes isn't part of the name on the door.
const NAMES = { 'Dante West Village': 'Dante', 'Rezdôra Village': 'Rezdôra', 'Nobu Downtown': 'Nobu Downtown', 'Gari Columbus': 'Sushi of Gari', 'Dear Irving on Hudson Nomad': 'Dear Irving on Hudson', 'Sushi of Gari 46': 'Sushi of Gari 46', 'Catch NYC': 'Catch', "Murray's Cheese Bar": "Murray's Cheese", 'ABCV': 'abcV', 'Red Farm': 'RedFarm', 'Empellon Al Pastor': 'Empellón Al Pastor', 'Jimmy at the James': 'Jimmy',  "Rosemary's East": "Rosemary's", 'Avra Madison': 'Avra Madison', 'Citizens Manhattan West': 'Citizens', 'Citizens of Chelsea': 'Citizens', 'Vinateria': 'Vinatería' };
const LOC = / (Tribeca|UWS|UES|Chelsea|Flatiron|NoMad|Gramercy|Harlem|Midtown|FiDi|Uptown|SoHo|Nolita|46)$/; const KEEP = /^(Nobu|Weather Up|Maison|Renaissance|Uptown|Citizens|Giorgio|Cipriani|Shun Lee|Sushi of Gari 46)/;
// The French button is for French cooking; these were filed there for their wine or their owners.
const FILED = { 'The Golden Swan': 'u', Penny: 'u', Rintintin: 'm', 'Wild Cherry': 'u', Wildair: 'b' };
const called = (n) => NAMES[n] ?? (KEEP.test(n) ? n : n.replace(LOC, ''));

const GROUP = { i: 'italian-pizza', a: 'asian', u: 'american-deli', l: 'latin-mexican', m: 'mideast-med', c: 'cafe-dessert', b: 'bar-drinks', f: 'french' };
const STOP = new Set('the a an and or of in on at by from with for to its into near over under after before all very a few more than that this one two plates food dishes cooking place spot room dining kitchen house served made good great big small long old new york city style everything around'.split(' '));
const HOLLOW = /^(our|the|a) (best|finest)|famous|legend|beloved|best |known for|favorite|institution|landmark|icon/i;
const stem = (w) => plain(w).replace(/[^a-z]/g, '').replace(/(ies|es|s|ed|ing|y)$/, '').slice(0, 7);
/** Are a phrase's words backed by what we read? Numbers must be there exactly. */
function backed(line, proof) {
  if (HOLLOW.test(line)) return false; if (!(line.match(/\d+/g) ?? []).every((n) => proof.includes(n))) return false;
  const w = plain(line).split(/[^a-z]+/).filter((x) => x.length > 2 && !STOP.has(x)); if (w.length < 2) return false;
  return w.filter((x) => proof.includes(stem(x))).length / w.length >= 0.75;
}
const STREET = { AVE: 'Ave', AVENUE: 'Ave', STREET: 'St', ST: 'St', PLACE: 'Pl', BOULEVARD: 'Blvd', BLVD: 'Blvd', ROAD: 'Rd', SQUARE: 'Sq', EAST: 'E', WEST: 'W', NORTH: 'N', SOUTH: 'S' };
const address = (num, street) => `${num} ${street.trim().toUpperCase().replace(/\s+/g, ' ').replace(/^(\d+) (AVE)/, '$1 $2').split(' ').map((w, i, all) => {
  const n = w.match(/^(\d+)(ST|ND|RD|TH)?$/); if (n) { const k = +n[1]; return `${k}${k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th'}`; }
  if (w === 'ST' && i === 0) return 'St'; if (STREET[w] && (i > 0 || all.length > 2)) return w === 'SOUTH' && i === 0 ? 'South' : STREET[w];
  return w.charAt(0) + w.slice(1).toLowerCase();
}).join(' ')}`.replace(/\bMacdougal\b/, 'MacDougal').replace(/\bLaguardia\b/, 'LaGuardia').trim();
const tel = (s) => { const d = (s ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return /^[2-9]\d{9}$/.test(d) ? `+1${d}` : undefined; };
const root = (u) => { const x = new URL(u); for (const k of [...x.searchParams.keys()]) if (/^(utm|y_|gclid|fbclid)/.test(k)) x.searchParams.delete(k); x.hash = ''; return x.href; };

const ends = (w) => Math.max(0, ...w.flat().map(([, c]) => c));
/** A missing "pm" or a half-read week shows: open at 3:45 in the morning, or dark on a Friday night in the middle of the week. */
function sane(spec) {
  const w = parseHours(spec); if (!w || !w.flat().length) return false;
  if (w.flat().some(([o, c]) => (o > 0 && o < 330) || o >= 1320 || c - o > 1440 || c - o < 60)) return false;
  const off = w.map((d) => !d.length); const breaks = off.filter((x, i) => x && !off[(i + 1) % 7]).length; // closed days sit together
  if (off.filter(Boolean).length > 4 || breaks > 1) return false;
  return !(off[5] && (off[4] || off[6])); // nobody who cooks for a living shuts on Thursday and Friday, or Friday and Saturday
}
/** Lunch, happy hour or the office's hours, taken for the whole day. */
function onlyAMeal(spec, p, map) {
  const last = ends(parseHours(spec)); const week = parseHours(spec); const shut = !week[5].length || !week[6].length;
  if (p.group === 'b' && last <= 1200) return true; if (p.group !== 'c' && p.price >= 2 && last <= 1080) return true; if (shut && p.price >= 2 && !map) return true;
  return last <= 1080 && map && ends(parseHours(map)) - last >= 120;
}
const ELSEWHERE = /brooklyn|williamsburg|queens|astoria|bushwick|flushing|jersey|hoboken|long-island|miami|boston|chicago|los-angeles|las-vegas|london|paris|dubai|westchester/i;
const HOODS = { 'Casa Mono': 'Gramercy', 'Yonah Shimmel Knish Bakery': 'Lower East Side', 'Loreley Beer Garden': 'Lower East Side', "P.J. Clarke's on the Hudson": 'Financial District', 'Golden Steamer': 'Chinatown', 'Jing Fong': 'Chinatown', 'Novita': 'Gramercy', 'Cho Dang Gol': 'Koreatown', 'Yoon Haeundae Galbi': 'Koreatown', 'Dear Irving on Hudson': "Hell's Kitchen", 'Gyu-Kaku': 'East Village', 'Hungarian Pastry Shop': 'Morningside Heights', 'Le Monde': 'Morningside Heights', 'Skylight Diner': "Hell's Kitchen" };

const out = []; const lost = {}; const no = (why, p) => { (lost[why] ??= []).push(p.name); };
for (const p of kept) {
  if (/temporar|closed/i.test(p.osm?.tags.opening_hours ?? '')) { no('the open map says it is closed for now', p); continue; }
  if (DROP.has(p.name)) { no('by hand', p); continue; }
  const file = `.cache/sites/${plain(`${p.name} ${p.hood}`).replace(/[^a-z0-9]+/g, '-')}.json`; const site = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { pages: [], why: [] }; site.pages = site.pages.filter((x, i) => !i || !ELSEWHERE.test(x.url));
  const t = p.osm?.tags ?? {}; const proofOf = (x) => shows(p, `${x.text} ${(x.ld ?? []).join(' ')}`);
  const proven = site.pages.some(proofOf);
  if (p.needSite && !proven) { no('only on the map, and no site of its own to prove it', p); continue; }
  const words = plain(site.pages.map((x) => x.text).join(' '));
  if (/permanently closed|we have closed|we are closed for good|closed our doors|has closed its doors|domain (is )?for sale|buy this domain/.test(words)) { no('its own site says it closed', p); continue; }
  const proof = `${words} ${plain([p.cuisine.join(' '), p.city?.cuisine, p.city?.dba, t.cuisine, t.description, p.hood, t['addr:street'], p.city?.street].join(' '))}`;

  // Hours: pages that show this address first, then the whole site, then the open map.
  const here = site.pages.filter(proofOf); let h = here.length ? hoursOf(here, (a) => a.includes(`${p.city?.building?.trim() ?? t['addr:housenumber'] ?? '#'} `), (x) => spots(p, x)) : {};
  if (!h.spec && proven) h = hoursOf(site.pages, undefined, (x) => spots(p, x)); if (!h.spec && !proven && site.pages.length) { const any = hoursOf(site.pages); if (any.spec && any.spec === t.opening_hours) h = any; }
  const osmHours = t.opening_hours && parseHours(t.opening_hours) && !/sunrise|week|jan|feb|mar |apr|jun|jul|aug|sep|oct|nov|dec|\+|"/i.test(t.opening_hours) ? t.opening_hours : undefined;
  const osmGood = osmHours && sane(osmHours) ? osmHours : undefined; // two readings have to make sense before either goes on a card
  if (h.spec && (!sane(h.spec) || onlyAMeal(h.spec, p, osmGood))) h = {};
  const openingHours = h.spec ?? osmGood; const hoursFrom = h.spec ? h.url : osmGood ? `https://www.openstreetmap.org/${p.osm.id}` : undefined;

  const num = (p.city?.building ?? t['addr:housenumber'] ?? '').trim(); const street = p.city?.street ?? t['addr:street'] ?? '';
  if (!num || !street || /^0+$/.test(num)) { no('no street address', p); continue; }
  const at = p.osm && p.city ? p.osm.p : p.p; // the map's dot sits on the door, the city's on the lot
  const name = called(p.name); p.group = FILED[p.name] ?? p.group; const cuisine = p.cuisine.map((c) => c.trim()); if (p.group === 'f' && !cuisine.includes('french')) cuisine.push('french');
  const says = p.line && backed(p.line, proof) ? p.line : undefined;
  const extra = says && plain(says).split(/[^a-z]+/).filter((w) => w && !STOP.has(w) && !plain(cuisine.join(' ')).includes(stem(w))).length; const line = extra ? says : undefined; // "French bistro" under "French" says nothing
  const orderThis = p.dishes.filter((d) => words.includes(plain(d)) || (d.split(' ').length > 1 && d.split(' ').every((w) => words.includes(stem(w))))).map((d) => d.charAt(0).toUpperCase() + d.slice(1)).filter((d) => plain(d) !== cuisine[0] && !/^(Beer|Wine|Coffee|Cocktail|Bagel|Pizza|Sushi|Ice cream|Doughnut|Donut|Chocolate|Gelato|Espresso|Omakase|Steak|Cake|Bread|Taco|Pasta)$/.test(d)).slice(0, 2);
  const told = line && !orderThis.some((d) => plain(d) === plain(line)) ? line : undefined;
  const week = parseHours(openingHours); const latest = week ? Math.max(0, ...week.flat().map(([, c]) => c)) : 0; const opens = week?.flat().length ? Math.min(...week.flat().map(([o]) => o)) : 720;
  const menu = (re) => re.test(words); const g = GROUP[p.group];
  const tags = [...(latest >= 1500 ? ['late-night'] : []), ...(p.price === 1 ? ['cheap'] : []), ...(cuisine.some((c) => /vegan|vegetarian/.test(c)) ? ['vegetarian'] : []), ...(t.outdoor_seating === 'yes' ? ['outdoor'] : []), ...(menu(/live (music|jazz)/) && g !== 'cafe-dessert' ? ['live-music'] : []), ...(cuisine.some((c) => /rooftop/.test(c)) ? ['view'] : [])];
  const bestFor = [...(g === 'bar-drinks' ? ['drinks'] : []), ...(g === 'cafe-dessert' && !cuisine.includes('coffee') ? ['dessert'] : []), ...(p.price === 1 && g !== 'bar-drinks' ? ['quick bite', 'cheap eats'] : []), ...(menu(/\bbrunch\b/) && g !== 'cafe-dessert' ? ['brunch'] : []), ...(menu(/\bbreakfast\b/) && opens <= 600 ? ['breakfast'] : []), ...(latest >= 1500 ? ['late night'] : []), ...(p.price === 4 ? ['special occasion'] : []), ...(p.price >= 3 && g !== 'cafe-dessert' && opens >= 900 ? ['date night'] : [])];
  let website = site.site ?? undefined; if (website) { try { website = root(website); } catch { website = undefined; } }
  const today = DAY; const sources = [];
  if (p.city) sources.push({ title: `${p.city.dba.trim()} in New York City's restaurant records`, url: `https://data.cityofnewyork.us/resource/43nn-pn8j.json?camis=${p.city.camis}`, publisher: 'NYC Open Data', retrievedAt: today });
  if (p.osm) sources.push({ title: `${t.name} on the open map`, url: `https://www.openstreetmap.org/${p.osm.id}`, publisher: 'OpenStreetMap', retrievedAt: today });
  if (website && site.pages.length) sources.push({ title: `${name}'s own site`, url: website, publisher: 'Its own site', retrievedAt: today });
  const known = (openingHours ? 2 : 0) + (h.spec ? 1 : 0) + (website ? 1 : 0) + (proven ? 1 : 0) + (line ? 1 : 0) + (orderThis.length ? 1 : 0);
  out.push({ known, pick: p.line.split(' ').length > 2, card: {
    id: `${slug(name)}-${slug(p.hood)}`, ...(p.osm && { osmId: p.osm.id }), name, lat: +at[0].toFixed(5), lng: +at[1].toFixed(5), neighborhood: p.hood, address: address(num, street), group: g, cuisine, priceLevel: p.price,
    ...(told && { line: told }), verdict: told ? `${told}.` : '', ...(website && { website }), ...(tel(p.city?.phone ?? t.phone ?? t['contact:phone']) && { phone: tel(p.city?.phone ?? t.phone ?? t['contact:phone']) }),
    orderThis, skipThis: [], tags, vibe: [], bestFor, ...(openingHours && { openingHours, hoursSource: hoursFrom }),
    score: +(0.56 + known * 0.02).toFixed(2), confidence: sources.length > 1 ? +(0.5 + known * 0.03).toFixed(2) : 0.42, sources, firstResearchedAt: today, lastResearchedAt: today, status: 'open',
  } });
}
// Two cards for one door, or a card we already have, isn't another place.
const seen = new Set(first.map((p) => p.id)); const list = [];
for (const x of out.sort((a, b) => b.known - a.known || Number(b.pick) - Number(a.pick))) {
  const c = x.card; const n = slug(c.name);
  if (seen.has(c.id) || first.some((p) => slug(p.name) === n) || list.some((y) => slug(y.card.name) === n)) { no('already have it', c); continue; }
  seen.add(c.id); list.push(x);
}
// Our notes say roughly where a place is. Its neighbors know better: if most of the nearest eight are elsewhere, so is it.
const everyone = [...first, ...list.map((x) => x.card)]; const hoods = new Map(list.map(({ card: c }) => {
  const near = everyone.filter((p) => p !== c).sort((a, b) => metres(a, c) - metres(b, c)).slice(0, 8); const votes = {};
  for (const p of near) votes[p.neighborhood] = (votes[p.neighborhood] ?? 0) + 1; const [top, n] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return [c, HOODS[c.name] ?? (n >= 5 && (votes[c.neighborhood] ?? 0) <= 1 ? top : c.neighborhood)];
}));
const moved = []; for (const [c, h] of hoods) if (h !== c.neighborhood) { moved.push(`${c.name} ${c.address}: ${c.neighborhood} → ${h}`); c.neighborhood = h; c.id = `${slug(c.name)}-${slug(h)}`; }
console.log('moved:', moved.join('; '));
// Two places in one building would stand inside each other, so the second steps aside.
const stood = [...first];
for (const { card: c } of list) { const [lat, lng] = [c.lat, c.lng];
  for (let i = 1; i < 14 && stood.some((p) => metres(p, c) < 12); i++) { c.lat = +(lat + (Math.sin(i * 2.4) * 7 * Math.sqrt(i)) / 111000).toFixed(5); c.lng = +(lng + (Math.cos(i * 2.4) * 7 * Math.sqrt(i)) / 84300).toFixed(5); }
  stood.push(c); }
const final = list.slice(0, WANT).map((x) => x.card).sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync('scripts/more/places.json', `[\n${final.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
const has = (f) => final.filter(f).length;
console.log(`${kept.length} matched, ${list.length} good, ${final.length} kept. Hours ${has((c) => c.openingHours)} (own site ${has((c) => c.openingHours && !c.hoursSource.includes('openstreetmap'))}), website ${has((c) => c.website)}, phone ${has((c) => c.phone)}, line ${has((c) => c.line)}, dishes ${has((c) => c.orderThis.length)}`);
for (const [w, l] of Object.entries(lost)) console.log(`- ${w}: ${l.length} (${l.slice(0, 30).join(', ')})`);
console.log('thinnest kept:', list.slice(Math.max(0, WANT - 12), WANT).map((x) => `${x.card.name} ${x.known}`).join(', ')); console.log('cut:', list.slice(WANT).map((x) => `${x.card.name} ${x.known}`).join(', '));
console.log('far from its neighborhood:', final.filter((c) => { const h = final.filter((y) => y.neighborhood === c.neighborhood); const m = (k) => h.map((y) => y[k]).sort((a, b) => a - b)[h.length >> 1]; return metres(c, { lat: m('lat'), lng: m('lng') }) > (/Midtown|Upper|Harlem|Washington|Chelsea/.test(c.neighborhood) ? 2300 : 1100); }).map((c) => `${c.name} ${c.address} (${c.neighborhood})`).join('; '));
