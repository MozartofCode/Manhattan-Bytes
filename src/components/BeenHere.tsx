import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { LEVELS } from '../lib/crowd.ts';
import { EXAMPLE, fresh, type Mine, type Tally } from '../lib/reports.ts';
import { CrowdMark } from './CrowdKey.tsx';

const TRAY = 'mt-1.5 flex rounded-[14px] bg-white/[0.045] p-[3px]';
const TAP = 'flex h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-[11px] text-[11.5px] leading-none text-dim transition-colors hover:bg-white/[0.07] hover:text-text aria-pressed:bg-white/[0.13] aria-pressed:text-text';

interface Props { mine: Mine; tally: Tally; open: boolean; saved: boolean; onChange(m: Mine): void }

/** Two questions side by side, answered by tapping a picture. Tap it again to take it back. */
export function BeenHere({ mine, tally, open, saved, onChange }: Props) {
  const busy = fresh(mine, Date.now());
  const { again, live } = tally;
  return (
    <section aria-label="Tell others">
      <div className="grid grid-cols-2 gap-x-4">
        {open && (
          <div role="group" aria-label="How busy is it right now?" className="min-w-0">
            <p className="text-[13.5px] text-dim">{live ? <><span className="text-text">{live.people} say {live.level}</span>, {live.minutes < 1 ? 'just now' : `${live.minutes} min ago`}</> : 'There now?'}</p>
            <div className={TRAY}>
              {LEVELS.map((l, i) => {
                const on = busy?.level === l.name;
                return <button key={l.name} type="button" className={TAP} aria-pressed={on} onClick={() => onChange({ ...mine, busy: on ? undefined : { level: l.name, at: Date.now() } })}><CrowdMark height={20} crowd={{ level: [0.25, 0.58, 0.95][i], name: l.name, color: l.color }} />{l.label}</button>;
              })}
            </div>
          </div>
        )}
        <div role="group" aria-label="Would you go back?" className="min-w-0">
          <p className="text-[13.5px] text-dim">{again ? <><span className="text-text">{again.yes} of {again.total}</span> would return</> : 'Would you go back?'}</p>
          <div className={TRAY}>
            {[true, false].map((yes) => {
              const on = mine.again?.yes === yes; const Icon = yes ? ThumbsUp : ThumbsDown;
              return <button key={String(yes)} type="button" className={TAP} aria-pressed={on} onClick={() => onChange({ ...mine, again: on ? undefined : { yes, at: Date.now() } })}><Icon aria-hidden size={19} strokeWidth={1.6} fill={on ? 'currentColor' : 'none'} />{yes ? 'Yes' : 'No'}</button>;
            })}
          </div>
        </div>
      </div>
      <p role="status" className="mt-1.5 text-[12px] leading-snug text-dim empty:hidden">{EXAMPLE ? 'Example answers, not real people.' : busy || mine.again ? (saved ? 'Saved only on this device for now.' : 'Your browser won’t save this after you leave.') : ''}</p>
    </section>
  );
}
