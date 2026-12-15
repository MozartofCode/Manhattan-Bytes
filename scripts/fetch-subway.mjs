// Turns the MTA's public timetable into a small map of how long each hop takes and how often trains come,
// so the browser can work out a trip by itself. Open data, no key: the MTA's timetable, New York State's
// station list and New York City's neighborhoods. Needs `unzip`.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const DIR = '.cache/subway';
fs.mkdirSync(DIR, { recursive: true });
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
fs.writeFileSync(`${DIR}/feed.zip`, Buffer.from(await (await get('https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip')).arrayBuffer()));
const table = (name) => {
  const rows = execFileSync('unzip', ['-p', `${DIR}/feed.zip`, name], { maxBuffer: 2 ** 28, encoding: 'utf8' }).trim().split(/\r?\n/).map((l) => l.split(','));
  const head = rows.shift(); return { rows, at: (k) => head.indexOf(k) };
};
const metres = (a, b) => Math.hypot((a.lng - b.lng) * 84300, (a.lat - b.lat) * 111000);

// Stations: connected ones count as one, the way people use them.
const raw = await (await get('https://data.ny.gov/resource/5f5g-n3cz.json?$limit=600')).json();
const BORO = { M: 'Manhattan', Bk: 'Brooklyn', Q: 'Queens', Bx: 'Bronx', SI: 'Staten Island' };
const stations = raw.map((s) => ({ id: s.complex_id, name: s.stop_name, lines: s.daytime_routes.split(/\s+/).join(' '), boro: BORO[s.borough], lat: +(+s.latitude).toFixed(5), lng: +(+s.longitude).toFixed(5), stops: s.gtfs_stop_ids.split(/;\s*/) }))
  .sort((a, b) => a.id - b.id);
const byStop = new Map(stations.flatMap((s, i) => s.stops.map((x) => [x, i])));

// Four kinds of hour. `hours` is how long each lasts, to turn a count of trains into a wait.
const PERIODS = { day: ['Weekday', 600, 1200], evening: ['Weekday', 1230, 1410], night: ['Weekday', 60, 270], weekend: ['Saturday', 600, 1200] };
const trips = new Map(); { const t = table('trips.txt'); for (const r of t.rows) trips.set(r[t.at('trip_id')], { route: r[t.at('route_id')], service: r[t.at('service_id')] }); }
const runs = new Map(); {
  const t = table('stop_times.txt'); const [a, b, c, d] = ['trip_id', 'stop_id', 'departure_time', 'stop_sequence'].map(t.at);
  for (const r of t.rows) { const [h, m, s] = r[c].split(':').map(Number); if (!runs.has(r[a])) runs.set(r[a], []); runs.get(r[a]).push([+r[d], r[b], h * 60 + m + s / 60]); }
}
const median = (v) => v.sort((a, b) => a - b)[v.length >> 1];
const periods = {};
for (const [name, [service, from, to]] of Object.entries(PERIODS)) {
  const lines = new Map(); // "A N" -> hops and departures
  for (const [id, stops] of runs) {
    const trip = trips.get(id); if (trip?.service !== service) continue;
    stops.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i + 1 < stops.length; i++) {
      const [, stop, left] = stops[i]; if (left % 1440 < from || left % 1440 >= to) continue;
      const key = `${trip.route} ${stop.slice(-1)}`; const a = byStop.get(stop.slice(0, -1)); const b = byStop.get(stops[i + 1][1].slice(0, -1));
      if (a === undefined || b === undefined || a === b) continue;
      if (!lines.has(key)) lines.set(key, { hops: new Map(), left: new Map() });
      const l = lines.get(key); const hop = `${a} ${b}`;
      l.hops.set(hop, [...(l.hops.get(hop) ?? []), stops[i + 1][2] - left]); l.left.set(a, (l.left.get(a) ?? 0) + 1);
    }
  }
  const hours = (to - from) / 60;
  // [line, waits as station, minutes, ..., hops as from, to, minutes, ...]. A wait is half the gap between trains.
  periods[name] = [...lines].map(([key, l]) => [
    key.split(' ')[0],
    [...l.left].filter(([, n]) => n / hours >= 0.9).flatMap(([s, n]) => [s, Math.round(Math.min(15, (30 * hours) / n) * 10) / 10]),
    [...l.hops].filter(([, v]) => v.length / hours >= 0.9).flatMap(([hop, v]) => [...hop.split(' ').map(Number), Math.round(median(v) * 10) / 10]),
  ]).filter((l) => l[2].length);
}
// The Staten Island Ferry: 25 minutes, every half hour. It isn't in the subway's timetable.
const [george, ferry] = [stations.findIndex((s) => /^St George/.test(s.name)), stations.findIndex((s) => /South Ferry/.test(s.name))];
if (george < 0 || ferry < 0) throw new Error('No ferry terminals in the station list');
for (const p of Object.values(periods)) p.push(['Ferry', [george, 12], [george, ferry, 25]], ['Ferry', [ferry, 12], [ferry, george, 25]]);

