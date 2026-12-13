// Derives data/shore-glow.json: the shoreline without piers, so a wide blurred
// line doesn't pile up on every jetty (Visvalingam simplification).
import fs from 'node:fs';
const MIN_AREA = 32000; // m² – a pier is a thinner triangle than this
const { geometry } = JSON.parse(fs.readFileSync('data/manhattan.json'));
const area = (a, b, c) => Math.abs(((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * 84300 * 111000) / 2;
const rings = geometry.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length).slice(0, 4).map((ring) => {
  const r = ring.slice(0, -1);
  while (r.length > 8) {
    let min = Infinity; let at = -1;
    for (let i = 0; i < r.length; i++) { const s = area(r.at(i - 1), r[i], r[(i + 1) % r.length]); if (s < min) { min = s; at = i; } }
    if (min > MIN_AREA) break;
    r.splice(at, 1);
  }
  // Two rounds of corner cutting take the facets off.
  let out = r;
  for (let k = 0; k < 2; k++) out = out.flatMap((p, i) => { const q = out[(i + 1) % out.length]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]]; });
  return [...out, out[0]].map((p) => p.map((n) => +n.toFixed(5)));
});
fs.writeFileSync('data/shore-glow.json', JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: rings } }));
console.log('glow ring points', rings.map((r) => r.length));
