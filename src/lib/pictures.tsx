import { type LucideIcon, Armchair, Banknote, Beef, Beer, CakeSlice, CalendarDays, Carrot, Coffee, Cookie, Croissant, CupSoda, DoorOpen, Drumstick, EggFried, Fish, Ham, Hamburger, Hourglass, IceCreamCone, Info, Leaf, Martini, Moon, Pizza, Salad, Sandwich, Shell, Shirt, Shrimp, Soup, Trees, UtensilsCrossed, Users, Volume2, WheatOff, Wine, createLucideIcon } from 'lucide-react';

// Dishes New York runs on that the icon set doesn't have, drawn to match it.
const icon = (name: string, ...d: string[]) => createLucideIcon(name, d.map((p, i) => ['path', { d: p, key: String(i) }] as ['path', Record<string, string>]));
const Noodles = icon('noodles', 'M3 12h18a9 9 0 0 1-5.5 8.3V21h-7v-.7A9 9 0 0 1 3 12Z', 'M7 12V5', 'M10.5 12V4.5', 'M14 12V4', 'M4 5.5 21 3');
const Dumpling = icon('dumpling', 'M2.5 17.5C2.5 11 6.5 7 12 7s9.5 4 9.5 10.5c0 1-.7 1.5-1.5 1.5H4c-.8 0-1.5-.5-1.5-1.5Z', 'M12 7c-.3 2-.3 3 0 4.5', 'M7.5 8.6c.2 1.6.6 2.6 1.4 3.9', 'M16.5 8.6c-.2 1.6-.6 2.6-1.4 3.9');
const Taco = icon('taco', 'M2 18a9 9 0 0 1 18 0Z', 'M6.2 9.4A2.6 2.6 0 0 1 10.5 7 2.8 2.8 0 0 1 15.6 7a2.6 2.6 0 0 1 4 2.7A10 10 0 0 1 22 18h-2', 'M7.5 14.5h.01', 'M11 12.8h.01', 'M14.5 14.8h.01');
const Bagel = icon('bagel', 'M12 4.5c5.5 0 9.5 3.2 9.5 7.5s-4 7.5-9.5 7.5S2.5 16.3 2.5 12 6.5 4.5 12 4.5Z', 'M12 10c1.7 0 3 .8 3 1.9s-1.3 1.9-3 1.9-3-.8-3-1.9S10.3 10 12 10Z', 'M6 10.5h.01', 'M9 7.5h.01', 'M15 7.5h.01', 'M18 10.5h.01', 'M17 15h.01', 'M7.5 15h.01');
const Pancakes = icon('pancakes', 'M4 9c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z', 'M4 9v3.5c0 1.7 3.6 3 8 3s8-1.3 8-3V9', 'M4 12.5V16c0 1.7 3.6 3 8 3s8-1.3 8-3v-3.5', 'M10.5 8h3v2h-3z');
const Fries = icon('fries', 'M5 11h14l-1.8 10H6.8Z', 'M7 11V5h2.5v6', 'M9.5 11V3H12v8', 'M12 11V4.5h2.5V11', 'M14.5 11V6H17v5');
const Bun = icon('bun', 'M3 16c0-5.5 3.8-9 9-9s9 3.5 9 9c0 1.7-1.3 2.5-3 2.5H6c-1.7 0-3-.8-3-2.5Z', 'M8 11.5c.6-.8 1.3-1.3 2.2-1.6', 'M13 10.5h.01', 'M16 13h.01');
const HotDog = icon('hot-dog', 'M5 9.5h14a3 3 0 0 1 0 6H5a3 3 0 0 1 0-6Z', 'M4.5 9.5C5 7.5 6.5 6.5 8.5 6.5h7c2 0 3.5 1 4 3', 'M4.5 15.5c.5 2 2 3 4 3h7c2 0 3.5-1 4-3', 'M6 12.5c1-1.2 2-1.2 3 0s2 1.2 3 0 2-1.2 3 0 2 1.2 3 0');
const Cheese = icon('cheese', 'M3 11.5 15.5 5c3 .3 5.5 3 5.5 6.5Z', 'M3 11.5V19h18v-7.5', 'M8 15.5h.01', 'M13 14.5h.01', 'M17 16.5h.01');
const Clam = icon('clam', 'M9 19.5 3.5 13C2 8 6.5 4 12 4s10 4 8.5 9L15 19.5Z', 'M12 19V4', 'M10.5 19 7 5.5', 'M13.5 19 17 5.5', 'M8 19.5h8');
const RiceBowl = icon('rice-bowl', 'M3 12h18a9 9 0 0 1-5.5 8.3V21h-7v-.7A9 9 0 0 1 3 12Z', 'M5 12c0-4 3-6.5 7-6.5s7 2.5 7 6.5', 'M9.5 9h.01', 'M13 8h.01', 'M15.5 10h.01');

