// Step 1 of the agent: open the pages we may open, and keep a dated copy to compare with next time.
//   node scripts/agent/collect.mjs <place-id> …      add a page we found ourselves: <place-id>=own:https://… or =review:https://…
// Copies go to .cache/agent (never committed: they are other people's words).
import fs from 'node:fs';
import { allowed, parse } from './robots.mjs';

const UA = 'Mozilla/5.0 (compatible; generic-reader)';
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const places = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const get = async (url) => {
  try { const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) }); return { status: r.status, url: r.url, body: await r.text() }; }
  catch (e) { return { status: 0, url, body: '', error: e.cause?.code ?? e.name }; }
};
const entity = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', eacute: 'é' };
const decode = (s) => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => entity[n] ?? m);
const textOf = (html) => decode(html.replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ldOf = (html) => [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());

const rules = new Map(); const last = new Map();
async function may(url) {
  const { origin } = new URL(url);
  if (!rules.has(origin)) {
    const r = await get(`${origin}/robots.txt`);
    // No file means no rules. A refusal or a broken site means we stay out.
    rules.set(origin, r.status === 200 ? (/<html/i.test(r.body.slice(0, 300)) ? [] : parse(r.body)) : r.status === 404 || r.status === 410 ? [] : null);
  }
  const g = rules.get(origin); return g !== null && allowed(g, url);
}
async function open(url, kind) {
  if (!(await may(url))) return { url, kind, skipped: 'the site asks automated readers to stay out' };
  const host = new URL(url).host; const since = Date.now() - (last.get(host) ?? 0);
  if (since < 1500) await wait(1500 - since); last.set(host, Date.now());
  const r = await get(url);
  if (r.status !== 200) return { url, kind, skipped: `didn't open (${r.status || r.error})` };
  return { url, kind, final: r.url, at: new Date().toISOString(), text: textOf(r.body), ld: ldOf(r.body), html: r.body };
}
const USEFUL = /menu|hour|visit|location|contact|reserv|faq|about|info|order/i;
function inside(page) { // the restaurant's own menu, hours and contact pages
  const home = new URL(page.final); const found = new Map();
  for (const m of page.html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(decode(m[1]), home); } catch { continue; }
    if (u.host.replace(/^www\./, '') !== home.host.replace(/^www\./, '') || /\.(pdf|jpe?g|png|webp)$/i.test(u.pathname) || u.pathname === home.pathname) continue;
    if (USEFUL.test(u.pathname) || USEFUL.test(textOf(m[2]))) found.set(u.origin + u.pathname, 1);
  }
  return [...found.keys()].sort((a, b) => Number(/menu|hour|location|contact/i.test(b)) - Number(/menu|hour|location|contact/i.test(a))).slice(0, 6);
}
async function city(p) { // New York City's restaurant inspections: free, open data
  const [num] = p.address.split(' '); const word = p.name.normalize('NFD').replace(/[^a-z ]/gi, '').split(' ').filter((w) => !/^(the|cafe|original)$/i.test(w))[0].toUpperCase().slice(0, 5);
  const q = new URLSearchParams({ $where: `building='${num}' AND boro='Manhattan' AND (phone='${(p.phone ?? '').slice(2)}' OR upper(dba) like '%${word}%')`, $order: 'inspection_date DESC', $limit: '40' });
  const url = `https://data.cityofnewyork.us/resource/43nn-pn8j.json?${q}`; const r = await get(url);
  return { url, kind: 'city', at: new Date().toISOString(), rows: r.status === 200 ? JSON.parse(r.body) : [] };
}

for (const arg of process.argv.slice(2)) {
  const [, id, kind, extra] = arg.match(/^([^=]+)(?:=(own|review):(.+))?$/) ?? [];
  const p = places.find((x) => x.id === id); if (!p) { console.error(`no place called ${id}`); continue; }
  const pages = [await city(p)];
  if (p.website) {
    const home = await open(p.website, 'own site'); pages.push(home);
    if (home.html) for (const u of inside(home)) pages.push(await open(u, 'own site'));
  }
  for (const s of p.sources) pages.push({ ...(await open(s.url, 'review')), publisher: s.publisher });
  if (extra) pages.push(await open(extra, kind === 'own' ? 'own site' : 'review'));
  for (const x of pages) delete x.html;
  const dir = `.cache/agent/${id}`; fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/${today}.json`, JSON.stringify({ id, day: today, pages }, null, 1));
  console.log(`\n${p.name}`); for (const x of pages) console.log(`  ${x.skipped ? 'skip' : 'read'} ${x.kind.padEnd(8)} ${x.url.slice(0, 92)} ${x.skipped ?? (x.rows ? `${x.rows.length} rows` : `${x.text.length} letters`)}`);
}
