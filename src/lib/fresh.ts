import { useEffect, useState } from 'react';
import type { CuratedFile, Place } from './types.ts';

const EVERY = 30 * 60_000;

/** Newer facts for places already on the map. Added, removed or moved places wait for the next visit. */
export function freshen(was: CuratedFile, is: CuratedFile): CuratedFile {
  if (!Array.isArray(is.places) || !(Date.parse(is.updatedAt) > Date.parse(was.updatedAt))) return was;
  const next = new Map(is.places.map((p) => [p.id, p]));
  return { ...is, places: was.places.map((p): Place => { const n = next.get(p.id); return n ? { ...n, lat: p.lat, lng: p.lng } : p; }) };
}

/** Looks for newer data every half hour while the page is open, and on coming back to it. */
export function useFresh(first: CuratedFile): CuratedFile {
  const [data, setData] = useState(first);
  const [from, setFrom] = useState(first);
  if (from !== first) { setFrom(first); setData(first); } // the data file changed while developing
  useEffect(() => {
    let last = Date.now(); let busy = false;
    const look = async () => {
      if (busy || document.hidden || Date.now() - last < EVERY) return;
      busy = true;
      try {
        const r = await fetch('/places.json', { cache: 'no-cache' });
        if (r.ok) { const is = (await r.json()) as CuratedFile; setData((was) => freshen(was, is)); }
      } catch { /* offline: keep what we have and look again later */ } finally { busy = false; last = Date.now(); }
    };
    const t = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, []);
  return data;
}
