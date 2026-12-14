export type CuisineGroup =
  | 'italian-pizza' | 'asian' | 'american-deli' | 'latin-mexican'
  | 'mideast-med' | 'cafe-dessert' | 'bar-drinks' | 'french';

export interface Source { title: string; url: string; publisher: string; retrievedAt: string }

export interface Place {
  id: string; osmId?: string; name: string; lat: number; lng: number;
  neighborhood: string; address: string; group: CuisineGroup; cuisine: string[];
  priceLevel: number; verdict: string;
  /** One of the first 100: a full card, and a bigger light on the map. */
  researched?: boolean;
  /** Why you'd go, in one short phrase. */
  line?: string;
  /** Short facts that can spoil a visit, like "Cash only". */
  goodToKnow?: string[];
  /** Our own call: somewhere you plan for, not somewhere to send a person who is hungry now. */
  bookAhead?: boolean;
  website?: string; phone?: string;
  orderThis: string[]; skipThis: string[];
  tags: string[]; vibe: string[]; bestFor: string[]; openingHours?: string; hoursSource?: string;
  score: number; confidence: number; sources: Source[];
  firstResearchedAt: string; lastResearchedAt: string; status: 'open' | 'closed' | 'unsure';
}

export interface CuratedFile { updatedAt: string; sample?: boolean; places: Place[] }
