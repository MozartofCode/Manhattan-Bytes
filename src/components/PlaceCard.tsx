import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, Navigation, Share, X } from 'lucide-react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, CROWD_IS_SAMPLE, crowdAt, crowdOutlook } from '../lib/crowd.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { pathFor } from '../lib/links.ts';
import { Price } from './Price.tsx';

interface Props { now: Moment; away: boolean; place: Place; sample: boolean; mobile: boolean; onClose(): void }

/** Enough to decide: how busy it is, then what people say. The evidence is folded away. */
export function PlaceCard({ now, away, place: p, sample, mobile, onClose }: Props) {
  const crowd = crowdAt(p, now); const outlook = crowdOutlook(p, now);
  const color = crowd?.color ?? CLOSED_COLOR;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 }); }, [p.id]);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setCopied(false); }, [p.id]);
  const share = async () => {
    const url = location.origin + pathFor(p.id);
    // Phones get their own share sheet; computers get the link copied.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: p.name, url }); } catch { /* they changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt('Copy this link', url); }
  };
  const hours = openStatus(p.openingHours, now);
  return (
    <article ref={ref} tabIndex={-1} aria-label={p.name} className="scroll-quiet relative h-full overflow-y-auto overscroll-contain outline-none">
      {/* The place's own light, falling on its card. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-44" style={{ background: `radial-gradient(120% 100% at 18% -20%, ${color}4d, transparent 70%)`, ...(mobile && { maskImage: 'linear-gradient(transparent, #000 56px)' }) }} />
      <div className="relative p-6">
        {mobile && <button type="button" className="icon-btn -mt-3 -ml-3" onClick={onClose} aria-label="Back to results"><ChevronLeft size={22} /></button>}
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[30px] leading-[1.12] tracking-[-0.01em] text-balance">{p.name}</h2>
          {!mobile && <button type="button" className="icon-btn -mt-1 -mr-2 shrink-0" onClick={onClose} aria-label="Close"><X size={19} /></button>}
        </div>
        <p className="mt-2 flex items-baseline justify-between gap-3 text-[15px] text-dim"><span>{cuisineLabel(p)} in {p.neighborhood}</span><Price level={p.priceLevel} /></p>

        <div className="mt-5 flex items-center gap-4 rounded-2xl bg-black/25 px-4 py-3.5">
          <CrowdMark crowd={crowd} height={44} />
          <div className="leading-snug">
            <p className="text-[19px] font-medium" style={{ color }}><span className="inline-block first-letter:uppercase">{crowd ? crowd.name : 'Closed'}</span> {away ? `at ${clock(now.minute)}` : 'right now'}</p>
            <p className="mt-0.5 text-[14.5px] text-dim">{crowd ? outlook ?? hours?.text : hours?.text.replace('Closed, opens', 'Opens')}</p>
          </div>
        </div>

        <p className="mt-5 text-[18px] leading-[1.5] text-pretty">{p.verdict}</p>
        {sample && !p.researched && <p className="mt-2 text-[13.5px] text-dim">Placeholder summary, not researched yet</p>}
        {p.orderThis[0] && <p className="mt-4 text-[16px] leading-snug"><span className="text-dim">Order </span>{p.orderThis[0]}</p>}

        <div className="mt-7 flex gap-2">
        <a className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-[15.5px] font-medium text-white transition-[filter] hover:brightness-110" target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}>
          <Navigation aria-hidden size={16} />Get directions
        </a>
        <button type="button" onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-[15px] transition-colors hover:bg-white/10">
          {copied ? <><Check aria-hidden size={16} />Copied</> : <><Share aria-hidden size={16} />Share</>}
        </button>
        </div>
        {crowd && outlook && hours && <p className="mt-3 text-center text-[14px] text-dim">{hours.text}</p>}

        <details key={p.id} className="group mt-5 border-t border-line pt-4 text-[14px] text-dim">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-md hover:text-text [&::-webkit-details-marker]:hidden">{p.researched ? `Based on ${p.sources.length} sources` : 'About this page'}<ChevronDown aria-hidden size={17} className="transition-transform group-open:rotate-180" /></summary>
          {p.researched && <ul className="mt-2">
            {p.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="group/link block rounded-md py-2 leading-snug">
                <span className="flex items-center gap-1 text-[14.5px] text-text group-hover/link:underline">{s.publisher}<ArrowUpRight aria-hidden size={13} className="text-dim" /></span>
                <span className="text-[13px]">{s.title}</span>
              </a></li>
            ))}
          </ul>}
          <p className="mt-3 text-[13px] leading-relaxed">{p.researched && `Read on ${new Date(`${p.lastResearchedAt}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Prices and menus change. `}{CROWD_IS_SAMPLE && 'Crowd levels are simulated. '}Hours come from public listings, so call before you go.</p>
        </details>
      </div>
    </article>
  );
}
