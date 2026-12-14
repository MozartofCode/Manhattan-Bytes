import { useEffect, useRef } from 'react';
import { ArrowUpRight, Star } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { Note, Place, Source } from '../lib/types.ts';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Google reviews" is a pile of people; one line from it is one person. */
const speaker = (s: Source, n: Note) => (n.stars ? `A diner on ${s.publisher.replace(/ reviews$/, '')}` : s.publisher);

const Stars = ({ n }: { n: number }) => (
  <span role="img" aria-label={`${n} of 5 stars`} className="flex gap-px">
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} aria-hidden size={12} strokeWidth={0} className={i <= n ? 'fill-text' : 'fill-white/20'} />)}
  </span>
);

/**
 * Everything behind the card: the overall feel first, then each source one by one. The words
 * are ours, so every entry opens the page it came from.
 */
export function Reviews({ place: p, mobile, onClose }: { place: Place; mobile: boolean; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null); const still = useReducedMotion();
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    // Escape closes this first, and the card only on the next press.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); from?.focus({ preventScroll: true }); };
  }, [onClose]);
  const said = p.sources.flatMap((s) => (s.notes ?? []).map((n) => ({ s, n })));
  const rest = p.sources.filter((s) => !s.notes?.length);

  return (
    <motion.section
      role="dialog" aria-label={`What people say about ${p.name}`} className="reviews absolute inset-0 z-20 flex flex-col"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={still ? { opacity: 0 } : { opacity: 0, y: 28 }} transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <header className={`shrink-0 px-5 pb-3 ${mobile ? 'pt-0.5' : 'pt-5 pr-14'}`}>
        <h3 className="font-display text-[22px] leading-[1.15]">What people say</h3>
        <p className="mt-1 truncate text-[14px] text-dim">{p.name}</p>
      </header>

      <div ref={ref} tabIndex={-1} className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 outline-none">
        <p className="text-[15.5px] leading-[1.5] text-pretty">{p.verdict}</p>
        <p className="mt-2 text-[14px] leading-[1.45] text-pretty text-dim">{capital(p.vibe.join(', '))}. Good for {p.bestFor.join(', ')}.</p>
        {p.split && (
          <dl className="mt-4 grid grid-cols-2 gap-x-4 text-[14px] leading-[1.35]">
            <div><dt className="text-[13.5px] text-dim">Critics say</dt><dd className="mt-0.5 text-pretty">{p.split.critics}</dd></div>
            <div><dt className="text-[13.5px] text-dim">Diners say</dt><dd className="mt-0.5 text-pretty">{p.split.diners}</dd></div>
          </dl>
        )}

        <ul className="mt-4 border-t border-line">
          {said.map(({ s, n }) => (
            <li key={s.url + n.text} className="border-b border-line">
              <a href={s.url} target="_blank" rel="noreferrer" className="group -mx-5 block px-5 py-3.5 transition-colors hover:bg-white/[0.04]">
                <span className="flex items-center gap-2 text-[13.5px] leading-tight">
                  <span className="min-w-0 truncate font-medium">{speaker(s, n)}</span>
                  {n.stars ? <Stars n={n.stars} /> : s.score && <span className="shrink-0 text-dim tabular-nums">{s.score.replace('/', ' out of ')}</span>}
                  <ArrowUpRight aria-hidden size={15} className="ml-auto shrink-0 text-dim transition-colors group-hover:text-text" />
                </span>
                <span className="mt-1 block text-[15px] leading-[1.4] text-pretty">{n.text}</span>
                <span className="mt-1 block text-[13px] leading-tight text-dim">{n.when ?? s.title}</span>
              </a>
            </li>
          ))}
        </ul>
        {rest.length > 0 && <p className="mt-3.5 text-[13.5px] leading-[1.45] text-dim">Also read: {rest.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noreferrer" className="text-text underline decoration-white/25 underline-offset-2 hover:decoration-white">{s.publisher}</a></span>)}</p>}
        <p className="mt-3.5 text-[13px] leading-[1.45] text-dim">Summed up in our own words. Tap one to read the original.</p>
      </div>
    </motion.section>
  );
}
