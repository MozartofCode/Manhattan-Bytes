// Reads a week of opening hours from a restaurant's own page. Strict on purpose: it answers only when the page
// gives all seven days and never disagrees with itself. Anything less returns null and the card stays as it was.
const DAY = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];
const NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const D = '(?:mon(?:day)?s?|tue(?:s|sday)?s?|wed(?:nesday)?s?|thu(?:r|rs|rsday)?s?|fri(?:day)?s?|sat(?:urday)?s?|sun(?:day)?s?|m|w|f)\\b\\.?';
const DAYS = `(?:(?:open )?(?:daily|every ?day|7 days(?: a week)?|seven days(?: a week)?|all week)|weekdays|weekends|${D}(?:\\s*(?:-|to|through|thru|until|,|&|and|\\+|\\/|\\s)\\s*(?:and |& )?${D})*)`;
const T = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?|a\\b|p\\b)?';
const OTHER = /happy|kitchen|deliver|take-?out|pick-?up|office|phone|call|parking|holiday|christmas|thanksgiving|eve\b|new year|live|music|jazz|raw bar|last (?:call|seating|order)|special|class|event|tour|retail|market|store|hotel|valet|trivia|karaoke|prix|summer|winter/;

const days = (s) => {
  if (/daily|every|7 days|seven|all week/.test(s)) return DAY.slice();
  if (/weekdays/.test(s)) return DAY.slice(0, 5);
  if (/weekends/.test(s)) return DAY.slice(5);
  const key = (w) => ({ m: 'mo', w: 'we', f: 'fr' })[w] ?? w.slice(0, 2);
  const out = []; let range = false; let prev = null;
  for (const t of s.match(/[a-z]+|-/g) ?? []) {
    if (/^(-|to|through|thru|until)$/.test(t)) { range = true; continue; }
    if (t === 'and') continue;
    const d = key(t); if (!DAY.includes(d)) return null;
    if (range && prev) { for (let i = (DAY.indexOf(prev) + 1) % 7; ; i = (i + 1) % 7) { out.push(DAY[i]); if (DAY[i] === d) break; } } else out.push(d);
    prev = d; range = false;
  }
  return [...new Set(out)];
};
const minute = (h, m, half) => ((+h % 12) + (half === 'p' ? 12 : 0)) * 60 + +(m ?? 0);
function span(h1, m1, a1, h2, m2, a2) {
  const x = a1?.[0]; const y = a2?.[0]; if (+h1 > 24 || +h2 > 24 || +(m1 ?? 0) > 59 || +(m2 ?? 0) > 59) return null;
  if (!y) { // no am or pm: only the 24-hour clock is clear
    if (x || !m1 || !m2 || !(+h1 >= 13 || +h2 >= 13)) return null;
    const o = +h1 * 60 + +m1; let c = +h2 * 60 + +m2; if (c <= o) c += 1440; return [o, c];
  }
  if (+h1 > 12 || +h2 > 12) return null;
  const close = minute(h2, m2, y);
  const opens = x ? [minute(h1, m1, x)] : [minute(h1, m1, y), minute(h1, m1, y === 'p' ? 'a' : 'p')];
  for (const o of opens) { const c = close <= o ? close + 1440 : close; if (c - o >= 120 && c - o <= 1200) return [o, c]; }
  return null;
}
const key = (w) => JSON.stringify(w);
const tidy = (week) => { // join shifts that touch, and refuse weeks that make no sense
  const out = week.map((d) => { const r = []; for (const s of [...d].sort((a, b) => a[0] - b[0])) { const l = r.at(-1); if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else r.push([...s]); } return r; });
  const open = out.filter((d) => d.length); if (open.length < 3) return null;
  return open.every((d) => { const n = d.reduce((t, [o, c]) => t + c - o, 0); return n >= 150 && n <= 1440 && d.length <= 2; }) ? out : null;
};

