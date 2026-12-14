// Finds the building each curated place sits in: NYC Open Data building footprints (free, no key).
// Output is compact: the outline in metres (east, north) around its own center, plus its height.
import fs from 'node:fs';
const { places } = JSON.parse(fs.readFileSync('data/curated.json'));
const CACHE = '.cache/buildings.json';
fs.mkdirSync('.cache', { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE)) : {};
const KX = 84300; const KY = 111000;
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0)) / 2;
const inside = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x, y] = r[i]; const [a, b] = r[j]; if (y > 0 !== b > 0 && 0 < ((a - x) * -y) / (b - y) + x) c = !c; } return c; };
const toEdge = (r) => Math.min(...r.map(([x, y], i) => { const [a, b] = r[(i + 1) % r.length]; const dx = a - x; const dy = b - y; const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x + t * dx, y + t * dy); }));

const found = {};
for (const p of places) {
  const key = `${p.lat},${p.lng}`;
  if (!cache[key]) {
    const q = new URLSearchParams({ $limit: '60', $select: 'the_geom,bin,height_roof', $where: `within_circle(the_geom,${p.lat},${p.lng},70)` });
    const r = await fetch(`https://data.cityofnewyork.us/resource/5zhs-2jue.json?${q}`);
    if (!r.ok) throw new Error(`${p.name}: ${r.status} ${await r.text()}`);
    cache[key] = await r.json();
    await new Promise((ok) => setTimeout(ok, 150));
  }
  found[p.id] = cache[key].map((b) => {
    const ring = b.the_geom.coordinates[0][0].slice(0, -1).map(([lng, lat]) => [(lng - p.lng) * KX, (lat - p.lat) * KY]); // around the pin
    return { bin: b.bin, h: +(b.height_roof ?? 40) * 0.3048, ring, a: area(ring), d: inside(ring) ? 0 : toEdge(ring) };
  }).filter((b) => b.a > 30).sort((a, b) => a.d - b.d)[0];
}
fs.writeFileSync(CACHE, JSON.stringify(cache));

const shared = new Map();
for (const p of places) if (p.researched && found[p.id]) shared.set(found[p.id].bin, (shared.get(found[p.id].bin) ?? 0) + 1);
// A shorter card takes the building only if nobody else has it.
for (const p of places) if (!p.researched && found[p.id]) { const { bin } = found[p.id]; if (shared.has(bin)) found[p.id] = undefined; else shared.set(bin, 1); }
const out = {}; const stalls = [];
for (const p of places) {
  const b = found[p.id];
  // Carts, food-hall counters and whole-block buildings get a plain stall at the pin instead.
  if (!b || b.d > 25 || b.a > 4000 || shared.get(b.bin) > 1) { stalls.push(p.name); out[p.id] = { c: [0, 0], h: 14, ring: [[-8, -8], [8, -8], [8, 8], [-8, 8]] }; continue; }
  const c = [0, 1].map((k) => b.ring.reduce((s, q) => s + q[k], 0) / b.ring.length);
  const r1 = (n) => Math.round(n * 10) / 10;
  out[p.id] = { c: c.map(r1), h: r1(b.h), ring: b.ring.map(([x, y]) => [r1(x - c[0]), r1(y - c[1])]) };
}
fs.writeFileSync('data/buildings.json', JSON.stringify(out));
console.log(`${places.length - stalls.length} real buildings, ${stalls.length} stalls`);
