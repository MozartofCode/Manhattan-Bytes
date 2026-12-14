import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowed, parse } from './robots.mjs';
import { problems } from './prove.mjs';

const card = { openingHours: 'Mo-Su 10:00-22:00', goodToKnow: ['Cash only'] };
const pages = [
  { url: 'https://diner.example/visit', kind: 'own site', text: 'Open  daily 9am to 10pm' },
  { url: 'https://list.example/diner', kind: 'review', text: 'Daily 9am to 10pm' },
  { url: 'https://closed.example/diner', kind: 'review', skipped: 'the site asks automated readers to stay out' },
];
const good = { field: 'openingHours', kind: 'fix', before: 'Mo-Su 10:00-22:00', after: 'Mo-Su 09:00-22:00', proof: [{ url: pages[0].url, seen: 'open daily 9am' }] };
const says = (change, re) => assert.match(problems({ ...good, ...change }, card, pages).join('; '), re);

test('a proven change passes', () => assert.deepEqual(problems(good, card, pages), []));
test('made-up words are caught', () => says({ proof: [{ url: pages[0].url, seen: 'open all night' }] }, /is not on/));
test('a page we never opened is no proof', () => says({ proof: [{ url: pages[2].url, seen: 'open daily' }] }, /never opened/));
test('no proof, no change', () => says({ proof: [] }, /no proof/));
test('the card must really say what we claim it says', () => says({ before: 'Mo-Su 11:00-22:00' }, /the card says/));
test('one listing alone can only raise a question', () => {
  const proof = [{ url: pages[1].url, seen: 'daily 9am' }];
  says({ proof }, /must be a question/);
  assert.deepEqual(problems({ ...good, kind: 'ask', proof }, card, pages), []);
});
test('unreadable hours and tips we already have are caught', () => { says({ after: 'late' }, /can't read/); says({ field: 'goodToKnow', after: 'Cash only' }, /already says/); });

test('robots: the strictest rule for everyone or for Claude wins', () => {
  const may = (txt, path = '/r/katz') => allowed(parse(txt), `https://x.example${path}`);
  assert.equal(may(''), true);
  assert.equal(may('User-agent: *\nDisallow:'), true);
  assert.equal(may('User-agent: *\nDisallow: /'), false);
  assert.equal(may('User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /'), false);
  assert.equal(may('User-agent: *\nDisallow: /r/\nAllow: /r/katz'), true);
  assert.equal(may('User-agent: *\nDisallow: /*?q=', '/r?q=1'), false);
});
