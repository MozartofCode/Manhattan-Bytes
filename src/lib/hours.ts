const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Opening ranges per weekday (0 = Sunday), in minutes; a close past midnight exceeds 1440. */
type Week = [number, number][][];
const parsed = new Map<string, Week | null>();
export function parseHours(spec?: string): Week | null {
  if (!spec) return null;
  if (!parsed.has(spec)) parsed.set(spec, read(spec));
  return parsed.get(spec)!;
}

function read(spec: string): Week | null {
  if (spec.trim() === '24/7') return DAYS.map(() => [[0, 1440]]);
  const week: [number, number][][] = DAYS.map(() => []);
  let understood = false;
  // "Mo-Th 11:00-22:00; Fr,Sa 11:00-24:00" – also accepts comma-separated rules.
  for (const rule of spec.split(/;|,(?=\s*(?:Mo|Tu|We|Th|Fr|Sa|Su)[^;]*?\d)(?<=\d,)/)) {
    const m = rule.trim().match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?[\s,]*)+)?\s*(.*)$/);
    if (!m) continue;
    const days = new Set<number>();
    for (const part of (m[1] ?? 'Mo-Su').split(',').map((s) => s.trim()).filter(Boolean)) {
      const [a, b] = part.split('-').map((d) => DAYS.indexOf(d.trim()));
      if (a < 0) continue;
      for (let d = a, i = 0; i < 7; i++, d = (d + 1) % 7) { days.add(d); if (b === undefined || d === b) break; }
    }
    const ranges = [...m[2].matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)].map((r): [number, number] => {
      const open = +r[1] * 60 + +r[2]; const close = +r[3] * 60 + +r[4];
      return [open, close <= open ? close + 1440 : close];
    });
    if (!ranges.length && !/off|closed/i.test(m[2])) continue;
    // "18:00-16:00" is a slip for some other hour. Better to know nothing than to send people to a closed door.
    if (ranges.some(([o, c]) => c > 1440 + 720 && c - o < 1440)) return null;
    understood = true;
    for (const d of days) week[d] = ranges;
  }
  return understood ? week : null;
}

/** A moment in the New York week: weekday (0 = Sunday) and minute of the day. */
export interface Moment { day: number; minute: number }

/** Weekday and minute of day in New York, wherever the visitor is. */
export function nycNow(date = new Date()): Moment {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return { day: DAYS.indexOf(p.weekday.slice(0, 2)), minute: +p.hour * 60 + +p.minute };
}

export const clock = (m: number) => {
  const h = Math.floor(m / 60) % 24; const mm = m % 60;
  if (h === 0 && !mm) return 'midnight';
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

export function openStatus(spec?: string, now: Moment = nycNow()): { open: boolean; text: string } | null {
  const week = parseHours(spec);
  if (!week) return null;
  const yesterday = week[(now.day + 6) % 7].find(([, c]) => c > 1440 && now.minute < c - 1440);
  if (yesterday) return { open: true, text: `Open until ${clock(yesterday[1])}` };
  const current = week[now.day].find(([o, c]) => now.minute >= o && now.minute < c);
  if (current) return { open: true, text: current[0] === 0 && current[1] === 1440 ? 'Open 24 hours' : `Open until ${clock(current[1])}` };
  const later = week[now.day].find(([o]) => o > now.minute);
  if (later) return { open: false, text: `Closed, opens ${clock(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const next = week[(now.day + i) % 7][0];
    if (next) return { open: false, text: `Closed, opens ${i === 1 ? 'tomorrow' : new Date(Date.UTC(2024, 0, 7 + ((now.day + i) % 7))).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })} ${clock(next[0])}` };
  }
  return { open: false, text: 'Closed' };
}
