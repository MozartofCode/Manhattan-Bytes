import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Share, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, CROWD_IS_SAMPLE, bestTime, crowdAt, crowdDay, type Slot } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { backup, distanceText, type Spot } from '../lib/near.ts';
import { EXAMPLE, asReports, exampleAnswers, load, save, tally, type Mine } from '../lib/reports.ts';
import { BeenHere } from './BeenHere.tsx';
import { DayCurve } from './DayCurve.tsx';
import { pathFor } from '../lib/links.ts';

interface Props {
  now: Moment;
  /** The real time, whatever the time slider says. */
  live: Moment;
  away: boolean; here: Spot | null; place: Place; mobile: boolean; others: Place[];
  onClose(): void; onOpen(id: string): void;
  /** They asked for the details, which may need more room. */
  onMore(): void;
}

const LINK = 'underline decoration-white/25 underline-offset-[3px] transition-colors hover:decoration-white/70';
/** "Filetti pie (cherry tomatoes, buffalo mozzarella)" is too long to order out loud. */
const dish = (s: string) => s.replace(/\s*\(.*\)/, '');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/**
 * One name, one sentence, one picture, one button. The crowd is the only color here.
 * Anything else a place has to say waits behind "More": adding to the first view means
 * taking something out of it.
 */
export function PlaceCard({ now, live, away, here, place: p, mobile, others, onClose, onOpen, onMore }: Props) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [peek, setPeek] = useState<Slot | null>(null);
  const [more, setMore] = useState(false);
  const [mine, setMine] = useState<Mine>(() => load(p.id));
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 });
    setCopied(false); setPeek(null); setMore(false); setMine(load(p.id));
  }, [p.id]);

  const crowd = crowdAt(p, now); const today = crowdDay(p, now);
  const hours = openStatus(p.openingHours, now);
  const instead = crowd?.name === 'packed' ? backup(p, others, now) : null;
  const shown = peek ? peek.crowd : crowd; const color = shown?.color ?? CLOSED_COLOR;
  const when = peek && !peek.now ? `at ${clock(peek.minute)}` : away ? `at ${clock(now.minute)}` : 'now';
  const advice = crowd ? bestTime(today) ?? hours?.text : hours?.text.replace('Closed, opens', 'Opens');
  const [first, ...rest] = p.goodToKnow ?? [];

  const answer = (m: Mine) => { setMine(m); setSaved(save(p.id, m)); };
  const said = tally([...asReports(mine), ...(EXAMPLE ? exampleAnswers(p.id, crowdAt(p, live)) : [])], Date.now());
  const share = async () => {
    const url = location.origin + pathFor(p.id);
    // Phones get their own share sheet; computers get the link copied.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: p.name, url }); } catch { /* they changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt('Copy this link', url); }
  };

  const facts = ([
    ['Order', p.orderThis.length > 0 && cap(p.orderThis.slice(0, 2).map(dish).join(' or '))],
    ['Skip if', p.skipIf && cap(p.skipIf)],
    ['Know', rest.length > 0 && rest.join('. ')],
    ['Hours', crowd && hours?.text],
    ['Website', p.website && <a className={LINK} href={p.website} target="_blank" rel="noreferrer">{host(p.website)}</a>],
    ['Phone', p.phone && <a className={LINK} href={`tel:${p.phone}`}>{p.phone.replace(/^\+1(...)(...)/, '($1) $2-')}</a>],
  ] as [string, ReactNode][]).filter(([, v]) => v);

  return (
    <article ref={ref} tabIndex={-1} aria-label={p.name} className="scroll-quiet h-full overflow-y-auto overscroll-contain outline-none">
      <div className={`px-6 ${mobile ? 'pt-1' : 'pt-5'}`}>
        <div className="flex items-start gap-1">
          <h2 className="min-w-0 flex-1 font-display text-[29px] leading-[1.15] tracking-[-0.015em] text-balance">{p.name}</h2>
          <button type="button" className="icon-btn -mt-0.5 shrink-0" onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`} title={copied ? 'Link copied' : 'Share'}>{copied ? <Check size={18} /> : <Share size={17} />}</button>
          <button type="button" className="icon-btn -mt-0.5 -mr-3 shrink-0" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <p className="mt-1 text-[14.5px] text-dim">{cuisineLabel(p)} in {p.neighborhood}, <span role="img" aria-label={`price ${p.priceLevel} of 4`}>{'$'.repeat(p.priceLevel)}</span>{here && `, ${distanceText(p, here)}`}</p>

        <p className="mt-5 text-[18px] leading-[1.45] text-pretty">{p.line ? `${p.line}.` : p.verdict}{first && <span className="text-dim"> {first}.</span>}</p>

        <p className="mt-6 text-[21px] leading-tight font-medium tabular-nums transition-colors" style={{ color }}><span className="inline-block first-letter:uppercase">{shown ? shown.name : 'Closed'}</span> {when}</p>
        <p className="mt-1 text-[14.5px] leading-snug text-dim">{advice}{instead && <>{/^Go/.test(advice ?? '') ? ', or try ' : '. Try '}<button type="button" onClick={() => onOpen(instead.id)} className={`text-text ${LINK}`}>{instead.name}</button></>}</p>
      </div>

      {today.some((s) => !s.past && s.crowd)
        ? <div className="mt-3"><DayCurve slots={today} level={crowd?.level ?? null} minute={now.minute + (now.minute < 300 ? 1440 : 0)} color={color} peek={peek} onPeek={setPeek} /></div>
        : null}

      <div className="px-6 pt-6 pb-2">
        <a className="flex h-12 items-center justify-center rounded-full bg-text text-[15.5px] font-medium text-ink transition-opacity hover:opacity-90" target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}>Get directions</a>
        <button type="button" aria-expanded={more} aria-controls="more" onClick={() => { if (!more) onMore(); setMore(!more); }} className="mx-auto mt-1 flex h-11 items-center gap-1.5 px-4 text-[14.5px] text-dim transition-colors hover:text-text">
          {more ? 'Less' : 'More'}<ChevronDown aria-hidden size={15} className={`transition-transform ${more ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {more && (
          <motion.div key={p.id} id="more" className="overflow-hidden" initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 40 }}>
            <div className="px-6 pt-2 pb-6">
              {p.line && <p className="text-[15.5px] leading-[1.55] text-pretty">{p.verdict}</p>}
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[14.5px] leading-[1.4]">
                {facts.map(([k, v]) => <Fragment key={k}><dt className="text-dim">{k}</dt><dd className="min-w-0 text-pretty">{v}</dd></Fragment>)}
              </dl>
              <BeenHere mine={mine} tally={said} open={openStatus(p.openingHours, live)?.open !== false} saved={saved} onChange={answer} />
              {p.researched && <p className="mt-4 text-[13px] leading-relaxed text-dim">From {p.sources.map((s, i) => <Fragment key={s.url}>{i > 0 && ', '}<a className={LINK} href={s.url} target="_blank" rel="noreferrer" title={s.title}>{s.publisher}</a></Fragment>)}. {CROWD_IS_SAMPLE && 'Crowd levels are simulated.'}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
