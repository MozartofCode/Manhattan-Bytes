// Opens each new place's own website and keeps what we need to check its card: its words, hours data and links.
// No known website? Try the obvious addresses, and believe one only if the page shows this place's street address or phone.
//   node scripts/more/sites.mjs
import fs from 'node:fs';
import { inside, open } from '../agent/read.mjs';
// Addresses we thought of ourselves. They still have to prove they are this place.
const IDEAS = new Map(fs.readFileSync('scripts/more/sites.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.split('|')).map(([n, ...u]) => [n, u.map((x) => `https://${/^[^/]+\.[^/]+\./.test(x) ? x : `www.${x}`}`)]));
const places = JSON.parse(fs.readFileSync('.cache/open/kept.json', 'utf8'));
const dir = '.cache/sites'; fs.mkdirSync(dir, { recursive: true });
const plain = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ'’.]/g, '').toLowerCase();
const key = (p) => plain(`${p.name} ${p.hood}`).replace(/[^a-z0-9]+/g, '-');
const addressOf = (p) => ({ num: (p.city?.building ?? p.osm?.tags['addr:housenumber'] ?? '').trim(), street: plain(p.city?.street ?? p.osm?.tags['addr:street']).replace(/\s+/g, ' ') });
const digits = (s) => (s ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
/** Where on a page this place's street address stands. */
export function spots(p, text) {
  const t = (text ?? '').toLowerCase().replace(/[\u0300-\u036f'’.]/g, ' '); const { num, street } = addressOf(p);
  const word = street.replace(/\b(east|west|north|south|street|st|avenue|ave|av|the|of|americas|place|pl)\b/g, ' ').trim().split(/\s+/)[0]?.replace(/(st|nd|rd|th)$/, '');
  return num && word ? [...t.matchAll(new RegExp(`\\b${num}\\b[^\\d]{0,14}\\b${word}`, 'g'))].map((m) => m.index) : [];
}
export function shows(p, text) { // does this page name our place's own address or phone?
  const t = plain(text); const { num, street } = addressOf(p);
  const word = street.replace(/\b(east|west|north|south|street|st|avenue|ave|av|the|of|americas|place|pl|broadway)\b/g, (w) => (w === 'broadway' ? w : ' ')).trim().split(/\s+/)[0]?.replace(/(st|nd|rd|th)$/, '');
  const phone = digits(p.city?.phone); if (phone.length === 10 && t.replace(/\D/g, '').includes(phone)) return 'phone';
  return num && word && new RegExp(`\\b${num}\\b[^\\d]{0,14}\\b${word}`).test(t) ? 'address' : null;
}
async function read(p) {
  const file = `${dir}/${key(p)}.json`; if (fs.existsSync(file)) return;
  const t = p.osm?.tags ?? {}; let known = t.website ?? t['contact:website']; if (known && !/^https?:/.test(known)) known = `https://${known}`;
  const name = plain(p.name).replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, ''); const a = name.replace(/ /g, ''); const b = name.replace(/^the /, '').replace(/ /g, '');
  const tries = [known, ...new Set([...(IDEAS.get(p.name) ?? []), `https://www.${a}nyc.com`, `https://www.${a}.com`, `https://www.${b}ny.com`, `https://www.${b}restaurant.com`])].filter(Boolean);
  const out = { key: key(p), name: p.name, site: null, known: false, why: [], pages: [] };
  for (const [i, url] of tries.entries()) {
    const isKnown = known && i === 0; let home;
    try { home = await open(url, 'own site'); } catch (e) { out.why.push(`${url}: ${e.message}`); continue; }
    if (home.skipped) { out.why.push(`${url}: ${home.skipped}`); if (isKnown && /stay out|403/.test(home.skipped)) { out.site = url; out.known = true; break; } continue; }
    const pages = [home]; let proof = shows(p, home.text + home.ld.join(' '));
    if (isKnown || proof || home.text.length > 200) for (const u of inside(home).slice(0, isKnown ? 4 : 2)) { const x = await open(u, 'own site').catch(() => null); if (x?.text) { pages.push(x); proof ??= shows(p, x.text + x.ld.join(' ')); } }
    if (!isKnown && !proof) { out.why.push(`${url}: not proven to be this place`); continue; }
    out.site = home.final; out.known = !!isKnown; out.proof = proof; out.pages = pages.map(({ html, ...x }) => x); break;
  }
  fs.writeFileSync(file, JSON.stringify(out));
}
if (process.argv[1].endsWith('sites.mjs')) {
  const queue = [...places]; let done = 0;
  await Promise.all(Array.from({ length: 24 }, async () => { while (queue.length) { const p = queue.shift(); await read(p).catch((e) => console.error(p.name, e.message)); if (++done % 50 === 0) console.log(done); } }));
  console.log('done', done);
}
