import { Fragment, useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Clock, Globe, Navigation, Phone, Share, X } from 'lucide-react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, CROWD_IS_SAMPLE, bestTime, crowdAt, crowdDay, type Slot } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { backup, distanceText, type Spot } from '../lib/near.ts';
import { EXAMPLE, asReports, exampleAnswers, load, save, tally, type Mine } from '../lib/reports.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { BeenHere } from './BeenHere.tsx';
import { DayCurve } from './DayCurve.tsx';
import { dishIcon, noteIcon } from '../lib/pictures.tsx';
import { pathFor } from '../lib/links.ts';

interface Props {
  now: Moment;
  /** The real time, whatever the time slider says. */
  live: Moment;
  away: boolean; here: Spot | null; place: Place; mobile: boolean; others: Place[];
  onClose(): void; onOpen(id: string): void;
}

const ROUND = 'grid size-12 shrink-0 place-items-center rounded-full bg-white/[0.08] text-text transition-colors hover:bg-white/[0.16]';
/** "the Filetti pie (cherry tomatoes, buffalo mozzarella)" is too long to order out loud. */
const dish = (s: string) => { const t = s.replace(/\s*\(.*\)/, '').replace(/^(the|an?) /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };

/**
 * Three questions, each with its own kind of picture: is it busy (the day as a line), what
 * do I get (dishes on plates), is it any good (what people love beside the catch, and your
 * own tap). Crowd is the only color. Something new joins one of the three; it doesn't get a row.
 */
export function PlaceCard({ now, live, away, here, place: p, mobile, others, onClose, onOpen }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [peek, setPeek] = useState<Slot | null>(null);
  const [mine, setMine] = useState<Mine>(() => load(p.id));
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 });
    setCopied(false); setPeek(null); setMine(load(p.id));
  }, [p.id]);

  const crowd = crowdAt(p, now); const today = crowdDay(p, now);
  const hours = openStatus(p.openingHours, now);
  const instead = crowd?.name === 'packed' ? backup(p, others, now) : null;
  const insteadCrowd = instead && crowdAt(instead, now);
  const shown = peek ? peek.crowd : crowd; const color = shown?.color ?? CLOSED_COLOR;
  const when = peek && !peek.now ? `at ${clock(peek.minute)}` : away ? `at ${clock(now.minute)}` : 'now';
  const advice = (crowd ? bestTime(today) ?? hours?.text : hours?.text.replace('Closed, opens', 'Opens'))?.replace(/ (?=[ap]m\b)/g, '\u00a0'); // "9:30 pm" stays on one line
  const sources = [...new Map(p.sources.map((x) => [x.publisher, x])).values()];

  const answer = (m: Mine) => { setMine(m); setSaved(save(p.id, m)); };
  const said = tally([...asReports(mine), ...(EXAMPLE ? exampleAnswers(p.id, crowdAt(p, live)) : [])], Date.now());
  const share = async () => {
    const url = location.origin + pathFor(p.id);
    // Phones get their own share sheet; computers get the link copied.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: p.name, url }); } catch { /* they changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt('Copy this link', url); }
  };

  return (
    <article aria-label={p.name} className="flex h-full min-h-0 flex-col">
      <div ref={ref} tabIndex={-1} className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none">
        {/* Is it busy? The place, its crowd and its hours are one picture. */}
        <header className="relative transition-colors duration-500" style={{ background: `linear-gradient(to top, color-mix(in srgb, ${color} ${shown ? 8 : 4}%, transparent), transparent 80%)` }}>
          <div className={`px-5 ${mobile ? 'pt-0.5' : 'pt-4'}`}>
            <div className="flex items-start gap-2">
              <h2 className="min-w-0 flex-1 font-display text-[28px] leading-[1.12] tracking-[-0.015em] text-balance">{p.name}</h2>
              <button type="button" className="icon-btn -mt-0.5 -mr-2.5 -mb-2 shrink-0" onClick={onClose} aria-label="Close"><X size={19} /></button>
            </div>
            {/* Where it is on the left, what to do about the crowd on the right. Too narrow for both, and the right half moves down as one. */}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 text-[14px] leading-tight">
              <p className="text-dim">{cuisineLabel(p)} in {p.neighborhood}, <span role="img" aria-label={`price ${p.priceLevel} of 4`}>{'$'.repeat(p.priceLevel)}</span>{here && `, ${distanceText(p, here)}`}</p>
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                {advice && <p className="flex items-center gap-1.5"><Clock aria-hidden size={15} strokeWidth={1.8} className="shrink-0 text-dim" />{advice}</p>}
                {instead && (
                  <button type="button" onClick={() => onOpen(instead.id)} className="flex h-8 max-w-full min-w-0 items-center gap-2 rounded-full bg-white/[0.09] pr-2 pl-3 transition-colors hover:bg-white/[0.17]">
                    <CrowdMark height={15} crowd={insteadCrowd} /><span className="truncate">Try {instead.name}</span><ChevronRight aria-hidden size={15} className="-ml-0.5 shrink-0 text-dim" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-3.5 pb-3 text-[20px] leading-tight font-medium tabular-nums transition-colors" style={{ color }}><span className="inline-block first-letter:uppercase">{shown ? shown.name : 'Closed'}</span> {when}</p>
          </div>
          {today.some((s) => !s.past && s.crowd) && <DayCurve slots={today} level={crowd?.level ?? null} minute={now.minute + (now.minute < 300 ? 1440 : 0)} color={color} peek={peek} onPeek={setPeek} />}
        </header>

        <div className="space-y-[18px] px-5 pt-4 pb-3.5">
          <div>
            <p className="text-[16.5px] leading-[1.4] text-pretty">{p.line ? `${p.line}.` : p.verdict}</p>
            {(p.goodToKnow?.length ?? 0) > 0 && (
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] leading-tight text-dim">
                {p.goodToKnow!.map((n) => { const Icon = noteIcon(n); return <li key={n} className="flex items-center gap-1.5"><Icon aria-hidden size={15} strokeWidth={1.7} className="shrink-0" />{n}</li>; })}
              </ul>
            )}
          </div>

          {/* What do I get? */}
          {p.orderThis.length > 0 && (
            <ul aria-label="What to order" className="grid grid-cols-2 gap-x-4">
              {p.orderThis.slice(0, 2).map((d) => { const Icon = dishIcon(d); return (
                <li key={d} className="flex items-center gap-3">
                  <span aria-hidden className="plate"><Icon size={26} strokeWidth={1.5} /></span>
                  <span className="min-w-0 text-[14px] leading-[1.25] text-balance">{dish(d)}</span>
                </li>
              ); })}
            </ul>
          )}

          {/* Is it any good? */}
          {p.love && p.but && (
            <dl className="grid grid-cols-2 gap-x-4 text-[14px] leading-[1.35]">
              <div><dt className="text-[13.5px] text-dim">People love</dt><dd className="mt-0.5 text-pretty">{p.love}</dd></div>
              <div><dt className="text-[13.5px] text-dim">The catch</dt><dd className="mt-0.5 text-pretty">{p.but}</dd></div>
            </dl>
          )}
          <BeenHere mine={mine} tally={said} open={openStatus(p.openingHours, live)?.open !== false} saved={saved} onChange={answer} />
          <p className="!mt-2 text-[12px] leading-normal text-dim">{p.researched && <>From {sources.map((s, i) => <Fragment key={s.url}>{i > 0 && ', '}<a className="transition-colors hover:text-text hover:underline" href={s.url} target="_blank" rel="noreferrer" title={s.title}>{s.publisher}</a></Fragment>)}. </>}{CROWD_IS_SAMPLE && 'Crowd levels are simulated.'}</p>
        </div>
      </div>

      <footer className="flex shrink-0 gap-2 border-t border-line px-5 py-3">
        <a className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-text text-[15px] font-medium text-ink transition-opacity hover:opacity-90" target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}><Navigation aria-hidden size={16} />Directions</a>
        {p.website && <a className={ROUND} href={p.website} target="_blank" rel="noreferrer" aria-label={`${p.name} website`} title="Website"><Globe size={19} strokeWidth={1.7} /></a>}
        {p.phone && <a className={ROUND} href={`tel:${p.phone}`} aria-label={`Call ${p.name}`} title={p.phone.replace(/^\+1(...)(...)/, '($1) $2-')}><Phone size={18} strokeWidth={1.7} /></a>}
        <button type="button" className={ROUND} onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`} title={copied ? 'Link copied' : 'Share'}>{copied ? <Check size={19} /> : <Share size={18} strokeWidth={1.7} />}</button>
      </footer>
    </article>
  );
}
