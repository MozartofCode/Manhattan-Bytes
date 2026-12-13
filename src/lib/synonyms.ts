/**
 * Hand-written query vocabulary. Each entry: the phrases a person might type,
 * a short label to show back to them, and the data words that satisfy it.
 */
export interface Term { label: string; phrases: string[]; any: string[] }

export const CUISINES: Term[] = [
  { label: 'Pizza', phrases: ['pizza', 'pizzas', 'slice', 'slices', 'pie', 'pies', 'pizzeria'], any: ['pizza'] },
  { label: 'Ramen', phrases: ['ramen'], any: ['ramen'] },
  { label: 'Noodles', phrases: ['noodles', 'noodle', 'udon', 'soba'], any: ['noodles', 'ramen', 'soba', 'udon'] },
  { label: 'Sushi', phrases: ['sushi', 'omakase', 'sashimi'], any: ['sushi', 'omakase'] },
  { label: 'Japanese', phrases: ['japanese'], any: ['japanese'] },
  { label: 'Dim sum', phrases: ['dim sum', 'dumplings', 'dumpling', 'soup dumplings'], any: ['dim sum', 'soup dumplings', 'dumplings'] },
  { label: 'Chinese', phrases: ['chinese', 'cantonese', 'sichuan', 'szechuan'], any: ['chinese', 'cantonese', 'sichuan', 'dim sum'] },
  { label: 'Korean', phrases: ['korean', 'kbbq', 'korean bbq'], any: ['korean', 'korean bbq', 'korean american'] },
  { label: 'Thai', phrases: ['thai'], any: ['thai'] },
  { label: 'Indian', phrases: ['indian', 'dosa', 'curry'], any: ['indian', 'south indian'] },
  { label: 'Asian', phrases: ['asian'], any: ['chinese', 'japanese', 'korean', 'thai', 'indian', 'asian american'] },
  { label: 'Italian', phrases: ['italian'], any: ['italian', 'italian american', 'tuscan'] },
  { label: 'Pasta', phrases: ['pasta', 'lasagna', 'cacio e pepe'], any: ['pasta'] },
  { label: 'French', phrases: ['french', 'bistro', 'brasserie'], any: ['french'] },
  { label: 'Tacos and Mexican', phrases: ['mexican', 'tacos', 'taco'], any: ['mexican', 'tacos'] },
  { label: 'Latin', phrases: ['latin', 'dominican', 'cuban', 'colombian', 'empanadas', 'empanada', 'mofongo'], any: ['latin american', 'dominican', 'cuban', 'colombian', 'mexican'] },
  { label: 'Burgers', phrases: ['burger', 'burgers', 'cheeseburger'], any: ['burgers', 'burger'] },
  { label: 'Steak', phrases: ['steak', 'steakhouse', 'steaks'], any: ['steakhouse', 'steak', 'steak-frites'] },
  { label: 'Deli', phrases: ['deli', 'pastrami', 'sandwich', 'sandwiches'], any: ['deli', 'sandwiches', 'pastrami'] },
  { label: 'Bagels', phrases: ['bagel', 'bagels', 'lox'], any: ['bagels'] },
  { label: 'Diner', phrases: ['diner', 'diners', 'luncheonette'], any: ['diner'] },
  { label: 'Soul food', phrases: ['soul food', 'southern', 'fried chicken'], any: ['soul food', 'southern', 'fried-chicken', 'fried chicken'] },
  { label: 'Falafel and halal', phrases: ['falafel', 'halal', 'shawarma'], any: ['falafel', 'halal'] },
  { label: 'Mediterranean', phrases: ['mediterranean', 'greek', 'moroccan', 'israeli', 'middle eastern'], any: ['mediterranean', 'greek', 'moroccan', 'israeli', 'middle eastern'] },
  { label: 'Seafood', phrases: ['seafood', 'fish', 'oysters', 'oyster'], any: ['seafood', 'oysters', 'smoked-fish'] },
  { label: 'Dessert', phrases: ['dessert', 'desserts', 'ice cream', 'cookies', 'cookie', 'sweet', 'sweets', 'cake'], any: ['dessert', 'ice cream', 'cookies'] },
  { label: 'Bakery', phrases: ['bakery', 'bakeries', 'pastry', 'pastries'], any: ['bakery'] },
  { label: 'Bars and cocktails', phrases: ['cocktail', 'cocktails', 'bar', 'bars', 'drinks', 'drink', 'speakeasy', 'beer', 'pub'], any: ['bar', 'pub', 'drinks'] },
];

