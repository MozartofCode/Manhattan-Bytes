import test from 'node:test'; import assert from 'node:assert/strict';
import { hoursOf, toSpec, weeksInData, weeksInText } from './hours.mjs';
const read = (t) => weeksInText(t).map((w) => toSpec(w.week));
test('reads ordinary weeks', () => {
  assert.deepEqual(read('Hours Monday – Thursday 11am – 10pm Friday & Saturday 11am – 11pm Sunday 12pm – 9pm'), ['Mo-Th 11:00-22:00; Fr-Sa 11:00-23:00; Su 12:00-21:00']);
  assert.deepEqual(read('Open daily 5-10pm'), ['Mo-Su 17:00-22:00']);
  assert.deepEqual(read('MON closed TUES-SUN 5:30 PM - 1 AM'), ['Mo off; Tu-Su 17:30-01:00']);
  assert.deepEqual(read('Mon-Fri: 12pm-3pm, 5pm-10pm. Sat-Sun: noon to midnight'), ['Mo-Fr 12:00-15:00,17:00-22:00; Sa-Su 12:00-00:00']);
});
test('the words on the page beat old data behind it, and holidays are not days off', () => {
  const page = { url: 'x', ld: ['{"openingHours":"Mo-Su 09:00-17:00"}'], text: 'Mon–Thu 5–10pm Fri–Sun 3–10pm Closed major holidays' };
  assert.equal(hoursOf([page]).spec, 'Mo-Th 17:00-22:00; Fr-Su 15:00-22:00');
});
test('stays silent when the page is not clear', () => {
  assert.deepEqual(read('Mon - Thu 11am - 10pm'), []); // half a week
  assert.deepEqual(read('Happy hour daily 4pm - 7pm'), []);
  assert.deepEqual(read('Open daily 11-10'), []); // no am or pm
  assert.deepEqual(read('Holiday hours: Mon-Sun 9am-5pm'), []);
});
test('uses the address that is ours when a site has several', () => {
  const at = (street, close) => ({ '@type': 'Restaurant', address: { streetAddress: street }, openingHours: [`Mo-Su 11:00-${close}`] });
  const ld = [JSON.stringify([at('1 First Ave', '22:00'), at('9 Ninth Ave', '23:00')])];
  assert.equal(hoursOf([{ url: 'x', ld }], (a) => a.includes('9 Ninth')).spec, 'Mo-Su 11:00-23:00');
  assert.equal(hoursOf([{ url: 'x', ld }]).spec, undefined);
});
test('after-midnight hours join the night before', () => {
  const ld = JSON.stringify({ openingHours: ['Mo-Fr 11:00-00:00', 'Sa 00:00-02:00', 'Sa 11:00-00:00', 'Su 00:00-02:00', 'Su 11:00-23:00'] });
  assert.equal(toSpec(weeksInData([ld])[0].week), 'Mo-Th 11:00-00:00; Fr-Sa 11:00-02:00; Su 11:00-23:00');
});
