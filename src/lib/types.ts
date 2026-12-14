export type CuisineGroup =
  | 'italian-pizza' | 'asian' | 'american-deli' | 'latin-mexican'
  | 'mideast-med' | 'cafe-dessert' | 'bar-drinks' | 'french';

/** An overall rating, exactly as its source prints it: 4.5 out of 5, 8.8 out of 10. */
export interface Rating { by: string; value: number; outOf: number; count?: number; url: string }
/** One thing a source says, in our own words. A single diner's review also has its stars and month. */
export interface Note { text: string; stars?: number; when?: string }
export interface Source { title: string; url: string; publisher: string; retrievedAt: string; notes?: Note[] }

export interface Place {
  id: string; osmId?: string; name: string; lat: number; lng: number;
  neighborhood: string; address: string; group: CuisineGroup; cuisine: string[];
  priceLevel: number; verdict: string;
  /** The summary was written from its sources, rather than being placeholder text. */
  researched?: boolean;
  /** Why you'd go, in one short phrase. */
  line?: string;
  /** What people love, and the catch, each in a few words. */
  love?: string; but?: string;
  /** Both finish the sentence: "Go if …", "Skip if …". */
  goIf?: string; skipIf?: string;
  /** Short facts that can spoil a visit, like "Cash only". */
  goodToKnow?: string[];
  /** Only where critics and diners really differ. */
  split?: { critics: string; diners: string };
  website?: string; phone?: string;
  orderThis: string[]; skipThis: string[];
  tags: string[]; vibe: string[]; bestFor: string[]; openingHours?: string; hoursSource?: string;
  score: number; confidence: number; sources: Source[]; ratings?: Rating[];
  firstResearchedAt: string; lastResearchedAt: string; status: 'open' | 'closed' | 'unsure';
}

export interface CuratedFile { updatedAt: string; sample?: boolean; places: Place[] }
