import Fuse from 'fuse.js';
import type { CuisineGroup, Place } from './types.ts';
import { HOOD_ALIASES, HOOD_LABELS } from './neighborhoods.ts';
import { CHEAP, CUISINES, MOODS, OPEN_NOW, PRICEY, STOPWORDS, type Term } from './synonyms.ts';
import { nycNow, openStatus, type Moment } from './hours.ts';
import { occasion, rank } from './ranking.ts';

export type FacetKind = 'cuisine' | 'mood' | 'hood' | 'price' | 'open';
export interface Facet { kind: FacetKind; label: string; text: string; any?: string[]; hoods?: string[]; min?: number; max?: number }
export interface Parsed { facets: Facet[]; rest: string[]; text: string }
export interface SearchResult { active: boolean; matches: Place[]; parsed: Parsed; note?: string }

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").toLowerCase().replace(/[^a-z0-9$'\- ]/g, ' ').replace(/\s+/g, ' ').trim();
const plain = (s: string) => normalize(s).replace(/['-]/g, '');

type Rule = { phrase: string; make: (text: string) => Facet };
const termRules = (kind: FacetKind, terms: Term[]): Rule[] =>
  terms.flatMap((t) => t.phrases.map((phrase) => ({ phrase, make: (text: string): Facet => ({ kind, label: t.label, any: t.any, text }) })));
const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Longest phrase first, so "east harlem" wins over "harlem" and "korean bbq" over "korean".
const RULES: Rule[] = [
  ...termRules('cuisine', CUISINES),
  ...termRules('mood', MOODS),
  ...CHEAP.map((phrase) => ({ phrase, make: (text: string): Facet => ({ kind: 'price', label: 'Cheap', max: 2, text }) })),
  ...PRICEY.map((phrase) => ({ phrase, make: (text: string): Facet => ({ kind: 'price', label: 'High end', min: 3, text }) })),
  ...OPEN_NOW.map((phrase) => ({ phrase, make: (text: string): Facet => ({ kind: 'open', label: 'Open now', text }) })),
  ...Object.entries(HOOD_ALIASES).map(([phrase, hoods]) => ({ phrase, make: (text: string): Facet => ({ kind: 'hood', label: HOOD_LABELS[phrase] ?? title(phrase), hoods, text }) })),
].sort((a, b) => b.phrase.length - a.phrase.length);

export function parse(query: string): Parsed {
  let text = ` ${normalize(query)} `;
  const full = text.trim();
  const facets: Facet[] = [];
  const add = (f: Facet) => { if (!facets.some((x) => x.kind === f.kind && x.label === f.label)) facets.push(f); };

  text = text.replace(/ (?:under|below|less than|max) \$?(\d+)(?: dollars| bucks)? | \$(\d+) /g, (m, a, b) => {
    const n = +(a ?? b);
    add({ kind: 'price', label: `Under $${n}`, max: n <= 18 ? 1 : n <= 40 ? 2 : n <= 80 ? 3 : 4, text: m.trim() });
    return ' ';
  });
  for (const r of RULES) {
    const needle = ` ${r.phrase} `;
    if (text.includes(needle)) { add(r.make(r.phrase)); text = text.replace(needle, ' | '); }
  }
  const rest = text.split(/[\s|]+/).filter((w) => w.length > 1 && !STOPWORDS.has(w));
  facets.sort((a, b) => full.indexOf(a.text) - full.indexOf(b.text)); // show them in the order typed
  return { facets, rest, text: full };
}

/** Removes one understood phrase from the raw query, e.g. when its token is dismissed. */
export function without(query: string, facet: Facet): string {
  return ` ${normalize(query)} `.replace(` ${facet.text} `, ' ').replace(/ (in|for|with|on|at|near|the|under) $/, ' ').replace(/\s+/g, ' ').trim();
}

const words = (p: Place) => new Set([...p.cuisine, ...p.tags, ...p.vibe, ...p.bestFor]);
const metres = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.hypot((a.lng - b.lng) * 84300, (a.lat - b.lat) * 111000);

export function createSearch(all: Place[]) {
  const places = all.filter((p) => p.status !== 'closed');
  const vocab = new Map(places.map((p) => [p.id, words(p)]));
  const fuse = new Fuse(places, {
    includeScore: true, ignoreLocation: true, threshold: 0.28, minMatchCharLength: 3, ignoreDiacritics: true,
    keys: [{ name: 'name', weight: 4 }, { name: 'cuisine', weight: 2.5 }, { name: 'orderThis', weight: 2 }, { name: 'tags', weight: 1.5 }, { name: 'bestFor', weight: 1 }, { name: 'neighborhood', weight: 1 }, { name: 'verdict', weight: 0.7 }],
  });

  let at: Moment = nycNow(); // the moment "open" refers to, set by each search
  const passes = (p: Place, f: Facet) => {
    switch (f.kind) {
      case 'price': return p.priceLevel <= (f.max ?? 4) && p.priceLevel >= (f.min ?? 1);
      case 'hood': return f.hoods!.includes(p.neighborhood);
      case 'open': return openStatus(p.openingHours, at)?.open === true;
      default: return f.any!.some((w) => vocab.get(p.id)!.has(w));
    }
  };
  /** Same-kind cuisines and neighborhoods are alternatives; everything else must all hold. */
  const keep = (list: Place[], facets: Facet[]) => list.filter((p) => {
    for (const kind of ['cuisine', 'hood'] as const) {
      const group = facets.filter((f) => f.kind === kind);
      if (group.length && !group.some((f) => passes(p, f))) return false;
    }
    return facets.every((f) => f.kind === 'cuisine' || f.kind === 'hood' || passes(p, f));
  });

  return function search(query: string, vibe = 0, group: CuisineGroup | null = null, now: Moment = nycNow()): SearchResult {
    at = now;
    const parsed = parse(query);
    const active = Boolean(query.trim()) || vibe !== 0 || group !== null;
    if (!active) return { active, matches: [], parsed };
    let pool = group ? places.filter((p) => p.group === group) : places;
    // With only the slider moved, show that half of the city rather than everything reordered.
    if (vibe && !query.trim()) pool = pool.filter((p) => (vibe > 0 ? occasion(p) >= 0.6 : occasion(p) <= 0.4));

    // Free words: every place gets the mean of its best fuzzy hit per word.
    const fuzzy = new Map<string, number>();
    for (const w of parsed.rest) for (const hit of fuse.search(w)) fuzzy.set(hit.item.id, (fuzzy.get(hit.item.id) ?? 0) + (1 - (hit.score ?? 1)) / parsed.rest.length);
    const q = plain(query);
    const named = q.length >= 3 ? pool.filter((p) => ` ${plain(p.name)}`.includes(` ${q}`)) : [];
    const textHits = parsed.rest.length ? pool.filter((p) => (fuzzy.get(p.id) ?? 0) > 0.25) : pool;

    const relevance = (p: Place) => {
      if (named.includes(p)) return 3;
      let r = 1;
      if (parsed.rest.length) r *= 0.4 + (fuzzy.get(p.id) ?? 0);
      for (const f of parsed.facets) {
        if (f.kind === 'cuisine') r *= f.any!.includes(p.cuisine[0]) ? 1.15 : passes(p, f) ? 1 : 0.8;
        if (f.kind === 'mood') r *= f.any!.some((w) => p.bestFor[0] === w) ? 1.12 : 1;
        if (f.kind === 'price' && f.label === 'Cheap') r *= p.priceLevel === 1 ? 1.2 : 0.9;
      }
      return r;
    };
    const order = (list: Place[]) => [...list].sort((a, b) => rank(b, relevance(b), vibe) - rank(a, relevance(a), vibe));
    const merge = (a: Place[], b: Place[]) => [...a, ...b.filter((p) => !a.includes(p))];

    let note: string | undefined;
    let base = textHits;
    if (parsed.rest.length && parsed.facets.length && !keep(textHits, parsed.facets).length && !named.length) {
      base = pool;
      note = `Nothing matched “${parsed.rest.join(' ')}”, so that part is ignored.`;
    }
    if (!parsed.facets.length) return { active, matches: order(merge(named, base)), parsed };

    let matches = merge(named, order(keep(base, parsed.facets)));
    if (matches.length < 3 && !named.length) {
      const strict = matches;
      const hoods = parsed.facets.filter((f) => f.kind === 'hood').flatMap((f) => f.hoods!);
      const steps: FacetKind[] = ['hood', 'price', 'open', 'mood', 'price']; // price twice: it may only help once mood is gone
      let facets = parsed.facets; const loosened: string[] = [];
      for (const kind of steps) {
        const dropped = facets.filter((f) => f.kind === kind);
        if (!dropped.length) continue;
        const trial = facets.filter((f) => f.kind !== kind);
        let wider = order(keep(base, trial));
        // Two moods or only a mood: accept places that fit at least one of them.
        if (kind === 'mood' && (dropped.length > 1 || !trial.length)) wider = wider.filter((p) => dropped.some((f) => passes(p, f)));
        if (merge(strict, wider).length <= matches.length) continue; // loosening this doesn't help, keep it
        facets = trial;
        const name = dropped.map((f) => f.label).join(' or ');
        loosened.push(kind === 'hood' ? `the closest outside ${name}` : kind === 'price' ? 'pricier places' : kind === 'open' ? 'places that may be closed now' : dropped.length > 1 ? 'places that fit part of this' : `places not known for ${name.toLowerCase()}`);
        if (hoods.length) {
          const home = places.filter((p) => hoods.includes(p.neighborhood));
          const c = { lat: home.reduce((s, p) => s + p.lat, 0) / home.length, lng: home.reduce((s, p) => s + p.lng, 0) / home.length };
          wider = wider.sort((a, b) => metres(a, c) - metres(b, c)).slice(0, 6);
        }
        matches = merge(strict, wider);
        if (matches.length >= 3) break;
      }
      if (loosened.length && matches.length > strict.length) {
        const found = strict.length === 0 ? 'No exact match' : `Only ${strict.length} exact match${strict.length > 1 ? 'es' : ''}`;
        note = `${found}. Also showing ${loosened.join(' and ')}.`.replace(/^No exact match\. Also showing/, 'No exact match. Showing');
      }
    }
    return { active, matches, parsed, note };
  };
}
