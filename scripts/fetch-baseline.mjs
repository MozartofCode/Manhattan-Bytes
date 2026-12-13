// Pulls every Manhattan restaurant, cafe, bar and pub from OpenStreetMap (one
// polite request) and the borough outline from NYC Open Data.
import { writeFile } from 'node:fs/promises';

const UA = { 'User-Agent': 'nyc-food-map-build-script' };
const query = `[out:json][timeout:120];
area["name"="Manhattan"]["boundary"="administrative"]["admin_level"="7"]->.m;
nwr["amenity"~"^(restaurant|cafe|bar|fast_food|pub|ice_cream)$"]["name"](area.m);
out center tags;`;

const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
let osm;
for (const url of endpoints) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ data: query }) });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    osm = await res.json();
    if (osm.elements.length) break;
  } catch (e) { console.warn(`${url}: ${e.message}`); }
}
if (!osm?.elements.length) { console.error('No Overpass data; baseline left unchanged.'); process.exit(1); }

const places = osm.elements.map((e) => ({
  osmId: `${e.type}/${e.id}`,
  name: e.tags.name,
  lat: +(e.lat ?? e.center.lat).toFixed(5),
  lng: +(e.lon ?? e.center.lon).toFixed(5),
  cuisine: e.tags.cuisine?.split(';').map((s) => s.trim()) ?? [],
  amenity: e.tags.amenity,
  ...(e.tags.opening_hours && { openingHours: e.tags.opening_hours }),
}));
await writeFile('data/baseline.json', JSON.stringify({ generatedAt: new Date().toISOString(), places }));
console.log(`baseline: ${places.length} places`);

const b = await fetch('https://data.cityofnewyork.us/resource/gthc-hcne.geojson?$limit=10', { headers: UA });
const gj = await b.json();
console.log('boroughs', b.status, gj.features?.map((f) => [JSON.stringify(f.properties).slice(0, 120), JSON.stringify(f.geometry).length]));
const m = gj.features?.find((f) => /manhattan/i.test(JSON.stringify(f.properties)));
if (m) {
  // Drop slivers (piers, rocks) and thin the vertices to roughly 8 m.
  const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const thin = (r) => { const out = [r[0]]; for (const p of r) { const q = out.at(-1); if (Math.hypot((p[0] - q[0]) * 0.76, p[1] - q[1]) > 0.00008) out.push(p); } out.push(r[0]); return out.map((p) => p.map((n) => +n.toFixed(5))); };
  const polys = (m.geometry.type === 'Polygon' ? [m.geometry.coordinates] : m.geometry.coordinates).filter((p) => area(p[0]) > 4e-6).map((p) => [thin(p[0])]);
  await writeFile('data/manhattan.json', JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: polys } }));
  console.log('outline polygons', polys.length, polys.map((p) => p[0].length));
}
