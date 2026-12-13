import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { crowdAt } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import type { Moment } from '../lib/hours.ts';
import { occasionAt, type Pick } from '../lib/picks.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { Price } from './Price.tsx';

interface Props {
  picks: Pick[]; now: Moment; away: boolean; mobile: boolean; hoveredId: string | null; selectedId: string | null;
  action?: ReactNode; onHover(id: string | null): void; onSelect(id: string): void; onOthers(): void;
}

/** The answer before the question: three places worth going to right now. */
export function Picks({ picks, now, away, mobile, hoveredId, selectedId, action, onHover, onSelect, onOthers }: Props) {
  const title = `Good for ${occasionAt(now).name}${away ? '' : ' now'}`; // the clock already shows any other time
  const others = <button type="button" onClick={onOthers} className={`flex items-center gap-1.5 rounded-lg text-[13.5px] text-dim transition-colors hover:text-text ${mobile ? '-my-3 min-h-11 px-1' : 'min-h-9 px-2'}`}><RefreshCw aria-hidden size={14} />Show others</button>;
  if (mobile) return (
    <section aria-label={title}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-display text-[17px] leading-tight">{title}</h2>{others}</div>
      <ul className="scroll-none -mx-5 mt-2.5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5">
        {picks.map(({ why, place: p }) => { const crowd = crowdAt(p, now); return (
          <li key={p.id} className="w-[min(214px,62vw)] shrink-0 snap-start">
            <button type="button" onClick={() => onSelect(p.id)} className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-left active:bg-white/[0.12]">
              <span className="flex justify-between gap-2 text-[12.5px] leading-tight text-dim"><span>{why}</span><span className="inline-block font-medium first-letter:uppercase" style={{ color: crowd?.color }}>{crowd?.name}</span></span>
              <span className="mt-1 block truncate font-display text-[16.5px] leading-snug">{p.name}</span>
              <span className="block truncate text-[13px] leading-snug text-dim">{cuisineLabel(p)} in {p.neighborhood}</span>
            </button>
          </li>
        ); })}
      </ul>
    </section>
  );
  return (
    <section aria-label={title} className="pb-2">
      <div className="flex items-center justify-between gap-2 px-5 pt-3"><h2 className="font-display text-[18px] leading-tight">{title}</h2>{action}</div>
      <ul className="mt-1.5 px-2" onPointerLeave={() => onHover(null)}>
        {picks.map(({ why, place: p }) => { const crowd = crowdAt(p, now); const on = hoveredId === p.id || selectedId === p.id; return (
          <li key={p.id}>
            <button type="button" onClick={() => onSelect(p.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(p.id); }} onFocus={() => onHover(p.id)}
              className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-left transition-colors ${on ? 'bg-white/[0.08]' : ''}`}>
              <CrowdMark crowd={crowd} height={42} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] leading-tight text-dim">{why}</span>
                <span className="block truncate font-display text-[17.5px] leading-snug">{p.name}</span>
                <span className="block truncate text-[13.5px] leading-snug text-dim">{cuisineLabel(p)} in {p.neighborhood}</span>
              </span>
              <span className="shrink-0 text-right text-[13px] leading-snug text-dim"><span className="block font-medium first-letter:uppercase" style={{ color: crowd?.color }}>{crowd?.name}</span><Price level={p.priceLevel} /></span>
            </button>
          </li>
        ); })}
      </ul>
      <div className="px-3">{others}</div>
    </section>
  );
}
