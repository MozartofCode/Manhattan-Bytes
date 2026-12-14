import type { ReactNode } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { LEVELS } from '../lib/crowd.ts';
import { EXAMPLE, fresh, type Mine, type Tally } from '../lib/reports.ts';
import { CrowdMark } from './CrowdKey.tsx';

const TAP = 'grid h-9 flex-1 place-items-center rounded-full text-dim transition-colors hover:bg-white/[0.09] hover:text-text aria-pressed:bg-white/[0.17] aria-pressed:text-text';

interface Props { mine: Mine; tally: Tally; open: boolean; saved: boolean; className?: string; onChange(m: Mine): void }

function Ask({ label, caption, children }: { label: string; caption: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="truncate text-center text-[12px] leading-none text-dim">{caption}</p>
      <div className="mt-1.5 flex rounded-full bg-white/[0.06] p-[3px]">{children}</div>
    </div>
  );
}

/**
 * Two questions answered by tapping a picture, in the corner of the card. Tap it again to
 * take it back. The caption asks, then says what happened, so nothing moves.
 */
export function BeenHere({ mine, tally, open, saved, className = '', onChange }: Props) {
  const busy = fresh(mine, Date.now());
  const { again, live } = tally;
  const kept = <span role="status">{saved ? 'Saved on this device' : 'Can’t be saved here'}</span>;
  return (
    <section aria-label="Tell others" className={`w-[138px] shrink-0 space-y-2.5 ${className}`} title={EXAMPLE ? 'Example answers, not real people.' : undefined}>
      <Ask label="Would you go back?" caption={again ? <><span className="text-text">{again.yes} of {again.total}</span> would return</> : mine.again ? kept : 'Would you go back?'}>
        {[true, false].map((yes) => {
          const on = mine.again?.yes === yes; const Icon = yes ? ThumbsUp : ThumbsDown; const name = yes ? 'Yes' : 'No';
          return <button key={name} type="button" className={TAP} aria-label={name} title={name} aria-pressed={on} onClick={() => onChange({ ...mine, again: on ? undefined : { yes, at: Date.now() } })}><Icon aria-hidden size={18} strokeWidth={1.7} fill={on ? 'currentColor' : 'none'} /></button>;
        })}
      </Ask>
      {open && (
        <Ask label="How busy is it right now?" caption={live ? <span title={live.minutes < 1 ? 'just now' : `${live.minutes} min ago`}><span className="text-text">{live.people} there</span> say {live.level}</span> : busy ? kept : 'There now?'}>
          {LEVELS.map((l, i) => {
            const on = busy?.level === l.name;
            return <button key={l.name} type="button" className={TAP} aria-label={l.label} title={l.label} aria-pressed={on} onClick={() => onChange({ ...mine, busy: on ? undefined : { level: l.name, at: Date.now() } })}><CrowdMark height={20} crowd={{ level: [0.25, 0.58, 0.95][i], name: l.name, color: l.color }} /></button>;
          })}
        </Ask>
      )}
    </section>
  );
}
