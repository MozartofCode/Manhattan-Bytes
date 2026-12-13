import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, Navigation, Share, X } from 'lucide-react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, CROWD_IS_SAMPLE, bestTime, crowdAt, crowdDay } from '../lib/crowd.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { backup, walkMinutes } from '../lib/near.ts';
import { CrowdDay } from './CrowdDay.tsx';
import { pathFor } from '../lib/links.ts';
import { Price } from './Price.tsx';

interface Props { now: Moment; away: boolean; place: Place; sample: boolean; mobile: boolean; others: Place[]; onClose(): void; onOpen(id: string): void }

/** Enough to decide: how busy it is, whether it's for you, and what to know first. The summary and its evidence are folded away. */
export function PlaceCard({ now, away, place: p, sample, mobile, others, onClose, onOpen }: Props) {
  const crowd = crowdAt(p, now); const today = crowdDay(p, now); const advice = bestTime(today);
  const instead = crowd?.name === 'packed' ? backup(p, others, now) : null;
  const insteadCrowd = instead && crowdAt(instead, now);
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
  const rows = [
    ['Go if', p.goIf], ['Skip if', p.skipIf], ['Order', p.orderThis[0]],
    ['Critics', p.split?.critics], ['Diners', p.split?.diners],
  ].filter((r): r is [string, string] => Boolean(r[1]));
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

        <div className="mt-5 rounded-2xl bg-black/25 px-4 py-3.5">
          <div className="flex items-center gap-4">
          <CrowdMark crowd={crowd} height={44} />
          <div className="leading-snug">
            <p className="text-[19px] font-medium" style={{ color }}><span className="inline-block first-letter:uppercase">{crowd ? crowd.name : 'Closed'}</span> {away ? `at ${clock(now.minute)}` : 'right now'}</p>
            <p className="mt-0.5 text-[14.5px] text-dim">{[!crowd && hours?.text.replace('Closed, opens', 'Opens'), advice].filter(Boolean).join('. ') || hours?.text}</p>
          </div>
          </div>
          {advice && <CrowdDay slots={today} />}
          {instead && insteadCrowd && (
            <button type="button" onClick={() => onOpen(instead.id)} className="group/try -mx-4 mt-3.5 -mb-3.5 flex w-[calc(100%+2rem)] items-center justify-between gap-3 rounded-b-2xl border-t border-line px-4 py-3 text-left transition-colors hover:bg-white/5">
              <span className="min-w-0 leading-snug">
                <span className="block text-[15.5px]"><span className="text-dim">Try </span>{instead.name}<span className="text-dim"> instead</span></span>
                <span className="mt-0.5 block text-[14px] text-dim"><span className="inline-block first-letter:uppercase" style={{ color: insteadCrowd.color }}>{insteadCrowd.name}</span>, {cuisineLabel(instead).toLowerCase()}, {walkMinutes(p, instead)} min walk from here</span>
              </span>
              <ArrowRight aria-hidden size={17} className="shrink-0 text-dim transition-transform group-hover/try:translate-x-0.5" />
            </button>
          )}
        </div>

        {!p.goIf && <p className="mt-5 text-[18px] leading-[1.5] text-pretty">{p.verdict}</p>}
        {sample && !p.researched && <p className="mt-2 text-[13.5px] text-dim">Placeholder summary, not researched yet</p>}
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-[16.5px] leading-[1.4]">
          {rows.map(([label, text]) => <Fragment key={label}><dt className="text-dim">{label}</dt><dd className="text-pretty">{text}</dd></Fragment>)}
        </dl>
        {Boolean(p.goodToKnow?.length) && (
          <ul aria-label="Good to know" className="mt-5 flex flex-wrap gap-2">
            {p.goodToKnow!.map((t) => <li key={t} className="rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[14px] leading-tight">{t}</li>)}
          </ul>
        )}

        <div className="mt-7 flex gap-2">
        <a className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-[15.5px] font-medium text-white transition-[filter] hover:brightness-110" target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}>
          <Navigation aria-hidden size={16} />Get directions
        </a>
        <button type="button" onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-[15px] transition-colors hover:bg-white/10">
          {copied ? <><Check aria-hidden size={16} />Copied</> : <><Share aria-hidden size={16} />Share</>}
        </button>
        </div>
        {crowd && advice && hours && <p className="mt-3 text-center text-[14px] text-dim">{hours.text}</p>}

        <details key={p.id} className="group mt-5 border-t border-line pt-4 text-[14px] text-dim">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-md hover:text-text [&::-webkit-details-marker]:hidden">{p.researched ? `What people say, from ${p.sources.length} sources` : 'About this page'}<ChevronDown aria-hidden size={17} className="transition-transform group-open:rotate-180" /></summary>
          {p.goIf && <p className="mt-3 text-[16px] leading-[1.5] text-pretty text-text">{p.verdict}</p>}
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
