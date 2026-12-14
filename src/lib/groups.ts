import { CakeSlice, Citrus, Martini, Pizza, Salad, Sandwich, Soup, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { CuisineGroup } from './types.ts';

export const GROUPS: { id: CuisineGroup; label: string; short: string; Icon: LucideIcon }[] = [
  { id: 'italian-pizza', label: 'Italian and pizza', short: 'Italian', Icon: Pizza },
  { id: 'asian', label: 'Asian', short: 'Asian', Icon: Soup },
  { id: 'latin-mexican', label: 'Latin and Mexican', short: 'Latin', Icon: Citrus },
  { id: 'mideast-med', label: 'Middle Eastern and Mediterranean', short: 'Med', Icon: Salad },
  { id: 'american-deli', label: 'American and deli', short: 'American', Icon: Sandwich },
  { id: 'bar-drinks', label: 'Bars and cocktails', short: 'Bars', Icon: Martini },
  { id: 'cafe-dessert', label: 'Bakeries and dessert', short: 'Sweets', Icon: CakeSlice },
  { id: 'other', label: 'French, seafood and others', short: 'Others', Icon: UtensilsCrossed },
];
export const groupOf = (id: CuisineGroup) => GROUPS.find((g) => g.id === id)!;
