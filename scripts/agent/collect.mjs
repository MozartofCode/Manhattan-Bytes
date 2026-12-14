// Step 1 of the agent: open the pages we may open, and keep a dated copy to compare with next time.
// Only the restaurant's own site and open city data. Review sites are out: their terms forbid
// automated copying (Wanderlog, TripExpert, Time Out), even where robots.txt would let us in.
//   node scripts/agent/collect.mjs <place-id> …      add a page we found ourselves: <place-id>=own:https://…
// Copies go to .cache/agent (never committed: they are other people's words).
import fs from 'node:fs';
import { get, inside, open } from './read.mjs';

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const places = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places;

async function city(p) { // New York City's restaurant inspections: free, open data
  const [num] = p.address.split(' '); const word = p.name.normalize('NFD').replace(/[^a-z ]/gi, '').split(' ').filter((w) => !/^(the|cafe|original)$/i.test(w))[0].toUpperCase().slice(0, 5);
  const q = new URLSearchParams({ $where: `building='${num}' AND boro='Manhattan' AND (phone='${(p.phone ?? '').slice(2)}' OR upper(dba) like '%${word}%')`, $order: 'inspection_date DESC', $limit: '40' });
  const url = `https://data.cityofnewyork.us/resource/43nn-pn8j.json?${q}`; const r = await get(url);
  return { url, kind: 'city', at: new Date().toISOString(), rows: r.status === 200 ? JSON.parse(r.body) : [] };
}

for (const arg of process.argv.slice(2)) {
  const [, id, , extra] = arg.match(/^([^=]+)(?:=(own):(.+))?$/) ?? [];
  const p = places.find((x) => x.id === id); if (!p) { console.error(`no place called ${id}`); continue; }
  const pages = [await city(p)];
  if (p.website) {
    const home = await open(p.website, 'own site'); pages.push(home);
    if (home.html) for (const u of inside(home)) pages.push(await open(u, 'own site'));
  }
  if (extra) pages.push(await open(extra, 'own site'));
  for (const x of pages) delete x.html;
  const dir = `.cache/agent/${id}`; fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/${today}.json`, JSON.stringify({ id, day: today, pages }, null, 1));
  console.log(`\n${p.name}`); for (const x of pages) console.log(`  ${x.skipped ? 'skip' : 'read'} ${x.kind.padEnd(8)} ${x.url.slice(0, 92)} ${x.skipped ?? (x.rows ? `${x.rows.length} rows` : `${x.text.length} letters`)}`);
}
