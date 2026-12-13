import type { ReactNode } from 'react';
import { LEVELS } from '../lib/crowd.ts';
import { EXAMPLE, fresh, type Mine, type Tally } from '../lib/reports.ts';

const OPTION = 'flex h-10 items-center gap-1.5 rounded-lg bg-white/[0.07] px-2.5 text-[13.5px] text-text transition-colors hover:bg-white/[0.14] active:bg-white/20';

interface Props { mine: Mine; tally: Tally; open: boolean; saved: boolean; onChange(m: Mine): void }

/** Two questions, one tap each. An answer takes its question's place, so the card never grows. */
export function BeenHere({ mine, tally, open, saved, onChange }: Props) {
  const busy = fresh(mine, Date.now());
  const row = (label: ReactNode, options: ReactNode, name: string) => (
    <div role="group" aria-label={name} className="flex min-h-12 items-center justify-between gap-2"><span className="min-w-0 leading-tight text-dim">{label}</span><span className="flex shrink-0 gap-1.5">{options}</span></div>
  );
  const undo = (what: 'busy' | 'again') => <button type="button" className="h-10 rounded-lg px-2 text-[13.5px] text-dim underline decoration-white/25 underline-offset-2 hover:text-text" aria-label={what === 'busy' ? 'Undo your crowd answer' : 'Undo your answer about going back'} onClick={() => onChange({ ...mine, [what]: undefined })}>Undo</button>;
  return (
    <section aria-label="Tell others" className="mt-5 border-t border-line pt-2 text-[14.5px]">
      {tally.live && <p className="pt-2 leading-tight text-dim"><span className="inline-block first-letter:uppercase" style={{ color: LEVELS.find((l) => l.name === tally.live!.level)!.color }}>{tally.live.level}</span>, say {tally.live.people} people there {tally.live.minutes < 1 ? 'just now' : `${tally.live.minutes} min ago`}</p>}
      {open && (busy
        ? row(<span role="status">You said it’s <span style={{ color: LEVELS.find((l) => l.name === busy.level)!.color }}>{busy.level}</span></span>, undo('busy'), 'How busy it is')
        : row('Here now?', LEVELS.map((l) => <button key={l.name} type="button" className={OPTION} onClick={() => onChange({ ...mine, busy: { level: l.name, at: Date.now() } })}><i aria-hidden className="size-2 rounded-full" style={{ background: l.color }} />{l.label}</button>), 'How busy is it right now?'))}
      {mine.again
        ? row(<span role="status">{mine.again.yes ? 'You’d go back' : 'You wouldn’t go back'}{tally.again && `, like ${mine.again.yes ? tally.again.yes : tally.again.total - tally.again.yes} of ${tally.again.total}`}</span>, undo('again'), 'Would you go back?')
        : row(tally.again ? <><span className="text-text">{tally.again.yes} of {tally.again.total}</span> would go back. You?</> : 'Been here? Would you go back?', [true, false].map((yes) => <button key={String(yes)} type="button" className={`${OPTION} min-w-12 justify-center`} onClick={() => onChange({ ...mine, again: { yes, at: Date.now() } })}>{yes ? 'Yes' : 'No'}</button>), 'Would you go back?')}
      {(EXAMPLE || busy || mine.again) && <p className="pb-1 text-[12.5px] leading-snug text-dim">{EXAMPLE ? 'Example answers, not real people.' : saved ? 'Saved only on this device for now.' : 'Your browser won’t save this after you leave.'}</p>}
    </section>
  );
}
