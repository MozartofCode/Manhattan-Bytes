import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, Globe, Navigation, Phone, Share, X } from 'lucide-react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, CROWD_IS_SAMPLE, LEVELS, bestTime, crowdAt, crowdDay, type Slot } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { backup, distanceText, walkMinutes, type Spot } from '../lib/near.ts';
import { EXAMPLE, asReports, exampleAnswers, load, save, tally, type Mine } from '../lib/reports.ts';
import { BeenHere } from './BeenHere.tsx';
import { CrowdDay } from './CrowdDay.tsx';
import { pathFor } from '../lib/links.ts';
import { Price } from './Price.tsx';

interface Props { now: Moment; /** The real time, whatever the time slider says. */ live: Moment; away: boolean; here: Spot | null; place: Place; mobile: boolean; others: Place[]; onClose(): void; onOpen(id: string): void }

const ACTION = 'flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[12.5px] leading-none transition-[filter,background-color]';
const QUIET = `${ACTION} bg-white/[0.07] hover:bg-white/[0.13]`;
/** "Filetti pie (cherry tomatoes, buffalo mozzarella)" is too long to order out loud. */
const dish = (s: string) => s.replace(/\s*\(.*\)/, '');

/** One glance, one decision: can I get in, is it for me, how do I go. The evidence is folded away. */
export function PlaceCard({ now, live, away, here, place: p, mobile, others, onClose, onOpen }: Props) {
  const crowd = crowdAt(p, now); const today = crowdDay(p, now);
  const instead = crowd?.name === 'packed' ? backup(p, others, now) : null;
  const insteadCrowd = instead && crowdAt(instead, now);
  const hours = openStatus(p.openingHours, now);
  const ref = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [peek, setPeek] = useState<Slot | null>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 }); setCopied(false); setPeek(null); }, [p.id]);
  const [mine, setMine] = useState<Mine>(() => load(p.id));
  const [saved, setSaved] = useState(true);
  useEffect(() => { setMine(load(p.id)); }, [p.id]);
  const answer = (m: Mine) => { setMine(m); setSaved(save(p.id, m)); };
  const liveCrowd = crowdAt(p, live);
  const said = tally([...asReports(mine), ...(EXAMPLE ? exampleAnswers(p.id, liveCrowd) : [])], Date.now());
  const shown = peek ? peek.crowd : crowd; const color = shown?.color ?? CLOSED_COLOR;
  const when = peek && !peek.now ? `at ${clock(peek.minute)}` : away ? `at ${clock(now.minute)}` : 'now';

  const share = async () => {
    const url = location.origin + pathFor(p.id);
    // Phones get their own share sheet; computers get the link copied.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: p.name, url }); } catch { /* they changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt('Copy this link', url); }
  };
  const line = (label: string, text: ReactNode) => <p className="text-pretty"><span className="text-dim">{label} </span>{text}</p>;
  return (
    <article ref={ref} tabIndex={-1} aria-label={p.name} className="scroll-quiet relative h-full overflow-y-auto overscroll-contain outline-none">
      {/* The place's own light, falling on its card. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-36" style={{ background: `radial-gradient(120% 100% at 18% -20%, ${crowd?.color ?? CLOSED_COLOR}40, transparent 70%)`, ...(mobile && { maskImage: 'linear-gradient(transparent, #000 56px)' }) }} />
      <div className={`relative px-5 pb-1 ${mobile ? 'pt-0' : 'pt-4'}`}>
        <div className="flex items-start gap-1">
          {mobile && <button type="button" className="icon-btn -mt-1.5 -ml-3 shrink-0" onClick={onClose} aria-label="Back to results"><ChevronLeft size={22} /></button>}
          <h2 className="min-w-0 flex-1 font-display text-[25px] leading-[1.15] tracking-[-0.01em] text-balance">{p.name}</h2>
          {!mobile && <button type="button" className="icon-btn -mt-1 -mr-2 shrink-0" onClick={onClose} aria-label="Close"><X size={19} /></button>}
        </div>
        <p className="mt-1 flex items-baseline justify-between gap-3 text-[14.5px] leading-snug text-dim"><span>{cuisineLabel(p)} in {p.neighborhood}</span><Price level={p.priceLevel} /></p>

        <div className="mt-3 rounded-2xl bg-black/25">
          <div className="flex items-center justify-between gap-4 px-3.5 py-3">
            <div className="min-w-0 leading-snug">
              <p className="text-[17.5px] font-medium whitespace-nowrap tabular-nums" style={{ color }}><span className="inline-block first-letter:uppercase">{shown ? shown.name : 'Closed'}</span> {when}</p>
              <p className="mt-0.5 text-[14px] text-dim">{crowd ? bestTime(today) ?? hours?.text : hours?.text.replace('Closed, opens', 'Opens')}</p>
            </div>
            {today.some((s) => !s.past && s.crowd) && <CrowdDay slots={today} peek={peek} onPeek={setPeek} />}
          </div>
          {said.live && !away && (
            <p className="border-t border-line px-3.5 py-2 text-[14px] leading-snug text-dim"><span style={{ color: LEVELS.find((l) => l.name === said.live!.level)!.color }}><span className="inline-block first-letter:uppercase">{said.live.level}</span></span>, say {said.live.people} people there {said.live.minutes < 1 ? 'just now' : `${said.live.minutes} min ago`}</p>
          )}
          {instead && insteadCrowd && (
            <button type="button" onClick={() => onOpen(instead.id)} className="group/try flex min-h-11 w-full items-center justify-between gap-3 rounded-b-2xl border-t border-line px-3.5 py-2 text-left text-[14px] leading-snug transition-colors hover:bg-white/5">
              <span className="min-w-0"><span className="text-dim">Try </span><span className="text-[15px]">{instead.name}</span><span className="text-dim">, <span style={{ color: insteadCrowd.color }}>{insteadCrowd.name}</span>, {walkMinutes(p, instead)} min away</span></span>
              <ArrowRight aria-hidden size={16} className="shrink-0 text-dim transition-transform group-hover/try:translate-x-0.5" />
            </button>
          )}
        </div>

        <div className="mt-3.5 space-y-1.5 text-[15px] leading-[1.38]">
          {p.goIf ? line('Go if', p.goIf) : <p>{p.verdict}</p>}
          {p.skipIf && line('Skip if', p.skipIf)}
          {p.orderThis[0] && line('Order', p.orderThis.slice(0, 2).map(dish).join(' or '))}
        </div>
        {Boolean(p.goodToKnow?.length) && (
          <ul aria-label="Good to know" className="mt-3 flex flex-wrap gap-1.5">
            {p.goodToKnow!.map((t) => <li key={t} className="rounded-lg bg-white/[0.07] px-2 py-1 text-[13px] leading-tight">{t}</li>)}
          </ul>
        )}

        <div className="mt-4 flex gap-2">
          <a className={`${ACTION} !flex-[1.35] bg-accent font-medium text-white hover:brightness-110`} target="_blank" rel="noreferrer" aria-label={`Directions to ${p.name}`}
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}>
            <Navigation aria-hidden size={17} />{here ? distanceText(p, here) : 'Directions'}
          </a>
          {p.website && <a className={QUIET} href={p.website} target="_blank" rel="noreferrer" aria-label={`${p.name} website`}><Globe aria-hidden size={17} />Website</a>}
          {mobile && p.phone && <a className={QUIET} href={`tel:${p.phone}`} aria-label={`Call ${p.name}`} title={p.phone.replace(/^\+1(...)(...)/, '($1) $2-')}><Phone aria-hidden size={17} />Call</a>}
          <button type="button" className={QUIET} onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`}>{copied ? <><Check aria-hidden size={17} />Copied</> : <><Share aria-hidden size={17} />Share</>}</button>
        </div>

        <BeenHere mine={mine} tally={said} open={openStatus(p.openingHours, live)?.open !== false} saved={saved} onChange={answer} />

        <details key={p.id} className="group mt-1 text-[14px] text-dim">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-md hover:text-text [&::-webkit-details-marker]:hidden">{p.researched ? 'What people say' : 'About this page'}<ChevronDown aria-hidden size={17} className="transition-transform group-open:rotate-180" /></summary>
          <div className="pb-3">
            {p.goIf && <p className="text-[15px] leading-[1.5] text-pretty text-text">{p.verdict}</p>}
            {p.split && <div className="mt-3 space-y-1 text-[15px] leading-[1.4] text-text">{line('Critics', p.split.critics)}{line('Diners', p.split.diners)}</div>}
            {p.researched && <ul className="mt-3 flex flex-wrap gap-x-4">
              {p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" title={s.title} className="flex min-h-9 items-center gap-1 rounded-md hover:text-text hover:underline">{s.publisher}<ArrowUpRight aria-hidden size={13} /></a></li>)}
            </ul>}
            <p className="mt-2 text-[12.5px] leading-relaxed">{CROWD_IS_SAMPLE && 'Crowd levels are simulated. '}Hours and prices can change.</p>
          </div>
        </details>
      </div>
    </article>
  );
}
