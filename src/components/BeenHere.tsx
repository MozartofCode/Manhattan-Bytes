import type { ReactNode } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { LEVELS } from '../lib/crowd.ts';
import { EXAMPLE, fresh, type Mine, type Tally } from '../lib/reports.ts';
import type { Kept } from '../lib/shared.ts';
import { CrowdMark } from './CrowdKey.tsx';

const TAP = 'grid h-8 place-items-center rounded-full text-dim transition-[color,background,opacity] hover:bg-white/[0.08] hover:text-text hover:opacity-100 aria-pressed:bg-white/[0.14] aria-pressed:text-text aria-pressed:opacity-100';

interface Props { mine: Mine; tally: Tally; open: boolean; kept: Kept | null; onChange(m: Mine): void }
const KEPT: Record<Kept, string> = { shared: 'Shared, without your name', here: 'Saved on this device', nowhere: 'Can’t be saved here' };

function Ask({ label, caption, children }: { label: string; caption: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} title={label}>
      <p className="text-center text-[11.5px] leading-none whitespace-nowrap text-dim">{caption}</p>
      <div className="mt-1 flex justify-center">{children}</div>
    </div>
  );
}

/**
 * Two questions answered by tapping a picture, on one quiet row in the corner of the card.
 * They stay dim until used, so the restaurant's name leads. Tap again to take it back.
 */
export function BeenHere({ mine, tally, open, kept, onChange }: Props) {
  const busy = fresh(mine, Date.now());
  const { again, live } = tally;
  return (
    <section aria-label="Tell others" className="-mr-1.5 shrink-0 pt-1">
      <div className="flex justify-end gap-2.5">
        <Ask label="Would you go again?" caption={again ? <span title={`${again.yes} of ${again.total} would go again`}>{again.yes} of {again.total}</span> : 'Go again?'}>
          {[true, false].map((yes) => {
            const on = mine.again?.yes === yes; const Icon = yes ? ThumbsUp : ThumbsDown; const name = yes ? 'Yes' : 'No';
            return <button key={name} type="button" className={`${TAP} w-8`} aria-label={name} title={name} aria-pressed={on} onClick={() => onChange({ ...mine, again: on ? undefined : { yes, at: Date.now() } })}><Icon aria-hidden size={16} strokeWidth={1.7} fill={on ? 'currentColor' : 'none'} /></button>;
          })}
        </Ask>
        {open && (
          <Ask label="How busy is it right now?" caption={live ? <span title={live.minutes < 1 ? 'just now' : `${live.minutes} min ago`}>{live.people} say {live.level}</span> : 'How busy?'}>
            {LEVELS.map((l, i) => {
              const on = busy?.level === l.name;
              return <button key={l.name} type="button" className={`${TAP} w-7 opacity-65`} aria-label={l.label} title={l.label} aria-pressed={on} onClick={() => onChange({ ...mine, busy: on ? undefined : { level: l.name, at: Date.now() } })}><CrowdMark height={16} crowd={{ level: [0.25, 0.58, 0.95][i], name: l.name, color: l.color }} /></button>;
            })}
          </Ask>
        )}
      </div>
      <p role="status" className="mt-1 pr-1.5 text-right text-[11.5px] leading-none text-dim empty:hidden">{EXAMPLE ? 'Example answers' : kept && (busy || mine.again) ? KEPT[kept] : ''}</p>
    </section>
  );
}
