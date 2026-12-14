// Step 4 of the agent: nothing counts until it is proven. Every finding must point to words that
// are really on a page we saved that day, match what the card says now, and come from a good enough
// source. Then it writes the before and after for a person to read. It never edits a card.
//   node scripts/agent/prove.mjs 2026-12-13
import fs from 'node:fs';
import { parseHours } from '../../src/lib/hours.ts';

export const FACTS = ['openingHours', 'phone', 'website', 'goodToKnow'];
const flat = (s) => s.replace(/\s+/g, ' ').toLowerCase();

/** What is wrong with a finding, if anything. `pages` are the copies saved that day. */
export function problems(f, card, pages) {
  const bad = []; const used = [];
  if (!card) return ['no such place'];
  if (!f.proof?.length) bad.push('no proof');
  for (const { url, seen } of f.proof ?? []) {
    const page = pages.find((p) => p.url === url && p.text);
    if (!page) bad.push(`we never opened ${url}`);
    else if (!flat(page.text).includes(flat(seen))) bad.push(`"${seen}" is not on ${url}`);
    else used.push(page);
  }
  if (FACTS.slice(0, 3).includes(f.field) && (card[f.field] ?? undefined) !== f.before) bad.push(`the card says ${card[f.field]}, not ${f.before}`);
  if (f.field === 'goodToKnow' && card.goodToKnow?.includes(f.after)) bad.push('the card already says this');
  if (f.field === 'openingHours') for (const h of [f.before, f.after]) if (h && !parseHours(h)) bad.push(`can't read these hours: ${h}`);
  if (f.field === 'phone' && f.after && !/^\+1\d{10}$/.test(f.after)) bad.push('not a phone number');
  // A change of fact needs the restaurant itself, or two separate sites. Anything less is a question.
  const sites = new Set(used.map((p) => new URL(p.url).host));
  if (['fix', 'add'].includes(f.kind) && (!FACTS.includes(f.field) || !(used.some((p) => p.kind === 'own site') || sites.size > 1))) bad.push('not sure enough to change the card, so it must be a question');
  return bad;
}

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const clock = (m) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };
const hours = (spec) => {
  const week = parseHours(spec); const rows = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const t = week[d].map(([a, b]) => (b - a >= 1440 ? 'all day' : `${clock(a)}–${b % 1440 ? clock(b) : 'midnight'}`)).join(' and ') || 'closed';
    if (rows.at(-1)?.t === t) rows.at(-1).to = d; else rows.push({ from: d, to: d, t });
  }
  return rows.map((r) => `${DAY[r.from]}${r.to === r.from ? '' : `–${DAY[r.to]}`} ${r.t}`).join(', ');
};
const NAME = { openingHours: 'Hours', phone: 'Phone', website: 'Website', goodToKnow: 'Tip', review: 'A review', ratings: 'Scores' };
const say = (f, v) => (v === undefined ? 'nothing' : f.field === 'openingHours' ? hours(v) : v);

if (import.meta.main) {
  const name = process.argv[2]; const day = name.slice(0, 10); const run = JSON.parse(fs.readFileSync(`data/agent/${name}.json`, 'utf8'));
  const cards = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places; const saved = {}; let wrong = 0;
  for (const f of run.findings) {
    const file = `.cache/agent/${f.place}/${day}.json`;
    saved[f.place] ??= fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).pages : [];
    for (const b of problems(f, cards.find((p) => p.id === f.place), saved[f.place])) { wrong++; console.error(`✗ ${f.place}, ${f.field}: ${b}`); }
  }
  if (wrong) { console.error(`${wrong} not proven. Nothing written.`); process.exit(1); }
  const n = (k) => run.findings.filter((f) => k.includes(f.kind)).length; const all = Object.values(saved).flat();
  const out = [`# What the agent found, ${day}`, '', `${Object.keys(saved).length} restaurants, ${all.filter((p) => !p.skipped).length} pages read, ${all.filter((p) => p.skipped).length} left alone because the site asks automated readers to stay out or the page didn't open. ${n(['fix', 'add'])} changes ready, ${n(['ask'])} questions, ${n(['same'])} confirmed..`];
  for (const [title, kinds] of [['Ready to change', ['fix', 'add']], ['Your call', ['ask']], ['Checked and right', ['same']]]) {
    out.push('', `## ${title}`);
    for (const id of Object.keys(saved)) {
      const list = run.findings.filter((f) => f.place === id && kinds.includes(f.kind)); if (!list.length) continue;
      out.push('', `### ${cards.find((p) => p.id === id).name}`);
      for (const f of list) {
        out.push('', `**${NAME[f.field]}.** ${f.why}`, '');
        if (f.kind === 'same') out.push(`- Card: ${say(f, f.before)}`); else out.push(`- Now: ${f.field === 'goodToKnow' ? cards.find((p) => p.id === id).goodToKnow.join('; ') || 'nothing' : say(f, f.before)}`, `- ${f.kind === 'ask' ? 'Suggested' : 'New'}: ${f.after === undefined ? 'remove it' : say(f, f.after)}`);
        out.push(`- Proof: ${[...new Set(f.proof.map((p) => p.url))].map((u) => `[${new URL(u).host.replace(/^www\./, '')}](${u})`).join(', ')}`);
      }
    }
  }
  fs.writeFileSync(`data/agent/${name}.md`, `${out.join('\n')}\n`);
  console.log(`All ${run.findings.length} proven: ${n(['fix', 'add'])} ready, ${n(['ask'])} questions, ${n(['same'])} confirmed`);
}
