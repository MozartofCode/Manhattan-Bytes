import { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { Place, Rating } from '../lib/types.ts';
import { Drift } from './Drift.tsx';

interface Item { who: string; text: string; foot?: string; stars?: number; url?: string }
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plain = (s: string) => s.replace(/ reviews$/, '');
const short = (by: string) => (by === 'New York Magazine' ? 'NY Magazine' : by);
const count = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : `${n}`);

/** Critics and diners take turns, so the strip never reads as one voice. */
function items(p: Place): Item[] {
  const all = p.sources.flatMap((s) => (s.notes ?? []).map((n): Item => ({ who: n.stars ? `A diner on ${plain(s.publisher)}` : s.publisher, text: n.text, foot: n.when ?? s.title, stars: n.stars, url: s.url })));
  const diners = all.filter((i) => i.stars); const critics = all.filter((i) => !i.stars); const out: Item[] = [];
  while (critics.length || diners.length) out.push(...critics.splice(0, Math.max(1, Math.round(critics.length / (diners.length + 1)))), ...diners.splice(0, 1));
  const split: Item[] = p.split ? [{ who: 'Critics overall', text: `${p.split.critics}.` }, { who: 'Diners overall', text: `${p.split.diners}.` }] : [];
  return [...split, ...out.slice(0, 10)];
}

/** Five stars, filled to any fraction. */
function Stars({ share, size = 12 }: { share: number; size?: number }) {
  const row = (fill: string) => <span className="flex w-max">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} strokeWidth={0} className={fill} />)}</span>;
  return <span aria-hidden className="relative block w-max shrink-0">{row('fill-white/20')}<span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${share * 100}%` }}>{row('fill-text')}</span></span>;
}

const Score = ({ r }: { r: Rating }) => (
  <a href={r.url} target="_blank" rel="noreferrer" className="block rounded-lg py-1.5 transition-opacity hover:opacity-75" aria-label={`${r.by}: ${r.value} out of ${r.outOf}${r.count ? `, ${r.count.toLocaleString('en-US')} reviews` : ''}`}>
    <span className="flex items-baseline justify-between gap-1 text-[13px] leading-tight"><span className="truncate">{short(r.by)}</span>{r.count && <span className="text-[12px] text-dim tabular-nums">{count(r.count)}</span>}</span>
    <span className="mt-1 flex items-center justify-between gap-1"><Stars share={r.value / r.outOf} /><span className="text-[13px] leading-none font-medium tabular-nums">{r.count ? r.value.toFixed(1) : r.value}{!r.count && <span className="font-normal text-dim">/{r.outOf}</span>}</span></span>
  </a>
);

/** The whole picture behind the card: our short take, then reviews sliding by beside everyone's scores. */
export function Reviews({ place: p, mobile, onClose }: { place: Place; mobile: boolean; onClose(): void }) {
  const ref = useRef<HTMLElement>(null); const still = useReducedMotion() ?? false;
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    // Escape closes this first, and the card only on the next press.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); from?.focus({ preventScroll: true }); };
  }, [onClose]);
  const list = items(p); const title = `What people say about ${p.name}`;

  return (
    <motion.section
      ref={ref} tabIndex={-1} role="dialog" aria-label={title} className="reviews absolute inset-0 z-20 flex flex-col outline-none"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={still ? { opacity: 0 } : { opacity: 0, y: 28 }} transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <h3 className={`shrink-0 px-5 font-display text-[21px] leading-[1.2] text-balance ${mobile ? 'pt-0.5' : 'pt-5 pr-14'}`}>{title}</h3>
      <div className="take mx-5 mt-3 shrink-0 rounded-2xl px-4 py-3">
        <p className="text-[15px] leading-[1.45] text-pretty">{p.verdict}</p>
        <p className="mt-1.5 text-[13px] leading-[1.4] text-pretty text-accent-soft">{capital(p.vibe.join(', '))}. Good for {p.bestFor.join(', ')}.</p>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_118px] gap-x-4 pt-1 pr-5 pl-5">
        <Drift down still={still} className="h-full min-h-0 [mask-image:linear-gradient(transparent,#000_12px,#000_calc(100%-32px),transparent)]">
          {(copy) => (
            <ul aria-label={copy ? undefined : 'Reviews'} className="flex flex-col gap-2 pt-2">
              {list.map((i) => {
                const inside = (<>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-tight font-medium">{i.who}{i.stars && <><Stars share={i.stars / 5} size={11} /><span className="sr-only">{i.stars} of 5 stars</span></>}</span>
                  <span className="mt-1 block text-[14px] leading-[1.4] text-pretty">{i.text}</span>
                  {i.foot && <span className="mt-1 block text-[12px] leading-tight text-dim">{i.foot}</span>}
                </>);
                const box = 'block rounded-xl bg-white/[0.045] px-3 py-2.5';
                return <li key={i.who + i.text}>{i.url ? <a href={i.url} target="_blank" rel="noreferrer" tabIndex={copy ? -1 : undefined} title="Read the original" className={`${box} transition-colors hover:bg-white/[0.09]`}>{inside}</a> : <div className={box}>{inside}</div>}</li>;
              })}
            </ul>
          )}
        </Drift>
        <ul aria-label="Scores" className="scroll-none min-h-0 overflow-y-auto overscroll-contain pt-1.5 pb-4">
          {p.ratings?.map((r) => <li key={r.by}><Score r={r} /></li>)}
        </ul>
      </div>
    </motion.section>
  );
}
