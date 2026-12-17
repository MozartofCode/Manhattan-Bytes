import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ANYWHERE, arc, areasOf, dinnerTime, isSoon, kindOf, nightHash, planNight, readNight, schedule, story, swap } from '../src/lib/night.ts';
import { reviewLinks } from '../src/lib/links.ts';
import { hardToWalkInto } from '../src/lib/near.ts';
import { pageOnly } from '../src/lib/visits.ts';
import { emojiFor, nightText, placeText } from '../src/lib/share.ts';

const { places } = JSON.parse(fs.readFileSync('data/curated.json'));
const wish = (x = {}) => ({ mood: 'date', budget: 'mid', area: ANYWHERE, after: 'both', at: { day: 2, minute: 1140 }, ...x });
const MOODS = ['date', 'friends', 'classic', 'easy'];

test('every neighborhood has an evening at seven, any day, any budget, and every stop is open', () => {
  for (const area of [ANYWHERE, ...areasOf(places)]) for (const budget of ['cheap', 'mid', 'splurge']) for (let day = 0; day < 7; day++) {
    const w = wish({ area, budget, mood: MOODS[day % 4], at: { day, minute: 1140 } }); const n = planNight(places, w); const at = `${area} ${budget} ${day}`;
    assert.equal(n?.length, 3, at); assert.equal(new Set(n.map((p) => p.id)).size, 3, at);
    assert.deepEqual(n.map(kindOf).sort(), ['dessert', 'dinner', 'drinks'], at); assert.equal(kindOf(n[0]), 'dinner', at);
    const stops = schedule(n, w.at); assert.ok(stops.every((s) => s.open && s.walk <= 30), at);
    if (area !== ANYWHERE) assert.equal(n[0].neighborhood, area); assert.ok(!n[0].bookAhead, at);
    assert.ok(budget === 'cheap' ? n[0].priceLevel <= 2 : budget === 'mid' ? n[0].priceLevel <= 3 : n[0].priceLevel >= 3, at);
  }
});
test('drinks and dessert can each be left out', () => { for (const after of ['drinks', 'dessert']) assert.deepEqual(planNight(places, wish({ after })).map(kindOf), ['dinner', after]); });
test('with no time to book, dinner is somewhere to walk into', () => { for (let seed = 0; seed < 8; seed++) assert.ok(!hardToWalkInto(planNight(places, wish({ budget: 'splurge' }), seed, true)[0])); });
test('another night is another night, and a swap changes one stop', () => {
  const w = wish(); const seen = []; for (let i = 0; i < 6; i++) { const n = planNight(places, w, i, false, seen); assert.ok(n.every((p) => !seen.includes(p.id))); seen.push(...n.map((p) => p.id)); }
  const n = planNight(places, w); for (const i of [0, 1, 2]) { const p = swap(places, w, n, i, []); assert.ok(p && !n.includes(p)); assert.equal(kindOf(p), kindOf(n[i])); assert.ok(schedule(n.map((x, k) => (k === i ? p : x)), w.at).every((s) => s.open)); }
});
test('the reason is two sentences that name every stop', () => {
  for (const mood of MOODS) for (const after of ['both', 'drinks', 'dessert']) { const w = wish({ mood, after }); const n = planNight(places, w); const [a, b] = story(schedule(n, w.at)); assert.match(a, /^(Two|Three) stops (in|on|between|from) .+ minutes? on foot in all, .+\.$/); for (const p of n) assert.ok(b.includes(p.name)); assert.doesNotMatch(a + b, /undefined|null/); }
});
test('a late evening runs past midnight without losing the day', () => { const s = schedule(planNight(places, wish({ at: { day: 6, minute: 1290 } })) ?? planNight(places, wish({ after: 'drinks', at: { day: 6, minute: 1290 } })), { day: 6, minute: 1290 }); for (const x of s) assert.ok(x.arrive.minute < 1440 && (x.arrive.day === 6 || x.arrive.day === 0)); });
test('dinner is at seven, sooner if it is already evening, tomorrow if it is too late', () => {
  for (const [now, then] of [[[1, 600], [1, 1140]], [[1, 1150], [1, 1170]], [[1, 1285], [2, 1140]], [[6, 1430], [0, 1140]], [[3, 60], [3, 1140]]]) assert.deepEqual(dinnerTime({ day: now[0], minute: now[1] }), { day: then[0], minute: then[1] });
  assert.ok(isSoon({ day: 1, minute: 1140 }, { day: 1, minute: 1100 })); assert.ok(!isSoon({ day: 1, minute: 1140 }, { day: 1, minute: 600 }));
});
test('an evening survives its link, and nonsense is ignored', () => {
  for (const w of [wish(), wish({ mood: 'friends', budget: 'cheap', area: "Hell's Kitchen", after: 'drinks', at: { day: 5, minute: 1260 } })]) { const ids = planNight(places, w).map((p) => p.id); assert.deepEqual(readNight(nightHash(ids, w), places), { ids, wish: w }); }
  for (const h of ['', '#crowds', '#n=', '#n=aaaaa-bbbbb-21140-000', '#n=<b>-21140-000']) assert.equal(readNight(h, places), null, h);
  const link = nightHash(planNight(places, wish()).map((p) => p.id), wish()); assert.ok(link.length < 40, link);
  for (const [a, b] of [['-21140-', '-29999-'], ['-21140-', '-91140-'], ['-010', '-999']]) { assert.ok(link.includes(a)); assert.equal(readNight(link.replace(a, b), places), null); }
  const code = (p) => nightHash([p.id], wish()).slice(3, 8); assert.equal(new Set(places.map(code)).size, places.length, 'two places share a code');
});
test('the line on the map runs through every stop', () => { const n = planNight(places, wish()); const line = arc(n); for (const p of n) assert.ok(line.some(([x, y]) => Math.abs(x - p.lng) < 1e-9 && Math.abs(y - p.lat) < 1e-9)); });
test('review links go to the right place on the right site', () => {
  for (const p of places) { const l = reviewLinks(p); assert.deepEqual(l.map((x) => new URL(x.url).hostname), ['www.google.com', 'www.yelp.com', 'www.reddit.com', 'www.tiktok.com']); assert.equal(new URL(l[0].url).searchParams.get('query'), `${p.name}, ${p.address}, New York, NY`); assert.ok(new URL(l[2].url).searchParams.get('q').includes(p.name)); }
});