/** Every week found in the words of a page. `some` marks one that leaves days out: "Tuesday - Saturday 5-10pm". */
export function weeksInText(text) {
  const t = text.toLowerCase().replace(/[‐-―−~]/g, '-').replace(/[\u00a0\u202f]/g, ' ').replace(/\b12\s*(?::00)?\s*midnight|\bmidnight/g, '12:00am').replace(/\b12\s*(?::00)?\s*noon|\bnoon/g, '12:00pm').replace(/24 hours/g, '12:00am-11:59pm');
  const parts = [];
  for (const m of t.matchAll(new RegExp(`\\b${DAYS}(?![a-z])`, 'g'))) { const d = days(m[0]); if (d?.length) parts.push({ at: m.index, end: m.index + m[0].length, d }); }
  for (const m of t.matchAll(new RegExp(`(?<![\\d$/])${T}\\s*(?:-|to|until|til|till|thru|through)\\s*${T}(?![\\d%])`, 'g'))) { const s = span(...m.slice(1, 7)); if (s) parts.push({ at: m.index, end: m.index + m[0].length, s }); }
  for (const m of t.matchAll(/\bclosed\b/g)) parts.push({ at: m.index, end: m.index + 6, s: null, shut: true });
  parts.sort((a, b) => a.at - b.at);
  // "Closed" means a day off only right after a day: "Fri-Sun 3-10pm. Closed major holidays" is not one.
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].shut && !(parts[i - 1]?.d && parts[i].at - parts[i - 1].end < 5)) parts.splice(i, 1);
  const runs = []; // pieces that sit next to each other belong together
  for (const p of parts) { const l = runs.at(-1)?.at(-1); if (l && p.at - l.end < 34 && !OTHER.test(t.slice(l.end, p.at))) runs.at(-1).push(p); else runs.push([p]); }
  const weeks = [];
  for (const run of runs) {
    if (OTHER.test(t.slice(Math.max(0, run[0].at - 40), run[0].at))) continue;
    const timeFirst = !run[0].d; const list = timeFirst ? [...run].reverse() : run;
    if (!list[0].d || (timeFirst && run.some((p, i) => !p.d === !run[i + 1]?.d && run[i + 1]))) continue;
    const week = new Map(); let now = null; let used = true; let clash = false;
    for (const p of list) {
      if (p.d) { now = used ? [...p.d] : [...now, ...p.d]; used = false; continue; }
      used = true; for (const d of now) { const had = week.get(d); if (p.shut) { if (had?.length) clash = true; week.set(d, []); } else { if (had && !had.length) clash = true; week.set(d, [...(had ?? []), p.s]); } }
    }
    if (clash || week.size < 3) continue;
    const w = tidy(DAY.map((d) => week.get(d) ?? [])); if (w) weeks.push({ week: w, at: run[0].at, end: run.at(-1).end, some: week.size < 7 });
  }
  return weeks;
}

