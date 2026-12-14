import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSearch, parse, without } from '../src/lib/search.ts';
import { openStatus } from '../src/lib/hours.ts';
import { skyAt, sunTimes } from '../src/lib/sky.ts';

const { places } = JSON.parse(fs.readFileSync('data/curated.json'));
const search = createSearch(places);
const top = (q, g) => search(q, g).matches.slice(0, 5);
const labels = (q) => parse(q).facets.map((f) => f.label).sort();

test('parses natural phrases into facets', () => {
  assert.deepEqual(labels('cheap late-night ramen'), ['Cheap', 'Late night', 'Ramen']);
  assert.deepEqual(labels('date night West Village'), ['Date night', 'West Village']);
  assert.deepEqual(labels('best slice under $5'), ['Pizza', 'Under $5']);
  assert.deepEqual(labels('brunch on the UWS'), ['Brunch', 'Upper West Side']);
  assert.deepEqual(labels('pizza in east harlem'), ['East Harlem', 'Pizza']);
});
test('headline searches return sensible places', () => {
  for (const p of top('best slice under $5')) assert.ok(p.cuisine.includes('pizza') && p.priceLevel === 1, p.name);
  for (const p of top('date night West Village')) assert.equal(p.neighborhood, 'West Village');
  assert.ok(top('cheap late-night ramen')[0].cuisine.includes('ramen'));
  assert.ok(search('cheap late-night ramen').matches.length >= 3);
});
test('names win, even when they contain facet words', () => {
  for (const n of ["Joe's Pizza", 'Thai Diner', 'Spicy Village', 'katz', 'Golden Diner', 'lindustrie']) assert.match(top(n)[0].name.toLowerCase().replace(/[^a-z ]/g, ''), new RegExp(n.toLowerCase().replace(/[^a-z ]/g, '')));
});
test('typos still match', () => assert.ok(top('pastramy').some((p) => p.name.startsWith('Katz'))));
test('relaxes and says so', () => {
  const r = search('ramen in harlem');
  assert.ok(r.matches.length >= 3); assert.match(r.note, /outside Harlem/);
});
test('the French button holds every French restaurant and nothing else', () => {
  for (const p of places) {
    if (p.group === 'french') assert.ok(p.cuisine.includes('french'), p.name);
    else if (p.cuisine[0] === 'french') assert.equal(p.group, 'cafe-dessert', p.name); // a French bakery is under Sweets
  }
});
test('nonsense gives an empty result', () => assert.equal(search('zzqxv').matches.length, 0));
test('removing a facet edits the query', () => {
  const p = parse('cheap ramen in harlem');
  assert.equal(without('cheap ramen in harlem', p.facets.find((f) => f.kind === 'hood')), 'cheap ramen');
});
test('opening hours', () => {
  assert.equal(openStatus('Mo-Su 11:00-02:00', { day: 2, minute: 60 }).text, 'Open until 2 am');
  assert.equal(openStatus('Mo-Th 11:00-22:00; Fr,Sa 11:00-24:00', { day: 5, minute: 1380 }).text, 'Open until midnight');
  assert.equal(openStatus('Mo-Fr 09:00-17:00; Su off', { day: 0, minute: 600 }).open, false);
  assert.equal(openStatus('sunrise', { day: 0, minute: 600 }), null);
});
test('open places follow the chosen hour', () => {
  const at = (day, minute) => search('open now', null, { day, minute }).matches.map((p) => p.name);
  assert.ok(at(6, 120).includes('Attaboy') && !at(6, 120).includes('Levain Bakery'));
  assert.ok(at(1, 540).includes('Levain Bakery') && !at(1, 540).includes('Attaboy'));
});
test('hours on a card always parse', () => { for (const p of places) if (p.openingHours) assert.ok(openStatus(p.openingHours, { day: 1, minute: 720 }), p.name); });
test('sunrise and sunset match New York almanac times', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) <= 6, `${a} vs ${b}`);
  const winter = sunTimes(new Date('2026-12-21T17:00Z')); near(winter.rise, 7 * 60 + 16); near(winter.set, 16 * 60 + 32);
  const summer = sunTimes(new Date('2026-06-21T17:00Z')); near(summer.rise, 5 * 60 + 25); near(summer.set, 20 * 60 + 31);
});
test('the sky has a color for every minute, in any season', () => {
  for (const d of ['2026-12-21T17:00Z', '2026-06-21T17:00Z']) { const sun = sunTimes(new Date(d)); for (let m = 0; m < 1440; m++) assert.match(skyAt(m, sun).land, /^#[0-9a-f]{6}$/); }
});

const { crowdAt } = await import('../src/lib/crowd.ts');
const { places: everyPlace } = JSON.parse((await import('node:fs')).readFileSync('data/curated.json'));
test('crowd level is null whenever it isn\'t known to be open, and always within 0 to 1', async () => {
  const { openStatus } = await import('../src/lib/hours.ts');
  for (const p of everyPlace) for (let day = 0; day < 7; day++) for (let minute = 0; minute < 1440; minute += 60) {
    const c = crowdAt(p, { day, minute });
    assert.equal(c === null, openStatus(p.openingHours, { day, minute })?.open !== true, p.name);
    if (c) assert.ok(c.level >= 0 && c.level <= 1);
  }
});

const { idFromPath, pathFor } = await import('../src/lib/links.ts');
test('every place has a link that leads back to it', () => {
  assert.equal(new Set(places.map((p) => pathFor(p.id))).size, places.length);
  for (const p of places) { assert.equal(idFromPath(pathFor(p.id)), p.id); assert.equal(idFromPath(`${pathFor(p.id)}/`), p.id); }
  assert.equal(idFromPath('/'), null); assert.equal(idFromPath('/r/'), null);
});

const { nearby, walkMinutes } = await import('../src/lib/near.ts');
test('near me: open, not packed, nearest first', () => {
  const union = { lat: 40.7359, lng: -73.9906 };
  for (const minute of [600, 780, 1170, 1290]) {
    const { matches } = nearby(places, union, { day: 5, minute });
    assert.ok(matches.length >= 3);
    for (const p of matches) { const c = crowdAt(p, { day: 5, minute }); assert.ok(c && c.name !== 'packed', p.name); }
    for (let i = 1; i < matches.length; i++) assert.ok(walkMinutes(matches[i - 1], union) <= walkMinutes(matches[i], union));
  }
});
test('near me: says so when everything is far or shut', () => {
  assert.match(nearby(places, { lat: 40.65, lng: -73.95 }, { day: 5, minute: 1170 }).note, /nearest/);
  const katz = places.filter((p) => p.id.startsWith('katzs'));
  assert.match(nearby(katz, katz[0], { day: 1, minute: 300 }).note, /packed or closed/);
  assert.deepEqual(nearby([], katz[0], { day: 1, minute: 300 }).matches, []);
});

const { freshen } = await import('../src/lib/fresh.ts');
test('newer data replaces older, pins stay put, junk is ignored', () => {
  const was = { updatedAt: '2026-01-01T00:00:00Z', places: places.slice(0, 2) };
  const is = { updatedAt: '2026-01-02T00:00:00Z', places: [{ ...places[0], verdict: 'new', lat: 0 }] };
  const out = freshen(was, is);
  assert.equal(out.places[0].verdict, 'new'); assert.equal(out.places[0].lat, places[0].lat); assert.equal(out.places[1], places[1]);
  assert.equal(freshen(is, was), is); assert.equal(freshen(was, {}), was);
});

const { packedSpell, spellText, crowdDay } = await import('../src/lib/crowd.ts');
test('packed spell: starts packed, ends calm, and is only "now" when the card says packed', () => {
  for (const p of places) for (let day = 0; day < 7; day++) for (const minute of [30, 400, 720, 1106, 1290]) {
    const slots = crowdDay(p, { day, minute }); const spell = packedSpell(slots); const is = crowdAt(p, { day, minute })?.name;
    assert.equal(slots.find((s) => s.now)?.crowd?.name, is);
    assert.equal(Boolean(spell?.now), is === 'packed', `${p.name} ${day} ${minute}`);
    if (!spell) { assert.ok(!slots.some((s) => !s.past && s.crowd?.name === 'packed')); continue; }
    assert.equal(slots.find((s) => s.minute === spell.from).crowd.name, 'packed');
    if (spell.to !== null) assert.notEqual(slots.find((s) => s.minute === spell.to).crowd.name, 'packed');
  }
  assert.equal(spellText({ from: 1170, to: 1290 }), '7:30 to 9:30 pm');
  assert.equal(spellText({ from: 690, to: 840 }), '11:30 am to 2 pm');
  assert.equal(spellText({ from: 1260, to: null }), 'from 9 pm');
});

const { backup, hardToWalkInto } = await import('../src/lib/near.ts');
test('near me leaves out places you cannot just turn up at', () => {
  const { matches } = nearby(places, { lat: 40.7359, lng: -73.9906 }, { day: 0, minute: 1230 }, true);
  assert.ok(matches.length >= 8);
  for (const n of ['4 Charles Prime Rib', 'Cote', 'Torrisi', 'Carbone', "Rao's", 'Atomix']) assert.ok(!matches.some((p) => p.name === n), n);
});
test('backup: open, has room, close by, and the same kind of place', () => {
  let packed = 0; let found = 0;
  for (const p of places) for (const day of [1, 5, 6]) for (const minute of [780, 1170, 1290]) {
    if (crowdAt(p, { day, minute })?.name !== 'packed') continue;
    packed++; const b = backup(p, places, { day, minute }); if (!b) continue;
    found++; assert.notEqual(b.id, p.id);
    const c = crowdAt(b, { day, minute }); assert.ok(c && c.name !== 'packed'); assert.ok(walkMinutes(p, b) <= 20);
    assert.ok(!hardToWalkInto(b), b.name);
    assert.equal(b.group === 'bar-drinks', p.group === 'bar-drinks');
  }
  assert.ok(packed > 50 && found / packed > 0.6, `${found} of ${packed}`);
});

const { occasionAt, picksFor, trayFor } = await import('../src/lib/picks.ts');
test('picks: there is always a real choice you can walk into, all week', () => {
  for (let day = 0; day < 7; day++) for (let minute = 480; minute < 1440; minute += 30) for (const turn of [0, 1, 5]) {
    const now = { day, minute }; const picks = picksFor(places, now, turn); const where = `day ${day}, minute ${minute}, turn ${turn}`;
    assert.ok(picks.length >= 2, `only ${picks.length} picks, ${where}`);
    assert.equal(new Set(picks.map((x) => x.place.id)).size, picks.length);
    for (const { place } of picks) { const c = crowdAt(place, now); assert.ok(c && c.name !== 'packed', place.name); assert.ok(!hardToWalkInto(place), place.name); }
  }
});
test('picks: asking for others changes them, and the meal follows the clock', () => {
  const ids = (turn) => picksFor(places, { day: 3, minute: 1110 }, turn).map((x) => x.place.id).join();
  assert.equal(ids(0), ids(0)); assert.notEqual(ids(0), ids(1));
  assert.deepEqual([540, 750, 900, 1140, 1380, 60].map((minute) => occasionAt({ day: 3, minute }).name), ['breakfast', 'lunch', 'an afternoon stop', 'dinner', 'a late night', 'a late night']);
  assert.equal(occasionAt({ day: 6, minute: 720 }).name, 'brunch');
});

test('tray and shortcuts: enough to look through, five that fit the hour, each finding somewhere open', () => {
  for (let day = 0; day < 7; day++) for (const minute of [510, 600, 720, 900, 1140, 1320]) {
    const now = { day, minute }; const tray = trayFor(places, now); const where = `day ${day}, minute ${minute}`;
    assert.ok(tray.length >= 5, `only ${tray.length} in the tray, ${where}`);
    assert.equal(new Set(tray.map((x) => x.place.id)).size, tray.length);
    const { options } = occasionAt(now); assert.equal(options.length, 5);
    for (const o of options) {
      const found = search(o.words, null, now); assert.equal(found.parsed.facets.length, 1, o.words); assert.equal(found.parsed.facets[0].text, o.words);
      assert.ok(found.matches.some((p) => crowdAt(p, now)), `${o.label} finds nothing open, ${where}`);
    }
  }
  assert.ok(!occasionAt({ day: 2, minute: 540 }).options.some((o) => o.label === 'Late night'));
});

const { tally, asReports, fresh, load, save } = await import('../src/lib/reports.ts');
test('answers: nothing shows until enough people agree, and crowd news expires', () => {
  const now = 1e12; const min = 60_000;
  const votes = (yes, no) => [...Array(yes).fill(true), ...Array(no).fill(false)].map((again) => ({ at: now - 9 * 864e5, again }));
  assert.equal(tally(votes(3, 1), now).again, null);
  assert.deepEqual(tally(votes(4, 1), now).again, { yes: 4, total: 5 });
  const busy = (level, ago) => ({ at: now - ago * min, busy: level });
  assert.equal(tally([busy('packed', 5)], now).live, null);
  assert.deepEqual(tally([busy('packed', 20), busy('quiet', 3), busy('packed', 8)], now).live, { level: 'packed', people: 2, minutes: 8 });
  assert.equal(tally([busy('packed', 70), busy('packed', 61)], now).live, null);
  assert.equal(fresh({ busy: { level: 'quiet', at: now - 61 * min } }, now), undefined);
  assert.equal(asReports({ busy: { level: 'quiet', at: now }, again: { yes: true, at: now } }).length, 2);
});
test('answers: kept per place, undone cleanly, and broken storage is survived', () => {
  const box = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) } });
  assert.ok(save('a', { again: { yes: true, at: 1 } })); assert.equal(load('a').again.yes, true); assert.deepEqual(load('b'), {});
  save('a', {}); assert.deepEqual(load('a'), {});
  for (const k of box.keys()) box.set(k, '{nope'); assert.deepEqual(load('a'), {});
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  assert.deepEqual(load('a'), {}); assert.equal(save('a', { again: { yes: true, at: 1 } }), false);
});

