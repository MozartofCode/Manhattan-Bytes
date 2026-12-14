import type { Place } from './types.ts';

/** How well it answers the search, times how good it is and how sure we are. */
export const rank = (p: Place, relevance: number): number => relevance * (0.6 * p.score + 0.4 * p.confidence);