const list = (x) => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);
/** The hours a page gives to search engines, for this address only. */
export function weeksInData(blocks, isOurs = () => true) {
  const found = [];
  const visit = (n) => {
    if (Array.isArray(n)) return n.forEach(visit); if (!n || typeof n !== 'object') return;
    const specs = list(n.openingHoursSpecification).filter((s) => s && typeof s === 'object'); const plain = list(n.openingHours).filter((s) => typeof s === 'string' && /\d/.test(s));
    if (specs.length || plain.length) {
      const week = DAY.map(() => []); let ok = true;
      for (const s of specs) {
        if (s.validFrom || s.validThrough) continue;
        const [o, c] = [s.opens, s.closes].map((x) => String(x ?? '').match(/^T?(\d{1,2}):(\d{2})\s*([ap]m)?/i)); if (!o || !c) { if (s.opens || s.closes) ok = false; continue; }
        const v = [o, c].map((m) => (m[3] ? minute(m[1], m[2], m[3][0].toLowerCase()) : +m[1] * 60 + +m[2])); if (v[0] === v[1]) { if (v[0] === 0) continue; ok = false; continue; } if (v[1] <= v[0]) v[1] += 1440;
        for (const d of list(s.dayOfWeek)) { const i = DAY.indexOf(String(d).split('/').at(-1).slice(0, 2).toLowerCase()); if (i < 0) ok = false; else week[i].push([...v]); }
      }
      for (const s of plain.flatMap((x) => x.split(/,\s*(?=[A-Z][a-z][ -].*?\d)/))) {
        const m = s.trim().match(/^([A-Za-z ,-]+?)\s+(\d{1,2}):(\d{2})\s*([AP]M)?\s*-\s*(\d{1,2}):(\d{2})\s*([AP]M)?$/i); if (!m) { ok = false; continue; }
        const d = days(m[1].toLowerCase().replace(/,/g, ' , ')); if (!d) { ok = false; continue; }
        const v = [[m[2], m[3], m[4]], [m[5], m[6], m[7]]].map(([h, mm, a]) => (a ? minute(h, mm, a[0].toLowerCase()) : +h * 60 + +mm)); if (v[1] <= v[0]) v[1] += 1440;
        for (const x of d) week[DAY.indexOf(x)].push([...v]);
      }
      // "Sa 00:00-02:00" is really Friday running late
      for (let i = 0; i < 7; i++) { const j = week[i].findIndex((s) => s[0] === 0 && s[1] <= 360); const y = week[(i + 6) % 7]; const late = y.find((s) => s[1] === 1440); if (j >= 0 && late) { late[1] = 1440 + week[i][j][1]; week[i].splice(j, 1); } }
      const w = ok && tidy(week.map((d) => d.map((s) => [...s]))); if (w) found.push({ week: w, ours: isOurs(JSON.stringify(n.address ?? n.location ?? '')) });
    }
    Object.values(n).forEach(visit);
  };
  for (const b of blocks) { try { visit(JSON.parse(b)); } catch { /* broken data on the page */ } }
  return found;
}

const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function toSpec(week) {
  const say = week.map((d) => d.map(([o, c]) => `${hhmm(o)}-${c === 1439 ? '24:00' : hhmm(c)}`).join(',') || 'off');
  const groups = []; say.forEach((s, i) => { const g = groups.at(-1); if (g?.s === s) g.to = i; else groups.push({ s, from: i, to: i }); });
  return groups.map((g) => `${NAMES[g.from]}${g.to > g.from ? `-${NAMES[g.to]}` : ''} ${g.s}`).join('; ');
}

/** The one week a site gives for this place, or null. `pages` are saved pages, `isOurs` recognises our address. */
export function hoursOf(pages, isOurs = () => false, spotsOf = () => []) {
  const data = pages.flatMap((p) => weeksInData(p.ld ?? [], isOurs).map((w) => ({ ...w, url: p.url })));
  const mine = data.filter((w) => w.ours); const pool = mine.length ? mine : data;
  const all = pages.flatMap((p) => { const at = spotsOf(p.text ?? ''); return weeksInText(p.text ?? '').map((w) => ({ ...w, url: p.url, far: Math.min(Infinity, ...at.map((a) => (a < w.at ? w.at - a : Math.max(0, a - w.end)))) })); });
  // A week that leaves days out means those days are closed, but only when the site says nothing else about hours.
  const full = all.filter((w) => !w.some); let words = full.length ? full : all;
  // Several branches on one page: the hours that stand beside our address, clearly closer than any others.
  if (new Set(words.map((w) => key(w.week))).size > 1) {
    const near = [...words].sort((x, y) => x.far - y.far); const other = near.find((w) => key(w.week) !== key(near[0].week));
    if (near[0].far < 260 && other.far > near[0].far * 2 + 40) words = [near[0]];
  }
  const one = (l) => (l.length && new Set(l.map((w) => key(w.week))).size === 1 ? l[0] : null);
  const a = one(pool); const b = one(words);
  // The words a visitor reads win: the data for search engines is often a forgotten first draft.
  if (b) return { spec: toSpec(b.week), url: b.url, how: a && key(a.week) === key(b.week) ? 'both' : 'words' };
  if (words.length) return { many: pool.length + words.length };
  return a ? { spec: toSpec(a.week), url: a.url, how: 'data' } : { many: pool.length };
}
