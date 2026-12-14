// How the agent opens a page: politely, only where it is allowed, one request per site every 1.5 seconds.
import { allowed, parse } from './robots.mjs';

const UA = 'Mozilla/5.0 (compatible; generic-reader)';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const get = async (url) => {
  try { const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) }); return { status: r.status, url: r.url, body: await r.text() }; }
  catch (e) { return { status: 0, url, body: '', error: e.cause?.code ?? e.name }; }
};
const entity = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', eacute: 'é' };
const decode = (s) => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => entity[n] ?? m);
// What a visitor sees: notes hidden in the code often hold last year's hours, so they go.
const textOf = (html) => decode(html.replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ldOf = (html) => [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());

const NEVER = /(^|\.)(wanderlog|tripexpert|timeout|restaurantji|theinfatuation|yelp|tripadvisor|google|reddit|eater|nymag|grubstreet|cntraveler|opentable|resy|facebook|instagram|mapquest)\.(com|org)$|(^|\.)guide\.michelin\.com$/;
const rules = new Map(); const last = new Map();
async function may(url) {
  const { origin } = new URL(url);
  if (!rules.has(origin)) {
    const r = await get(`${origin}/robots.txt`);
    // No file means no rules. A refusal or a broken site means we stay out.
    rules.set(origin, r.status === 200 ? (/<html/i.test(r.body.slice(0, 300)) ? [] : parse(r.body)) : r.status === 404 || r.status === 410 ? [] : null);
  }
  const g = rules.get(origin); return g !== null && allowed(g, url);
}
export async function open(url, kind) {
  if (NEVER.test(new URL(url).host)) return { url, kind, skipped: 'their terms forbid automated copying' };
  if (!(await may(url))) return { url, kind, skipped: 'the site asks automated readers to stay out' };
  const host = new URL(url).host; const since = Date.now() - (last.get(host) ?? 0);
  if (since < 1500) await wait(1500 - since); last.set(host, Date.now());
  const r = await get(url);
  if (r.status !== 200) return { url, kind, skipped: `didn't open (${r.status || r.error})` };
  return { url, kind, final: r.url, at: new Date().toISOString(), text: textOf(r.body), ld: ldOf(r.body), html: r.body };
}
const USEFUL = /menu|hour|visit|location|contact|reserv|faq|about|info|order/i;
export function inside(page) { // the restaurant's own menu, hours and contact pages
  const home = new URL(page.final); const found = new Map();
  for (const m of page.html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(decode(m[1]), home); } catch { continue; }
    if (u.host.replace(/^www\./, '') !== home.host.replace(/^www\./, '') || /\.(pdf|jpe?g|png|webp)$/i.test(u.pathname) || u.pathname === home.pathname) continue;
    if (USEFUL.test(u.pathname) || USEFUL.test(textOf(m[2]))) found.set(u.origin + u.pathname, 1);
  }
  return [...found.keys()].sort((a, b) => Number(/menu|hour|location|contact/i.test(b)) - Number(/menu|hour|location|contact/i.test(a))).slice(0, 6);
}
