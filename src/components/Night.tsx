import { useState, type ReactNode } from 'react';
import { ArrowLeft, Check, RefreshCw, Share, Shuffle, X } from 'lucide-react';
import type { Moment } from '../lib/hours.ts';
import { clock } from '../lib/hours.ts';
import { AFTERS, ANYWHERE, BUDGETS, DINNER_TIMES, MOODS, areaText, stopText, story, timeText, type Stop, type Wish } from '../lib/night.ts';
import { CrowdMark } from './CrowdKey.tsx';

interface Props {
  wish: Wish; /** Weekday in New York, 0 for Sunday. */ today: number; areas: string[];
  stops: Stop[]; /** They asked, and nothing fits. */ none: boolean; /** Search results are showing instead. */ away: boolean;
  mobile: boolean; action?: ReactNode; hoveredId: string | null;
  onWish(w: Wish): void; onPlan(): void; onAgain(): void; onSwap(i: number): void; onOpen(id: string): void; onHover(id: string | null): void;
  onSend(): Promise<'copied' | 'sent' | null>; onEnd(): void; onBack(): void;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** One sentence says what they want, and the answer is a whole evening: stops, times, and why it works. */
export function Night({ wish, today, areas, stops, none, away, mobile, action, hoveredId, onWish, onPlan, onAgain, onSwap, onOpen, onHover, onSend, onEnd, onBack }: Props) {
  const [told, setTold] = useState(false);
  const planned = stops.length > 0;
  const send = async () => { if ((await onSend()) === 'copied') { setTold(true); setTimeout(() => setTold(false), 2200); } };
  const pad = mobile ? '' : 'px-5';
  if (away) return planned ? (
    <div className={mobile ? '' : 'px-5 pt-3'}><button type="button" onClick={onBack} className="flex h-10 w-full items-center gap-2.5 rounded-full bg-white/[0.08] px-4 text-[14px] transition-colors hover:bg-white/[0.14]"><ArrowLeft aria-hidden size={16} />Back to your night</button></div>
  ) : null;
  const set = (w: Partial<Wish>) => onWish({ ...wish, ...w });
  const at = (m: Partial<Moment>) => set({ at: { ...wish.at, ...m } });
  const times = DINNER_TIMES.includes(wish.at.minute) ? DINNER_TIMES : [...DINNER_TIMES, wish.at.minute].sort((a, b) => a - b);
  return (
    <section aria-label="Plan my night" className={mobile ? '' : 'pt-3 pb-4'}>
      <div className={`flex h-9 items-center justify-between gap-2 ${pad}`}>
        <h2 className={`font-display leading-tight ${mobile ? 'text-[19px]' : 'text-[20px]'}`}>{planned ? 'Your night' : 'Plan my night'}</h2>
        <span className="flex">{(planned || none) && <button type="button" className={`icon-btn ${mobile || !action ? '-mr-2' : ''}`} onClick={onEnd} aria-label="Close this plan" title="Close this plan"><X size={17} /></button>}{!planned && !none && action}</span>
      </div>
      <p className={`${pad} ${planned ? 'mt-0.5 text-[14.5px] leading-[1.75] text-dim' : 'mt-1 text-[17px] leading-[1.85] text-dim'}`}>
        <Choice label="Kind of night" value={wish.mood} of={Object.entries(MOODS)} onPick={(mood) => set({ mood: mood as Wish['mood'] })} />{' '}
        <Choice label="Day" value={String(wish.at.day)} of={DAYS.map((_, i) => (today + i) % 7).map((d, i) => [String(d), i === 0 ? 'tonight' : i === 1 ? 'tomorrow' : `on ${DAYS[d]}`])} onPick={(d) => at({ day: Number(d) })} /> at{' '}
        <Choice label="Dinner time" value={String(wish.at.minute)} of={times.map((t) => [String(t), clock(t)])} onPick={(t) => at({ minute: Number(t) })} />,{' '}
        <Choice label="Neighborhood" value={wish.area} of={[[ANYWHERE, 'anywhere'], ...areas.map((a): [string, string] => [a, `${/Side$/.test(a) ? 'on' : 'in'} ${areaText(a)}`])]} onPick={(area) => set({ area })} />,{' '}
        <Choice label="Budget" value={wish.budget} of={Object.entries(BUDGETS)} onPick={(budget) => set({ budget: budget as Wish['budget'] })} />, with{' '}
        <Choice label="After dinner" value={wish.after} of={Object.entries(AFTERS)} onPick={(after) => set({ after: after as Wish['after'] })} />
      </p>
      {!planned && !none && <div className={pad}><button type="button" onClick={onPlan} className="mt-3 flex h-11 w-full items-center justify-center rounded-full bg-text text-[15px] font-medium text-ink transition-colors hover:bg-white">Plan it</button></div>}
      {none && <p role="status" className={`mt-2 text-[14.5px] leading-relaxed ${pad}`}>Nothing fits that evening. Change any of the underlined words, like an earlier dinner or another neighborhood.</p>}
      {planned && (
        <>
          <ol className={`relative mt-2 ${mobile ? '-mx-2' : 'px-3'}`} onPointerLeave={() => onHover(null)}>
            {stops.map((s, i) => (
              <li key={s.kind} className="relative">
                {i > 0 && <span aria-hidden className={`absolute bottom-1/2 w-px bg-gradient-to-b from-accent to-accent-soft left-[82px]`} style={{ height: '100%' }} />}
                <div className={`flex items-center rounded-xl transition-colors ${hoveredId === s.place.id ? 'bg-white/[0.08]' : ''}`}>
                  <button type="button" onClick={() => onOpen(s.place.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(s.place.id); }} onFocus={() => onHover(s.place.id)} className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-2 text-left">
                    <span className="w-[60px] shrink-0 text-right leading-tight"><span className="block text-[13.5px] whitespace-nowrap tabular-nums">{timeText(s.arrive)}</span>{i > 0 && <span className="block text-[12px] whitespace-nowrap text-dim">{s.walk} min walk</span>}</span>
                    <span aria-hidden className="relative z-[1] size-[13px] shrink-0 rounded-full border-2 border-accent-soft bg-accent shadow-[0_0_12px_var(--accent)]" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-display text-[17px] leading-[1.25]">{s.place.name}</span>
                      <span className="line-clamp-2 text-[13px] leading-snug text-dim"><span role="img" aria-label={`price ${s.place.priceLevel} of 4`}>{'$'.repeat(s.place.priceLevel)}</span> {stopText(s).replace(/ (?=[ap]m\b)/g, '\u00a0')}</span>
                    </span>
                    <CrowdMark crowd={s.crowd} height={28} />
                  </button>
                  <button type="button" className="icon-btn shrink-0" onClick={() => onSwap(i)} aria-label={`Swap ${s.place.name} for another`} title="Swap for another"><RefreshCw size={15} /></button>
                </div>
              </li>
            ))}
          </ol>
          <p className={`mt-2 text-[14.5px] leading-[1.45] text-pretty ${pad}`} aria-live="polite">{story(stops).join(' ')}</p>
          <div className={`mt-3 flex gap-2 ${pad}`}>
            <button type="button" onClick={send} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-text px-3 text-[14px] font-medium whitespace-nowrap text-ink transition-colors hover:bg-white">{told ? <Check aria-hidden size={16} /> : <Share aria-hidden size={15} />}{told ? 'Copied' : 'Send it'}</button>
            <button type="button" onClick={onAgain} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white/[0.08] px-3 text-[14px] whitespace-nowrap transition-colors hover:bg-white/[0.16]"><Shuffle aria-hidden size={15} />Another night</button>
          </div>
        </>
      )}
    </section>
  );
}

/** A word in the sentence that can be changed. The real menu lies invisibly on top, so phones show their own picker. */
function Choice({ label, value, of, onPick }: { label: string; value: string; of: [string, string][]; onPick(v: string): void }) {
  return (
    <span className="relative inline-block rounded-sm whitespace-nowrap text-text underline decoration-accent-soft/60 decoration-[1.5px] underline-offset-[5px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-soft hover:decoration-accent-soft">
      <span aria-hidden>{of.find(([v]) => v === value)?.[1]}</span>
      <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 w-full cursor-pointer appearance-none text-[16px] opacity-0 [&>option]:bg-[#10141f] [&>option]:text-text">{of.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </span>
  );
}
