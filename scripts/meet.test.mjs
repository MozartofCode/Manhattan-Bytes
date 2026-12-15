import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { findStarts, nearestStart, pathTo, periodAt, reach, startsOf, tripTo } from '../src/lib/subway.ts';
import { FAIREST, meet, planHash, readPlan, tripsText, why } from '../src/lib/meet.ts';
import { openStatus, parseHours } from '../src/lib/hours.ts';

const net = JSON.parse(fs.readFileSync('data/subway.json'));
const { places } = JSON.parse(fs.readFileSync('data/curated.json'));
const start = (q) => findStarts(net, q)[0];
const TUESDAY_7PM = { day: 2, minute: 1140 };
const plan = (names, now = TUESDAY_7PM, planned = false) => { const s = names.map(start); return { s, m: meet(net, places, s.map((x) => reach(net, x, periodAt(now))), now, planned) }; };

test('starting points are found the way people type them', () => {
  for (const [typed, label] of [['astoria', 'Astoria'], ['hells kit', "Hell's Kitchen"], ['fidi', 'Financial District'], ['bed stuy', 'Bedford-Stuyvesant'], ['union square', 'Union Square'], ['grand central', 'Grand Central-42 St'], ['125th street', '125 St']]) assert.equal(start(typed).label, label, typed);
  assert.equal(findStarts(net, 'zzzz').length, 0); assert.equal(findStarts(net, ' ').length, 0);
});
test('every starting point has its own link name', () => { const keys = startsOf(net).map((s) => s.key); assert.equal(new Set(keys).size, keys.length); for (const k of keys) assert.match(k, /^[a-z0-9-]+$/); });
test('trips take about as long as they do in real life', () => {
  const ride = (a, b, now = TUESDAY_7PM) => reach(net, start(a), periodAt(now)).to[start(b).station];
  for (const [a, b, low, high] of [['bedford av', '14 st union sq', 7, 15], ['flushing main', 'times sq', 32, 46], ['inwood', 'fulton st', 38, 58], ['coney island', 'times sq', 48, 68]]) { const t = ride(a, b); assert.ok(t >= low && t <= high, `${a} to ${b}: ${t}`); }
  assert.ok(ride('bedford av', '14 st union sq', { day: 2, minute: 120 }) > ride('bedford av', '14 st union sq'), 'nights are slower');
});
test('every station can reach Manhattan at any hour', () => {
  for (const period of Object.keys(net.periods)) { const r = reach(net, start('times sq'), period); assert.ok([...r.to].filter((t) => t < 180).length > 400, period); }
});
test('short trips are walked, and every path ends at the place', () => {
  const s = start('union square'); const r = reach(net, s, 'day'); const near = { lat: s.spot.lat + 0.002, lng: s.spot.lng };
  assert.equal(tripTo(net, r, near).station, null);
  for (const p of places.slice(0, 40)) assert.deepEqual(pathTo(net, r, p).at(-1), [p.lng, p.lat]);
});
test('the first place is fair, and open when the last person walks in', () => {
  for (const names of [['astoria', 'park slope'], ['inwood', 'bushwick', 'fidi'], ['harlem', 'fidi']]) {
    const { m } = plan(names); assert.ok(m.length > 8 && m.length <= FAIREST); assert.equal(new Set(m.map((x) => x.place.id)).size, m.length);
    for (const x of m) assert.equal(openStatus(x.place.openingHours, x.arrive).open, true, x.place.name);
    assert.ok(m[0].longest <= Math.min(...m.map((x) => x.longest)) + 14, names.join());
    assert.ok(m[0].crowd.name !== 'packed' && !['bar-drinks', 'cafe-dessert'].includes(m[0].place.group), m[0].place.name);
  }
});
test('the answer is two sentences', () => {
  const { s, m } = plan(['astoria', 'fidi']);
  for (const x of m) { const [a, b] = why(x, s); assert.match(a, /^(An even trip|A fair trip|The best balance) for both of you: \d+ min from Astoria and \d+ from the Financial District\.$/); assert.match(b, /^Expect it .+\.$/); }
  assert.equal(tripsText([20, 31, 25, 9], []), 'nobody travels more than 31 min');
});
test('a planned hour is when they meet, not when they leave', () => { for (const x of plan(['astoria', 'park slope'], TUESDAY_7PM, true).m) assert.deepEqual(x.arrive, TUESDAY_7PM); });
test('a plan survives its link, and nonsense is ignored', () => {
  for (const p of [{ starts: ['astoria', '611'], at: null }, { starts: ['murray-hill-queens', 'soho'], at: { day: 5, minute: 1140 } }]) assert.deepEqual(readPlan(planHash(p)), p);
  for (const h of ['', '#crowds', '#meet=', '#meet=<b>', '#meet=a&at=9-10']) assert.equal(readPlan(h), null, h);
  assert.equal(readPlan('#meet=a+b+c+d+e+f+g').starts.length, 5);
});
test('someone far away has no nearest station', () => { assert.equal(nearestStart(net, { lat: 51.5, lng: 0 }), null); assert.ok(nearestStart(net, { lat: 40.7359, lng: -73.9906 }).label.includes('Union Sq')); });
test('hours that cannot be right count as unknown', () => { assert.equal(parseHours('Mo-Su 18:00-16:00'), null); assert.ok(parseHours('Mo-Su 05:30-04:00')); assert.ok(parseHours('Mo-Su 18:00-18:00')); });