// Neighborhoods, each standing at the station nearest its middle.
const WHOLE = /^(Bedford-Stuyvesant|Co-op City)/;
const parts = new Map();
for (const n of await (await get('https://data.cityofnewyork.us/resource/9nt8-h7nd.json?$limit=400&$select=boroname,ntaname,ntatype,the_geom')).json()) {
  if (n.ntatype !== '0') continue;
  const ring = n.the_geom.coordinates.map((p) => p[0]).reduce((a, b) => (b.length > a.length ? b : a));
  let [area, x, y] = [0, 0, 0];
  for (let i = 0; i + 1 < ring.length; i++) { const f = (ring[i][0] + 74) * (ring[i + 1][1] - 40.7) - (ring[i + 1][0] + 74) * (ring[i][1] - 40.7); area += f; x += (ring[i][0] + ring[i + 1][0] + 148) * f; y += (ring[i][1] + ring[i + 1][1] - 81.4) * f; }
  const [lng, lat] = [x / (3 * area) - 74, y / (3 * area) + 40.7]; const size = Math.abs(area);
  const bare = n.ntaname.replace(/\s*\([^)]*\)/g, '');
  for (const name of WHOLE.test(bare) ? [bare] : bare.split('-')) { const key = `${name}|${n.boroname}`; parts.set(key, [...(parts.get(key) ?? []), [lng, lat, size]]); }
}
// Where the middle of the map isn't where people mean.
const BETTER = { 'Union Square': '14 St-Union Sq', 'Times Square': 'Times Sq-42 St', 'Hudson Yards': '34 St-Hudson Yards', 'Lenox Hill': '68 St-Hunter College', Astoria: '30 Av', 'Long Island City': 'Court Sq', 'Red Hook': 'Smith-9 Sts', 'Kew Gardens': 'Kew Gardens-Union Tpke', 'Jackson Heights': '74 St-Broadway', Woodside: '61 St-Woodside', 'Rockaway Park': 'Rockaway Park-Beach 116 St', 'Belle Harbor': 'Rockaway Park-Beach 116 St', Tottenville: 'Tottenville', Elmhurst: 'Elmhurst Av', 'Financial District': 'Fulton St' };
const hoods = [];
for (const [key, list] of parts) {
  const [name, boro] = key.split('|'); const total = list.reduce((s, p) => s + p[2], 0);
  const at = { lng: list.reduce((s, p) => s + p[0] * p[2], 0) / total, lat: list.reduce((s, p) => s + p[1] * p[2], 0) / total };
  const better = BETTER[name] && stations.map((s, i) => [0, i]).filter(([, i]) => stations[i].boro === boro && stations[i].name.includes(BETTER[name]));
  if (better && !better.length) console.warn(`No station called ${BETTER[name]} in ${boro}`);
  const near = better?.[0] ?? stations.map((s, i) => [metres(s, at), i]).sort((a, b) => a[0] - b[0])[0];
  if (near[0] < 2200) hoods.push([name, boro, near[1]]);
}
hoods.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

fs.writeFileSync('data/subway.json', JSON.stringify({ builtAt: new Date().toISOString().slice(0, 10), stations: stations.map((s) => [+s.id, s.name, s.lines, s.boro, s.lat, s.lng]), hoods, periods }));
console.log(`${stations.length} stations, ${hoods.length} neighborhoods, ${Object.entries(periods).map(([k, v]) => `${k}: ${v.length} lines`).join(', ')}, ${(fs.statSync('data/subway.json').size / 1024).toFixed(0)} KB`);
