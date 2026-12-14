import type { Place } from './types.ts';

/**
 * Visitors' "would go again" answers move a place up or down a little. Few answers barely count,
 * and most people say yes, so four in five is taken as ordinary.
 */
let votes = new Map<string, [yes: number, total: number]>();
export const hearAgain = (v: typeof votes) => { votes = v; };
export function quality(p: Place): number {
  const v = votes.get(p.id);
  return v ? p.score + 0.5 * ((v[0] + 0.8 * 10) / (v[1] + 10) - 0.8) : p.score;
}

/** How well it answers the search, times how good it is and how sure we are. */
export const rank = (p: Place, relevance: number): number => relevance * (0.6 * quality(p) + 0.4 * p.confidence);
