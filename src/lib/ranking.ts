import type { Place } from './types.ts';

/** 0 = paper plates, 1 = put on a jacket. */
export function occasion(p: Place): number {
  let o = (p.priceLevel - 1) / 3;
  if (p.bestFor.includes('special occasion')) o += 0.15;
  if (p.bestFor.includes('date night')) o += 0.08;
  if (p.vibe.some((v) => v === 'no-frills' || v === 'counter')) o -= 0.1;
  return Math.min(1, Math.max(0, o));
}

/** vibe: -1 casual and cheap … 0 neutral … 1 special occasion. */
export function rank(p: Place, relevance: number, vibe: number): number {
  const quality = 0.6 * p.score + 0.4 * p.confidence;
  const fit = 0.1 + 0.9 * (vibe > 0 ? occasion(p) : 1 - occasion(p)) ** 1.6;
  const pull = Math.abs(vibe);
  return relevance * quality * (1 - pull + pull * fit);
}
