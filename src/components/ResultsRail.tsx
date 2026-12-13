import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import type { SearchResult } from '../lib/search.ts';
import { crowdAt } from '../lib/crowd.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { cuisineLabel } from '../lib/format.ts';
import type { Moment } from '../lib/hours.ts';
import { distanceText, type Spot } from '../lib/near.ts';
import { Price } from './Price.tsx';

export const PAGE = 8;
interface Props {
  now: Moment;
  /** Where the visitor is, when they asked for places nearby. */
  here: Spot | null;
  /** Sits beside the count, e.g. a hide button. */
  action?: ReactNode;
  result: SearchResult; shown: number; hoveredId: string | null; selectedId: string | null;
  onHover(id: string | null): void; onSelect(id: string): void; onMore(): void; onTry(q: string): void;
}

export const countText = (n: number) => (n === 1 ? '1 place' : `${n} places`);

export function ResultsRail({ now, here, action, result, shown, hoveredId, selectedId, onHover, onSelect, onMore, onTry }: Props) {
  const { matches, note } = result;
  const list = useRef<HTMLUListElement>(null);
  const [byPointer, setByPointer] = useState(false);
  // Keep the row in view when it was lit from the map or the keyboard.
  useEffect(() => {
    if (hoveredId && !byPointer) list.current?.querySelector(`[data-id="${hoveredId}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [hoveredId, byPointer]);

  if (!matches.length) {
    return (
      <div className="px-5 pt-4 pb-6">
        <div className="flex items-center justify-between"><p className="font-display text-[19px]">No matches</p>{action}</div>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-dim">Try a dish, a neighborhood or a mood. These work:</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {['dumplings in Chinatown', 'steak', 'brunch uptown'].map((q) => <button key={q} type="button" className="chip" onClick={() => onTry(q)}>{q}</button>)}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-1 text-[13.5px] text-dim">
        <span aria-live="polite">{note ?? (here ? `${countText(matches.length)} nearby, open and not packed` : countText(matches.length))}</span>{action}
      </div>
      <ul ref={list} id="results" role="listbox" aria-label="Results" className="px-2 pb-2" onPointerLeave={() => { setByPointer(false); onHover(null); }}>
        {matches.slice(0, shown).map((p, i) => {
          const crowd = crowdAt(p, now);
          const on = hoveredId === p.id || selectedId === p.id;
          return (
            <motion.li key={p.id} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 38 }} id={`opt-${p.id}`} data-id={p.id} role="option" aria-selected={on}>
              <button
                type="button" onClick={() => onSelect(p.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setByPointer(true); onHover(p.id); } }} onFocus={() => onHover(p.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${on ? 'bg-white/[0.08]' : ''}`}
              >
                <span className="w-4 shrink-0 text-right text-[14px] text-dim tabular-nums">{i + 1}</span>
                <CrowdMark crowd={crowd} height={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[16.5px] leading-snug">{p.name}</span>
                  <span className="block truncate text-[13.5px] text-dim">{here ? `${distanceText(p, here)}, ${cuisineLabel(p).toLowerCase()}` : `${cuisineLabel(p)} in ${p.neighborhood}`}</span>
                </span>
                <span className="shrink-0 text-right text-[13px] leading-snug text-dim"><span className="block font-medium first-letter:uppercase" style={{ color: crowd?.color }}>{crowd?.name ?? 'Closed'}</span><Price level={p.priceLevel} /></span>
              </button>
            </motion.li>
          );
        })}
      </ul>
      {matches.length > shown && (
        <div className="px-5 pb-4"><button type="button" className="chip w-full justify-center" onClick={onMore}>Show {Math.min(PAGE, matches.length - shown)} more</button></div>
      )}
      {here && <p className="px-5 pb-4 text-[12.5px] leading-relaxed text-dim">We never receive or save your location. This page forgets it when you close it.</p>}
    </>
  );
}
