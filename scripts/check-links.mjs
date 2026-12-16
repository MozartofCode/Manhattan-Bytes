// Opens every restaurant's own site and reports links that are dead, for sale, or taken over.
// Small restaurants let their web addresses lapse, and gambling sites buy them. Run before each release:
//   npm run data:links
// Fix what it finds in scripts/links.json: a new address, or null to drop the link.
import fs from 'node:fs';
import { execFile } from 'node:child_process';

const TAKEN = /slot ?(gacor|online)|gacor|togel|\bjudi\b|sbobet|สล็อต|casino (bonus|online)|online (casino|slots)|sports betting|hugedomains|sedoparking|parkingcrew|domain (is|may be) for sale|buy this domain|domain registration has expired|this domain is managed at|account has been suspended|site was blocked/i;
const open = (url) => new Promise((ok) => execFile('curl', ['-sL', '--compressed', '-m', '20', '-A', 'Mozilla/5.0 (compatible; link-check)', '-w', '\n@@%{http_code}', url], { maxBuffer: 2e7 }, (e, out = '') => ok({ error: e?.code, code: +(out.match(/@@(\d+)$/)?.[1] ?? 0), body: out })));
const places = JSON.parse(fs.readFileSync('data/curated.json', 'utf8')).places.filter((p) => p.website);
const bad = []; let next = 0;
await Promise.all(Array.from({ length: 16 }, async () => {
  while (next < places.length) {
    const p = places[next++]; let r = await open(p.website);
    if (r.error || r.code >= 500) { await new Promise((ok) => setTimeout(ok, 4000)); r = await open(p.website); } // one bad moment isn't a dead site
    const words = r.body.replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, ' ').match(TAKEN)?.[0];
    // 92 only means the site turns automated readers away; people can still open it.
    if (words) bad.push(`TAKEN?  ${p.name}: ${p.website} says "${words}"`);
    else if ((r.error && r.error !== 92) || [404, 410].includes(r.code) || r.code >= 500) bad.push(`DEAD?   ${p.name}: ${p.website} (${r.code || `error ${r.error}`})`);
  }
}));
console.log(bad.sort().join('\n') || 'Every link opens and looks right.');
console.log(`\n${places.length} links, ${bad.length} to look at by eye.`);