// The first match wins, so the more telling word comes first: a "burger empanada" is an empanada.
const DISHES: [RegExp, LucideIcon][] = [
  [/cocktail from|cold pizza cocktail|martini|penicillin|bartender/i, Martini],
  [/guinness|\bale\b/i, Beer], [/irish coffee/i, Coffee], [/float|papaya drink|malted/i, CupSoda],
  [/recession special/i, HotDog],
  [/black sesame/i, IceCreamCone], [/cookie/i, Cookie], [/cheesecake|babka|cannoli/i, CakeSlice], [/cronut|\bDKA\b/i, Croissant],
  [/pancake|french toast|waffle/i, Pancakes],
  [/bagel|weezer/i, Bagel],
  [/empanada|dumpling|pierogi|egg roll|ravioli/i, Dumpling],
  [/taco|tostada|dosa/i, Taco],
  [/\bbuns?\b|\bbao\b/i, Bun],
  [/fried tofu sandwich|chicken sandwich|katsu club|pastrami on rye|cuban sandwich|tuna melt|croque|falafel|shawarma|\bpita\b/i, Sandwich],
  [/burger|shackburger/i, Hamburger],
  [/ramen|ramyun|noodle|soba|udon|carbonara|cacio|rigatoni|garganelli|tortellini|cavatelli|lasagna/i, Noodles],
  [/frites|fries/i, Fries],
  [/pizza|slice|\bpie\b|square|sasso|vesce/i, Pizza],
  [/fried rice|congee|over rice/i, RiceBowl],
  [/pan roast|soup|borscht|stew|curry|sancocho|tofu|tagine|white sauce|mac and cheese|hummus/i, Soup],
  [/shrimp|scallop/i, Shrimp], [/oyster|clam|uni /i, Clam], [/escargot/i, Shell],
  [/steamed eggs/i, EggFried],
  [/goat cheese/i, Cheese],
  [/salmon|sturgeon|nova|fish|tuna|toro|omakase/i, Fish],
  [/salad|artichoke|collard|spinach|cauliflower|endive/i, Salad],
  [/goat|carnitas|roast pork|pork belly/i, Ham],
  [/chicken|duck|wings/i, Drumstick],
  [/steak|beef|prime rib|porterhouse|chop|lamb|ribs|oxtail|suya|meatball|butcher|carpaccio|svizzerina/i, Beef],
  [/cheese|burrata|saganaki|ricotta|fritter|tart/i, Cheese],
  [/vegetable/i, Carrot], [/wine/i, Wine],
];
export const dishIcon = (dish: string): LucideIcon => DISHES.find(([r]) => r.test(dish))?.[1] ?? UtensilsCrossed;

const NOTES: [RegExp, LucideIcon][] = [
  [/cash/i, Banknote], [/pork/i, Ham], [/vegetarian|no meat/i, Leaf], [/gluten/i, WheatOff],
  [/outdoor|garden/i, Trees], [/dress/i, Shirt], [/group|shared|share|serves two|families|crowds/i, Users],
  [/loud|quiet|music|calmer/i, Volume2], [/open (very )?late|24 hours|not open for dinner|closed/i, Moon],
  [/wine|beer|alcohol/i, Wine],
  [/walk-in|no reservations|first come|bar is|bar seats|invitation/i, DoorOpen],
  [/book|tables open|tables aren|usually easy/i, CalendarDays],
  [/line|wait|on time/i, Hourglass],
  [/seat|sit|table|tiny|standing|counter|takeaway/i, Armchair],
  [/menu|\$|courses|plates|order|pies|toppings/i, UtensilsCrossed],
];
export const noteIcon = (note: string): LucideIcon => NOTES.find(([r]) => r.test(note))?.[1] ?? Info;
