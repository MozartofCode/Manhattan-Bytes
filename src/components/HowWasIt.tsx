import { ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { LEVELS, type Level } from '../lib/crowd.ts';
import { CrowdMark } from './CrowdKey.tsx';

const TAP = 'grid size-11 place-items-center rounded-full text-text transition-colors hover:bg-white/[0.12]';

interface Props { name: string; ask: 'busy' | 'again'; onBusy(l: Level): void; onAgain(yes: boolean): void; onSkip(): void }

/** Asked once, when someone comes back after asking the way somewhere. One tap and it's gone. */
export function HowWasIt({ name, ask, onBusy, onAgain, onSkip }: Props) {
  const label = ask === 'busy' ? `How busy is ${name} right now?` : `Would you go back to ${name}?`;
  return (
    <section aria-label={label} className="glass flex max-w-[calc(100vw-24px)] items-center gap-1 rounded-[22px] py-1 pr-1 pl-4">
      <p className="min-w-0 pr-1 text-[14.5px] leading-tight text-balance">{label}</p>
      <div className="flex shrink-0">
        {ask === 'busy'
          ? LEVELS.map((l, i) => <button key={l.name} type="button" className={`${TAP} !w-9`} aria-label={l.label} title={l.label} onClick={() => onBusy(l.name)}><CrowdMark height={19} crowd={{ level: [0.25, 0.58, 0.95][i], name: l.name, color: l.color }} /></button>)
          : [true, false].map((yes) => { const Icon = yes ? ThumbsUp : ThumbsDown; const t = yes ? 'Yes' : 'No'; return <button key={t} type="button" className={TAP} aria-label={t} title={t} onClick={() => onAgain(yes)}><Icon aria-hidden size={19} strokeWidth={1.7} /></button>; })}
        <button type="button" className={`${TAP} !w-9 !text-dim`} aria-label="Skip" title="Skip" onClick={onSkip}><X aria-hidden size={17} /></button>
      </div>
    </section>
  );
}
