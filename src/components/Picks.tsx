import type { ReactNode } from 'react';
import { crowdAt } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import type { Moment } from '../lib/hours.ts';
import { occasionAt, type Pick } from '../lib/picks.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { Drift } from './Drift.tsx';
import { Price } from './Price.tsx';

interface Props {
  picks: Pick[]; now: Moment; away: boolean; mobile: boolean; still: boolean; hoveredId: string | null; selectedId: string | null;
  action?: ReactNode; onHover(id: string | null): void; onSelect(id: string): void;
}

/** The answer before the question: places worth going to right now, sliding slowly by. */
export function Picks({ picks, now, away, mobile, still, hoveredId, selectedId, action, onHover, onSelect }: Props) {
  const title = `Good for ${occasionAt(now).name}${away ? '' : ' now'}`; // the clock already shows any other time
  if (mobile) return (
    <section aria-label={title}>
      <h2 className="font-display text-[17px] leading-tight">{title}</h2>
      <Drift still={still} lead={20} className="-mx-5 mt-2.5">
        {(copy) => picks.map(({ why, place: p }) => { const crowd = crowdAt(p, now); return (
          <button key={p.id} type="button" tabIndex={copy ? -1 : undefined} onClick={() => onSelect(p.id)} className="mr-2 w-[min(214px,62vw)] shrink-0 rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.1] active:bg-white/[0.12]">
            <span className="flex justify-between gap-2 text-[12.5px] leading-tight text-dim"><span>{why}</span><span className="inline-block font-medium first-letter:uppercase" style={{ color: crowd?.color }}>{crowd?.name}</span></span>
            <span className="mt-1 block truncate font-display text-[16.5px] leading-snug">{p.name}</span>
            <span className="block truncate text-[13px] leading-snug text-dim">{cuisineLabel(p)} in {p.neighborhood}</span>
          </button>
        ); })}
      </Drift>
    </section>
  );
  return (
    <section aria-label={title} className="pb-2">
      <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-1.5"><h2 className="font-display text-[18px] leading-tight">{title}</h2>{action}</div>
      <div onPointerLeave={() => onHover(null)}>
        <Drift down still={still} className="h-[272px] px-2 [mask-image:linear-gradient(transparent,#000_14px,#000_calc(100%-36px),transparent)]">
          {(copy) => picks.map(({ why, place: p }) => { const crowd = crowdAt(p, now); const on = hoveredId === p.id || selectedId === p.id; return (
            <button key={p.id} type="button" tabIndex={copy ? -1 : undefined} onClick={() => onSelect(p.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(p.id); }} onFocus={() => onHover(p.id)}
              className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-left transition-colors ${on ? 'bg-white/[0.08]' : ''}`}>
              <CrowdMark crowd={crowd} height={42} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] leading-tight text-dim">{why}</span>
                <span className="block truncate font-display text-[17.5px] leading-snug">{p.name}</span>
                <span className="block truncate text-[13.5px] leading-snug text-dim">{cuisineLabel(p)} in {p.neighborhood}</span>
              </span>
              <span className="shrink-0 text-right text-[13px] leading-snug text-dim"><span className="block font-medium first-letter:uppercase" style={{ color: crowd?.color }}>{crowd?.name}</span><Price level={p.priceLevel} /></span>
            </button>
          ); })}
        </Drift>
      </div>
    </section>
  );
}
