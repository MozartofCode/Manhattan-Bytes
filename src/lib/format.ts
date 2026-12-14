import type { Place } from './types.ts';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const cuisineLabel = (p: Place) => cap(p.cuisine[0]).replace('Afro-caribbean', 'Afro-Caribbean').replace('Italian american', 'Italian-American').replace('New american', 'New American');
export const tagLabel = (t: string) => cap(t.replace(/^under-(\d+)$/, 'under $$$1').replace(/-/g, ' ')).replace(/\bbbq\b/i, 'BBQ').replace(/\bbyob\b/i, 'BYOB');

export function daysAgo(iso: string, now = new Date()) {
  const today = new Date(now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) + 'T00:00:00Z');
  const d = Math.max(0, Math.round((+today - +new Date(iso + 'T00:00:00Z')) / 864e5));
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}
export const confidenceLevel = (c: number) =>
  c < 0.5 ? { bars: 1, label: 'Limited evidence' } : c < 0.78 ? { bars: 2, label: 'Sources mostly agree' } : { bars: 3, label: 'Sources agree' };
