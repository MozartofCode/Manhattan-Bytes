// Step 5 of the agent: put proven findings on the cards.
//   node scripts/agent/apply.mjs 2026-12-13
// Fixes and additions go in as they are. A question goes in only once a person has said yes to it
// ("ok": true in the findings). Everything is kept in data/agent/checked.json, which the card
// builder reads last, so rebuilding never brings old facts back.
import fs from 'node:fs';
import { FACTS, problems } from './prove.mjs';

const name = process.argv[2]; const day = name.slice(0, 10); const FILE = 'data/agent/checked.json';
const { findings } = JSON.parse(fs.readFileSync(`data/agent/${name}.json`, 'utf8'));
const cards = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places;
const checked = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
let put = 0; let wrong = 0;
for (const f of findings) {
  if (!FACTS.includes(f.field) || !(['fix', 'add'].includes(f.kind) || (f.kind === 'ask' && f.ok))) continue;
  const card = cards.find((p) => p.id === f.place); const tip = f.field === 'goodToKnow';
  if (tip ? card?.goodToKnow?.includes(f.after) : card?.[f.field] === f.after) continue; // already there
  const pages = JSON.parse(fs.readFileSync(`.cache/agent/${f.place}/${day}.json`, 'utf8')).pages; const bad = problems(f, card, pages);
  if (bad.length) { wrong++; console.error(`✗ ${f.place}, ${f.field}: ${bad.join('; ')}`); continue; }
  const c = (checked[f.place] ??= {}); put++;
  if (tip) c.tips = [...new Set([...(c.tips ?? []), f.after])];
  else c[f.field] = { value: f.after ?? null, from: f.proof[0].url, day };
}
if (wrong) { console.error('Nothing changed.'); process.exit(1); }
fs.writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(checked).sort()), null, 1)}\n`);
console.log(`${put} put on the cards. Now run: npm run data:seed && npm run data:validate`);