const url = 'https://example.com/x'; const cells = (s) => [...new Intl.Segmenter().segment(s)].length;
const grid = (text) => text.split('\n').filter((l) => /^[⬛🟩🟨🟥🟪🌙🌞]/u.test(l));
test('a shared evening is a skyline with even rows, every stop and the link', () => {
  for (const mood of MOODS) for (const after of ['both', 'drinks', 'dessert']) for (const day of [1, 5]) { const w = wish({ mood, after, at: { day, minute: 1200 } }); const stops = schedule(planNight(places, w), w.at); const t = nightText(stops, w, url); const g = grid(t);
    assert.equal(g.length, 5); assert.ok(g.every((r) => cells(r) === stops.length * 3 - 1), t); assert.ok(stops.every((s) => t.includes(s.place.name))); assert.ok(t.endsWith(`\n\n${url}`)); assert.doesNotMatch(t, /undefined|null|NaN/); }
});
test('every place can be shared, with even rows no wider than a phone and nothing missing', () => {
  for (const p of places) for (const now of [{ day: 2, minute: 1140 }, { day: 0, minute: 60 }]) { const t = placeText(p, now, url); const g = grid(t); const w = cells(g[0]);
    assert.ok(g.length >= 4 && w <= 8 && g.every((r) => cells(r) === w), t); assert.ok(t.includes(p.name) && t.endsWith(`\n\n${url}`)); assert.doesNotMatch(t, /undefined|null|NaN/); assert.equal([...emojiFor(p)].length, 1); }
});
test('counting a visit never includes the planned night', () => {
  const link = `https://example.com/${nightHash(planNight(places, wish()).map((p) => p.id), wish())}`; assert.equal(pageOnly(link), 'https://example.com/');
  assert.equal(pageOnly('https://example.com/r/attaboy?x=1#n=abc'), 'https://example.com/r/attaboy'); assert.equal(pageOnly('https://example.com/about/'), 'https://example.com/about/');
});
