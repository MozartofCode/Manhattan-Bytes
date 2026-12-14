import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Globe, MessagesSquare, Navigation, Phone, Share, X } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import type { Place } from '../lib/types.ts';
import { CLOSED_COLOR, crowdAt, crowdDay, packedSpell, spellText, type Slot } from '../lib/crowd.ts';
import { cuisineLabel } from '../lib/format.ts';
import { clock, openStatus, type Moment } from '../lib/hours.ts';
import { backup, distanceText, type Spot } from '../lib/near.ts';
import { EXAMPLE, asReports, exampleAnswers, load, save, tally, type Mine } from '../lib/reports.ts';
import { CrowdMark } from './CrowdKey.tsx';
import { BeenHere } from './BeenHere.tsx';
import { DayCurve } from './DayCurve.tsx';
import { Reviews } from './Reviews.tsx';
import { dishIcon, noteIcon } from '../lib/pictures.tsx';
import { pathFor } from '../lib/links.ts';

interface Props {
  now: Moment;
  /** The real time, whatever the time slider says. */
  live: Moment;
  away: boolean; here: Spot | null; place: Place; mobile: boolean; others: Place[];
  onClose(): void; onOpen(id: string): void; onFit?(height: number): void;
}

const ROUND = 'grid size-12 @max-[360px]:size-11 shrink-0 place-items-center rounded-full bg-white/[0.08] text-text transition-colors hover:bg-white/[0.16]';
/** Reviews need more height than a short card has, but leave the title at the top of the screen alone. */
const READING = 610;
/** Two equal main buttons; their icons only show where there's room beside the round ones. */
const MAIN = 'flex h-12 @max-[360px]:h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full text-[14.5px] font-medium transition-colors';
/** "9:30 pm" stays on one line. */
const keep = (s: string) => s.replace(/ (?=[ap]m\b)/g, '\u00a0');
/** "the Filetti pie (cherry tomatoes, buffalo mozzarella)" is too long to order out loud. */
const dish = (s: string) => { const t = s.replace(/\s*\(.*\)/, '').replace(/^(the|an?) /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };

/**
 * Three questions, each with its own kind of picture: is it busy (the day as a line), what
 * do I get (dishes on plates), is it any good (what people love beside the catch, and your
 * own tap at the top). Crowd is the only color. Something new joins one of the three; it doesn't get a row.
 */
export function PlaceCard({ now, live, away, here, place: p, mobile, others, onClose, onOpen, onFit }: Props) {
  const ref = useRef<HTMLDivElement>(null); const body = useRef<HTMLDivElement>(null); const foot = useRef<HTMLElement>(null);
  const [reading, setReading] = useState(false);
  // Tell the panel how tall the card is, so it opens to exactly that and nothing needs scrolling.
  useEffect(() => {
    if (!onFit) return;
    const o = new ResizeObserver(() => { if (body.current && foot.current) onFit(Math.max(reading ? Math.min(READING, innerHeight - 106) : 0, Math.ceil(body.current.getBoundingClientRect().height + foot.current.getBoundingClientRect().height) + 1)); });
    o.observe(body.current!); o.observe(foot.current!);
    return () => o.disconnect();
  }, [onFit, reading]);
  const [copied, setCopied] = useState(false);
  const [peek, setPeek] = useState<Slot | null>(null);
  const [mine, setMine] = useState<Mine>(() => load(p.id));
  const [saved, setSaved] = useState(true);
  const stop = useCallback(() => setReading(false), []);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true }); ref.current?.scrollTo({ top: 0 });
    setCopied(false); setPeek(null); setReading(false); setMine(load(p.id));
  }, [p.id]);

  const crowd = crowdAt(p, now); const today = crowdDay(p, now);
  const hours = openStatus(p.openingHours, now);
  const reviewed = Boolean(p.ratings?.length) || p.sources.some((s) => s.notes?.length);
  const instead = crowd?.name === 'packed' ? backup(p, others, now) : null;
  const insteadCrowd = instead && crowdAt(instead, now);
  const shown = peek ? peek.crowd : crowd; const color = shown?.color ?? CLOSED_COLOR;
  // One line says how busy it is and how long that lasts: "Packed until 9:30 pm", "Closed until 5 pm".
  const spell = packedSpell(today);
  const when = keep(peek && !peek.now ? `at ${clock(peek.minute)}`
    : spell?.now ? `until ${spell.to === null ? 'it closes' : clock(spell.to)}`
    : !crowd && hours?.text.startsWith('Closed, opens') ? hours.text.replace('Closed, opens', 'until')
    : away ? `at ${clock(now.minute)}` : 'now');
  const later = spell && !spell.now ? keep(`Packed ${spellText(spell)}`) : null;

  const answer = (m: Mine) => { setMine(m); setSaved(save(p.id, m)); };
  const said = tally([...asReports(mine), ...(EXAMPLE ? exampleAnswers(p.id, crowdAt(p, live)) : [])], Date.now());
  const share = async () => {
    const url = location.origin + pathFor(p.id);
    // Phones get their own share sheet; computers get the link copied.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: p.name, url }); } catch { /* they changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt('Copy this link', url); }
  };

  return (
    <article aria-label={p.name} className="relative flex h-full min-h-0 flex-col" style={reading && !mobile ? { minHeight: `min(${READING}px, calc(100dvh - 150px))` } : undefined}>
      <button type="button" className={`icon-btn absolute right-2.5 z-30 ${mobile ? '-top-8' : 'top-0.5'}`} onClick={reading ? stop : onClose} aria-label={reading ? 'Back to the card' : 'Close'}><X size={19} /></button>
      <div ref={ref} inert={reading} tabIndex={-1} className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none">
        <div ref={body}>
        {/* Is it busy? The place, its crowd and its hours are one picture. */}
        <header className="relative transition-colors duration-500" style={{ background: `linear-gradient(to top, color-mix(in srgb, ${color} ${shown ? 8 : 4}%, transparent), transparent 80%)` }}>
          <div className={`px-5 ${mobile ? 'pt-0.5' : 'card-top'}`}>
            {/* The place on the left, your say on the right, where a thumb already is. */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[26px] leading-[1.1] tracking-[-0.015em] text-balance">{p.name}</h2>
                <p className="mt-1.5 text-[14px] leading-[1.3] text-balance text-dim">{cuisineLabel(p)} in {p.neighborhood}, <span role="img" aria-label={`price ${p.priceLevel} of 4`}>{'$'.repeat(p.priceLevel)}</span>{here && `, ${distanceText(p, here)}`}</p>
                <p className="mt-3 text-[19px] leading-[1.2] font-medium tabular-nums transition-colors" style={{ color }}><span className="inline-block first-letter:uppercase">{shown ? shown.name : hours ? 'Closed' : 'No hours yet'}</span> {hours && when}</p>
                {later && <p className="mt-1 text-[13.5px] leading-tight text-dim tabular-nums">{later}</p>}
              </div>
              <BeenHere mine={mine} tally={said} open={openStatus(p.openingHours, live)?.open !== false} saved={saved} onChange={answer} />
            </div>
            {/* When it's no good now, somewhere like it that isn't packed. */}
            {instead && (
              <button type="button" onClick={() => onOpen(instead.id)} className="mt-3 flex h-8 max-w-full min-w-0 items-center gap-2 rounded-full bg-white/[0.09] pr-2 pl-3 text-[14px] transition-colors hover:bg-white/[0.17]">
                <CrowdMark height={15} crowd={insteadCrowd} /><span className="truncate">Try {instead.name} instead</span><ChevronRight aria-hidden size={15} className="-ml-0.5 shrink-0 text-dim" />
              </button>
            )}
            <div className="h-2" />
          </div>
          {today.some((s) => !s.past && s.crowd) && <DayCurve slots={today} level={crowd?.level ?? null} minute={now.minute + (now.minute < 300 ? 1440 : 0)} color={color} peek={peek} onPeek={setPeek} />}
        </header>

        <div className="card-body px-5">
          <div>
            <p className="text-[16.5px] leading-[1.4] text-pretty">{p.line ? `${p.line}.` : p.verdict || p.address}</p>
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
        </div>
        </div>
      </div>

      <footer ref={foot} inert={reading} className="card-foot @container shrink-0 border-t border-line px-5"><div className="flex gap-2 @max-[360px]:gap-1.5">
        <a className={`${MAIN} bg-text text-ink hover:bg-white`} target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name}, ${p.address}, New York, NY`)}`}><Navigation aria-hidden size={16} className="hidden @min-[430px]:block" />Directions</a>
        {reviewed && <button type="button" className={`${MAIN} bg-white/[0.08] text-text hover:bg-white/[0.16]`} onClick={() => setReading(true)} aria-haspopup="dialog" aria-expanded={reading}><MessagesSquare aria-hidden size={16} strokeWidth={1.8} className="hidden @min-[430px]:block" />Reviews</button>}
        {p.website && <a className={ROUND} href={p.website} target="_blank" rel="noreferrer" aria-label={`${p.name} website`} title="Website"><Globe size={19} strokeWidth={1.7} /></a>}
        {p.phone && <a className={ROUND} href={`tel:${p.phone}`} aria-label={`Call ${p.name}`} title={p.phone.replace(/^\+1(...)(...)/, '($1) $2-')}><Phone size={18} strokeWidth={1.7} /></a>}
        <button type="button" className={ROUND} onClick={share} aria-label={copied ? 'Link copied' : `Share ${p.name}`} title={copied ? 'Link copied' : 'Share'}>{copied ? <Check size={19} /> : <Share size={18} strokeWidth={1.7} />}</button>
      </div></footer>
      <AnimatePresence>{reading && <Reviews key={p.id} place={p} mobile={mobile} onClose={stop} />}</AnimatePresence>
    </article>
  );
}
