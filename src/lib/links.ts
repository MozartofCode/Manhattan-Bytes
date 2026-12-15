import type { Place } from './types.ts';

/** Every restaurant has its own address: /r/katzs-delicatessen-lower-east-side */
export const HOME_TITLE = 'Manhattan Bytes';
export const pathFor = (id: string | null) => (id ? `/r/${id}` : '/');
export const idFromPath = (path: string) => path.match(/^\/r\/([a-z0-9-]+)\/?(?:index\.html)?$/)?.[1] ?? null;

/**
 * Where other people talk about a place. Only links, opened by the visitor: those sites don't allow
 * their stars or reviews to be copied here. Google gets the address too, so it opens the right branch.
 */
export function reviewLinks(p: Pick<Place, 'name' | 'address'>): { site: string; url: string }[] {
  const q = encodeURIComponent;
  return [
    { site: 'Google', url: `https://www.google.com/maps/search/?api=1&query=${q(`${p.name}, ${p.address}, New York, NY`)}` },
    { site: 'Yelp', url: `https://www.yelp.com/search?find_desc=${q(p.name)}&find_loc=${q(`${p.address}, New York, NY`)}` },
    { site: 'Reddit', url: `https://www.reddit.com/search/?q=${q(`"${p.name}" nyc`)}` },
    { site: 'TikTok', url: `https://www.tiktok.com/search?q=${q(`${p.name} nyc`)}` },
  ];
}
