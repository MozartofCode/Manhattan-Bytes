// Website and phone for each place, from OpenStreetMap (free, no key). Writes scripts/seed-contacts.json.
// Links that are dead, or that lead to a delivery or listing site, are left out.
import fs from 'node:fs';
const { places } = JSON.parse(fs.readFileSync('data/curated.json'));
const norm = (s) => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase().replace(/^(the|original) /, '').trim();
const near = (p) => `(around:150,${p.lat},${p.lng})`;
const query = `[out:json][timeout:120];(${places.map((p) => `nwr${near(p)}[name][~"^(contact:)?(website|phone)$"~"."][amenity~"restaurant|cafe|bar|pub|fast_food|ice_cream"];nwr${near(p)}[name][~"^(contact:)?(website|phone)$"~"."][shop];`).join('')});out center tags;`;
let found;
for (const host of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  const r = await fetch(host, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'restaurant-map-build/1.0' } }).catch(() => null);
  if (r?.ok) { found = (await r.json()).elements; break; }
  console.warn(host, r?.status);
}
if (!found) process.exit(1);
const LISTING = /yelp|grubhub|seamless|doordash|ubereats|facebook|instagram|opentable|resy\.com|tripadvisor|google\./i;
const phone = (s) => { const d = s?.split(/[;,]/)[0].replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return /^(212|332|347|516|646|718|917|929)[2-9]\d{6}$/.test(d ?? '') ? `+1${d}` : undefined; };
// Official sites OpenStreetMap lacks. Each was opened and names the restaurant.
const SITES = {
  "Cervo's": 'https://www.cervosnyc.com', Balthazar: 'https://balthazarny.com', "Raoul's": 'https://raouls.com', Ippudo: 'https://www.ippudous.com',
  "John's of Bleecker Street": 'https://johnsofbleecker.com', 'I Sodi': 'https://www.isodinyc.com', "L'Artusi": 'https://www.lartusi.com',
  '4 Charles Prime Rib': 'https://www.nycprimerib.com', 'Minetta Tavern': 'https://minettatavernny.com', Buvette: 'https://ilovebuvette.com',
  Semma: 'https://www.semma.nyc', 'Jeju Noodle Bar': 'https://jejunoodlebar.com', 'Sushi Nakazawa': 'https://www.sushinakazawa.com',
  "L'Industrie Pizzeria": 'https://www.lindustriebk.com', Cote: 'https://www.cotekoreansteakhouse.com', 'S&P Lunch': 'https://sandwich.place', 'Los Tacos No. 1': 'https://www.lostacos1.com',
  Miznon: 'https://www.miznonusa.com', 'The Halal Guys': 'https://thehalalguys.com', Margon: 'https://www.margonrestaurant.com',
  'Sushi Yasuda': 'https://sushiyasuda.com', "Gray's Papaya": 'https://grayspapaya.nyc', "Le Veau d'Or": 'https://www.lvdnyc.com',
  Frenchette: 'https://www.frenchettenyc.com', 'Locanda Verde': 'https://www.locandaverdenyc.com', "Adrienne's Pizzabar": 'https://www.adriennespizzabar.com',
  'The Dead Rabbit': 'https://www.thedeadrabbit.com', Atomix: 'https://www.atomixnyc.com',
};
const out = {};
await Promise.all(places.map(async (p) => {
  const n = norm(p.name);
  const hit = found.map((e) => ({ t: e.tags, d: Math.hypot(((e.lon ?? e.center.lon) - p.lng) * 84300, ((e.lat ?? e.center.lat) - p.lat) * 111000) }))
    .filter(({ t, d }) => { const q = norm(t.name); return d < 150 && (q === n || (q.length > 4 && (q.includes(n) || n.includes(q)))); }).sort((a, b) => a.d - b.d)[0]?.t;
  if (!hit && !SITES[p.name]) return;
  let url = SITES[p.name] ?? (hit.website ?? hit['contact:website'])?.split(';')[0].trim();
  if (url && !/^https?:/.test(url)) url = `https://${url}`;
  let website;
  if (url && !LISTING.test(url)) {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'Mozilla/5.0' } }).catch(() => null);
    // 403 and 429 mean the site is there but doesn't like scripts.
    if (r && (r.ok || [403, 429].includes(r.status)) && !LISTING.test(r.url)) website = url.replace(/^http:/, r.url.startsWith('https:') ? 'https:' : 'http:');
    else console.warn('DROPPED', p.name, url, r?.status ?? 'no answer');
  }
  const tel = phone(hit?.phone ?? hit?.['contact:phone']);
  if (website || tel) out[p.name] = { ...(website && { website }), ...(tel && { phone: tel }) };
}));
fs.writeFileSync('scripts/seed-contacts.json', JSON.stringify(Object.fromEntries(places.filter((p) => out[p.name]).map((p) => [p.name, out[p.name]])), null, 1));
const all = Object.values(out); console.log(`${all.filter((x) => x.website).length} websites, ${all.filter((x) => x.phone).length} phones`);
console.log('NO WEBSITE', places.filter((p) => !out[p.name]?.website).map((p) => p.name).join(', '));