export const MOODS: Term[] = [
  { label: 'Date night', phrases: ['date night', 'date', 'romantic', 'anniversary'], any: ['date night', 'romantic', 'candlelit'] },
  { label: 'Late night', phrases: ['late night', 'late-night', 'open late', 'after midnight', 'midnight', 'late'], any: ['late-night', 'late night'] },
  { label: 'Brunch', phrases: ['brunch'], any: ['brunch'] },
  { label: 'Breakfast', phrases: ['breakfast', 'morning', 'pancakes'], any: ['breakfast'] },
  { label: 'Solo-friendly', phrases: ['solo-friendly', 'solo friendly', 'solo', 'alone', 'by myself'], any: ['solo', 'counter'] },
  { label: 'Hidden gems', phrases: ['hidden gems', 'hidden gem', 'underrated', 'secret'], any: ['hidden-gem'] },
  { label: 'Vegetarian', phrases: ['vegetarian', 'vegan', 'veggie', 'meatless', 'plant based', 'plant-based'], any: ['vegetarian', 'vegetarian-friendly', 'vegan', 'vegan-friendly'] },
  { label: 'Group dinner', phrases: ['group dinner', 'groups', 'group', 'big group', 'party', 'friends', 'birthday'], any: ['group dinner', 'groups'] },
  { label: 'Family', phrases: ['family', 'kids', 'parents'], any: ['family'] },
  { label: 'Special occasion', phrases: ['special occasion', 'fancy', 'upscale', 'celebration', 'fine dining', 'splurge', 'tasting menu'], any: ['special occasion', 'tasting-menu'] },
  { label: 'Quick bite', phrases: ['quick bite', 'quick', 'fast', 'grab and go', 'on the go'], any: ['quick bite', 'quick'] },
  { label: 'Spicy', phrases: ['spicy', 'hot and spicy'], any: ['spicy'] },
  { label: 'Cozy and quiet', phrases: ['cozy', 'quiet', 'intimate', 'calm'], any: ['cozy', 'quiet', 'intimate', 'calm', 'serene'] },
  { label: 'Classic New York', phrases: ['classic', 'iconic', 'old school', 'old-school', 'historic', 'touristy'], any: ['iconic', 'classic', 'historic'] },
  { label: 'Outdoors', phrases: ['outdoor', 'outdoors', 'outside', 'patio'], any: ['outdoor', 'outdoors'] },
  { label: 'With a view', phrases: ['view', 'views', 'rooftop', 'skyline'], any: ['view'] },
  { label: 'Live music', phrases: ['live music', 'music', 'piano', 'jazz'], any: ['live-music'] },
  { label: 'Walk-ins', phrases: ['walk in', 'walk-in', 'no reservation', 'no reservations', 'without a reservation'], any: ['walk-in', 'counter', 'quick'] },
];

export const CHEAP = ['cheap eats', 'cheap', 'budget', 'inexpensive', 'affordable', 'good value', 'bargain'];
export const PRICEY = ['expensive', 'pricey', 'high end', 'high-end'];
export const OPEN_NOW = ['open now', 'open right now', 'right now'];
export const STOPWORDS = new Set('a an and any are around at best by eat eats find food for from get good great i im in is it like looking me my near nearby new nice of on or place places please restaurant restaurants some somewhere something spot spots tasty that the to tonight today top want where with york nyc manhattan'.split(' '));
