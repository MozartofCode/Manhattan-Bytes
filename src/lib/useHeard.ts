import { useCallback, useEffect, useState } from 'react';
import { hearBusy } from './crowd.ts';
import { nycNow } from './hours.ts';
import { hearAgain } from './ranking.ts';
import { NOTHING, hear, ready, type Heard } from './shared.ts';

const EVERY = 5 * 60_000;

/** What everyone says, looked up on arrival, every few minutes while the page is in view, and after each tap. */
export function useHeard(): [Heard, () => Promise<void>] {
  const [heard, setHeard] = useState(NOTHING);
  const look = useCallback(async () => {
    if (!ready) return;
    try {
      const next = await hear();
      hearAgain(next.votes);
      hearBusy(new Map([...next.rooms].map(([id, r]) => [id, { level: r.level, from: nycNow(new Date(r.since)) }])));
      setHeard(next);
    } catch { /* the map works without it */ }
  }, []);
  useEffect(() => {
    let last = Date.now(); look();
    const again = () => { if (!document.hidden && Date.now() - last > EVERY) { last = Date.now(); look(); } };
    const t = setInterval(again, 30_000); document.addEventListener('visibilitychange', again);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', again); };
  }, [look]);
  return [heard, look];
}