test('the data stamp is real, so open pages can tell when it changed', () => {
  const seed = fs.readFileSync('scripts/build-seed.mjs', 'utf8');
  assert.ok(!/updatedAt: '/.test(seed));
});
test('a thousand places, each with its own door on the map', () => {
  assert.equal(everyPlace.length, 1000); assert.equal(new Set(everyPlace.map((p) => p.name)).size, 1000);
  assert.equal(new Set(everyPlace.map((p) => `${p.lat},${p.lng}`)).size, 1000);
});
test('every card shows where its facts came from, and none of it is a review site', () => {
  for (const p of everyPlace) {
    assert.ok(p.sources.length, p.name); assert.ok(!p.ratings && !p.love && !p.but, p.name);
    for (const s of p.sources) assert.ok(['Its own site', 'NYC Open Data', 'OpenStreetMap'].includes(s.publisher), `${p.name}: ${s.publisher}`);
    if (p.openingHours) assert.match(p.hoursSource, /^https?:/, p.name);
  }
});
test('common words find the new kinds of places', () => {
  for (const q of ['coffee', 'ice cream', 'vietnamese', 'spanish', 'wine bar', 'barbecue', 'doughnuts', 'turkish', 'gramercy', 'bubble tea']) assert.ok(search(q).matches.length >= 2, `${q}: ${search(q).matches.length}`);
});
test('search stays quick with every place', () => { const t = performance.now(); for (let i = 0; i < 20; i++) search('cheap noodles in chinatown open now'); assert.ok((performance.now() - t) / 20 < 60); });

const crowds = await import('../src/lib/crowd.ts');
const { learn } = await import('../src/lib/learn.ts');
const { quality, hearAgain, rank } = await import('../src/lib/ranking.ts');
const { read, toldOf } = await import('../src/lib/shared.ts');
const { question } = await import('../src/lib/reports.ts');
test('two people there beat the guess, for an hour and for that place only', () => {
  const now = { day: 5, minute: 1170 }; const p = places.find((x) => crowdAt(x, now)?.name === 'packed'); const other = places.find((x) => x !== p && crowdAt(x, now)?.name === 'packed');
  const usual = [{ day: 5, minute: 1159 }, { day: 4, minute: 1170 }, { day: 5, minute: 1220 }]; const was = usual.map((m) => crowdAt(p, m)?.level);
  crowds.hearBusy(new Map([[p.id, { level: 'quiet', from: { day: 5, minute: 1160 } }]]));
  assert.equal(crowdAt(p, now).name, 'quiet'); assert.equal(crowdAt(other, now).name, 'packed');
  assert.equal(crowdAt(p, { day: 5, minute: 1219 })?.name, 'quiet'); assert.deepEqual(usual.map((m) => crowdAt(p, m)?.level), was);
  crowds.hearBusy(new Map([[p.id, { level: 'steady', from: { day: 5, minute: 1430 } }]])); const past = crowdAt(p, { day: 6, minute: 20 }); if (past) assert.equal(past.name, 'steady');
  crowds.hearBusy(new Map()); assert.equal(crowdAt(p, now).name, 'packed');
});
test('nobody can open a closed place by tapping', () => {
  const now = { day: 2, minute: 400 }; const p = places.find((x) => x.openingHours && !crowdAt(x, now));
  crowds.hearBusy(new Map([[p.id, { level: 'packed', from: now }]])); assert.equal(crowdAt(p, now), null); crowds.hearBusy(new Map());
});
test('learning: kinds learn together, a few answers barely move things, and nothing runs away', () => {
  const asian = places.filter((p) => p.group === 'asian'); const at = { day: 2, minute: 19 * 60 + 30 };
  const few = learn([[asian[0].id, 2, 19, 0, 1]], places); assert.ok(Math.abs(few.kinds['asian week'][19]) < 0.1);
  const many = learn(asian.slice(0, 40).map((p) => [p.id, 2, 19, 0, 2]), places);
  assert.ok(many.kinds['asian week'][19] < -0.2); assert.ok(Object.values(many.kinds).flat().every((x) => Math.abs(x) <= 0.35)); assert.equal(many.kinds['french week'], undefined);
  const never = asian[50]; const was = crowds.crowdAt(never, at)?.level; crowds.teach(many); const is = crowds.crowdAt(never, at)?.level;
  if (was) assert.ok(is < was, 'a place nobody answered for learns from its kind'); crowds.teach({ kinds: {}, places: {} });
  assert.deepEqual(learn([['no-such-place', 2, 19, 0, 5], [asian[0].id, 2, 19, 7, 5]], places), { kinds: {}, places: {} });
});
test('would go again nudges the order without taking it over', () => {
  const [p] = places; const base = quality(p);
  hearAgain(new Map([[p.id, [5, 5]]])); const five = quality(p) - base; hearAgain(new Map([[p.id, [95, 100]]])); const hundred = quality(p) - base; hearAgain(new Map([[p.id, [0, 50]]])); const none = quality(p) - base;
  hearAgain(new Map()); assert.ok(five > 0 && five < hundred && hundred < 0.1 && none < -0.2 && none > -0.45); assert.ok(rank(p, 1) > 0);
});
test('shared answers: totals are read safely and crowd news fades', () => {
  const h = read({ again: { a: [4, 5], bad: [9, 5] }, busy: [['a', 2, 3, 10], ['b', 7, 2, 1]] }, 1e12);
  assert.deepEqual(toldOf(h, 'a', 1e12), { again: { yes: 4, total: 5 }, live: { level: 'packed', people: 3, minutes: 10 } });
  assert.equal(toldOf(h, 'a', 1e12 + 51 * 60_000).live, null); assert.deepEqual(toldOf(h, 'b', 1e12), { again: null, live: null }); assert.equal(toldOf(h, 'bad', 1e12).again, null); assert.equal(read(null, 0).votes.size, 0);
});
test('after Directions: busy while there, go again later, each only once', () => {
  const min = (m) => m * 60_000; const t = { id: 'a', at: 0 };
  assert.deepEqual([5, 20, 74, 90, 4000, 4400].map((m) => question(t, min(m))), [null, 'busy', 'busy', 'again', 'again', null]);
  assert.equal(question({ ...t, asked: ['busy'] }, min(20)), null); assert.equal(question({ ...t, asked: ['busy'] }, min(90)), 'again'); assert.equal(question(null, 0), null);
});
const { applyHours, believable } = await import('./osm-hours.mjs');
test('hours from the open map: only sensible ones, and never over a restaurant\'s own site', () => {
  for (const s of ['Mo-Su 11:00-22:00', 'Tu-Su 17:00-02:00', '24/7', 'Mo-Fr 08:00-16:00; Sa,Su 09:00-17:00']) assert.ok(believable(s), s);
  for (const s of ['', 'sunrise-sunset', 'Mo-Su 11:00-11:10', 'Mo 10:00-12:00', 'call us', 'Jan-Mar Mo-Su 10:00-20:00', 'Mo-Su 03:00-11:00']) assert.ok(!believable(s), s);
  const p = [{ id: 'a', osmId: 'node/1', openingHours: 'x', hoursSource: 'https://own.com' }, { id: 'b', osmId: 'node/2' }, { id: 'c', openingHours: 'x', osmId: 'node/3', hoursSource: 'https://www.openstreetmap.org/node/3' }];
  applyHours(p, { a: 'new', b: 'new', c: 'new' }); assert.deepEqual(p.map((x) => x.openingHours), ['x', 'new', 'new']); assert.equal(p[1].hoursSource, 'https://www.openstreetmap.org/node/2');
});
