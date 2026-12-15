import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, LoaderCircle, LocateFixed, Plus, Share, X } from 'lucide-react';
import { cuisineLabel } from '../lib/format.ts';
import { MOST, why, type Meeting } from '../lib/meet.ts';
import { findStarts, type Start, type Subway } from '../lib/subway.ts';
import { Price } from './Price.tsx';

interface Props {
  net: Subway | null; starts: Start[]; /** The fairest place, once two people are in. */ best: Meeting | null;
  mobile: boolean; action?: ReactNode; locating: boolean; /** Asks for the visitor's own spot, where the browser allows it. */ onLocate?(): void;
  onStarts(s: Start[]): void; onOpen(id: string): void; onHover(id: string | null): void; onShare(): Promise<'copied' | 'sent' | null>;
}

const ASK = ['Where are you coming from?', 'And your friend?', 'And the next one?'];

/**
 * Everyone says where they're setting out from, and the answer is one place and two sentences.
 * A line runs down from each person to it, the way their trips do on the map.
 */
export function Meet({ net, starts, best, mobile, action, locating, onLocate, onStarts, onOpen, onHover, onShare }: Props) {
  const [more, setMore] = useState(false); // an extra empty row, asked for
  const [told, setTold] = useState(false);
  const rows = starts.length < 2 ? 2 : starts.length + (more ? 1 : 0);
  const add = (s: Start) => { setMore(false); if (!starts.some((x) => x.key === s.key)) onStarts([...starts, s]); };
  const share = async () => { if ((await onShare()) === 'copied') { setTold(true); setTimeout(() => setTold(false), 2200); } };
  const words = best && why(best, starts);

  return (
    <section aria-label="Meet in the middle" className={mobile ? '' : 'px-5 pt-3 pb-3'}>
      <div className="flex h-9 items-center justify-between gap-2">
        <h2 className={`font-display leading-tight ${mobile ? 'text-[19px]' : 'text-[20px]'}`}>Meet in the middle</h2>{!mobile && action}
      </div>
      <div className="relative mt-1.5">
        <span aria-hidden className="absolute top-5 left-[5px] w-px bg-gradient-to-b from-white/35 to-white/15" style={{ bottom: best ? 'auto' : 20, height: best ? rows * 44 - 6 : undefined }} />
        <ul className="flex flex-col gap-1">
          {Array.from({ length: rows }, (_, i) => starts[i] ? (
            <li key={starts[i].key} className="relative flex h-10 items-center gap-3 pl-[23px]">
              <Dot on />
              <span className="min-w-0 flex-1 truncate text-[15.5px]">{starts[i].label}<span className="ml-2 text-[13px] text-dim">{best ? `${best.minutes[i]} min` : starts[i].detail}</span></span>
              <button type="button" className="icon-btn -mr-2 shrink-0" onClick={() => { setMore(false); onStarts(starts.filter((_, k) => k !== i)); }} aria-label={`Remove ${starts[i].label}`}><X size={15} /></button>
            </li>
          ) : (
            <Row key={`empty-${i}`} net={net} taken={starts} placeholder={ASK[Math.min(i, 2)]} focus={(more && i === starts.length) || (i === 1 && starts.length === 1)} quiet={mobile && !more}
              action={i === starts.length && starts.length === 0 && onLocate && <button type="button" className="icon-btn shrink-0" onClick={onLocate} disabled={locating} aria-label="Start from where I am" title="Start from where I am">{locating ? <LoaderCircle aria-hidden size={17} className="animate-spin" /> : <LocateFixed aria-hidden size={17} />}</button>}
              onPick={add} onLeave={() => setMore(false)} />
          ))}
        </ul>
        {best && words && (
          <div className="relative mt-2 pl-[23px]" aria-live="polite">
            <span aria-hidden className="absolute top-[9px] left-0 size-[11px] rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.8)]" />
            <button type="button" className="block w-full text-left" onClick={() => onOpen(best.place.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(best.place.id); }} onPointerLeave={() => onHover(null)}>
              <span className="block font-display text-[24px] leading-[1.15] tracking-[-0.01em] text-balance">{best.place.name}</span>
              <span className="mt-1 block text-[13.5px] text-dim">{cuisineLabel(best.place)} in {best.place.neighborhood}, <Price level={best.place.priceLevel} /></span>
              <span className="mt-2 block text-[15px] leading-[1.45] text-pretty">{words[0]} {words[1]}</span>
            </button>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={share} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-text px-3 text-[14px] font-medium whitespace-nowrap text-ink transition-colors hover:bg-white">{told ? <Check aria-hidden size={16} /> : <Share aria-hidden size={15} />}{told ? 'Link copied' : 'Send to friends'}</button>
              {starts.length < MOST && !more && <button type="button" onClick={() => setMore(true)} className="flex h-10 items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-[14px] whitespace-nowrap transition-colors hover:bg-white/[0.16]"><Plus aria-hidden size={16} />Person</button>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const Dot = ({ on = false }: { on?: boolean }) => <span aria-hidden className={`absolute left-0 size-[11px] rounded-full border-2 ${on ? 'border-accent-soft bg-accent' : 'border-white/35 bg-[#141826]'}`} />;

/** One person's starting point: type a neighborhood or a station, pick it from the list. */
function Row({ net, taken, placeholder, focus, quiet, action, onPick, onLeave }: { net: Subway | null; taken: Start[]; placeholder: string; focus: boolean; quiet: boolean; action?: ReactNode; onPick(s: Start): void; onLeave(): void }) {
  const [text, setText] = useState(''); const [lit, setLit] = useState(0); const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null); const id = useId();
  const found = net && open && text.trim() ? findStarts(net, text).filter((s) => !taken.some((t) => t.key === s.key)) : [];
  // On to the next person right away, except on a phone, where the keyboard would jump up by itself.
  useEffect(() => { if (focus && !quiet) input.current?.focus({ preventScroll: true }); }, [focus, quiet]);
  const pick = (s: Start) => { setText(''); setOpen(false); onPick(s); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!found.length) return; e.preventDefault(); setLit((v) => (v + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length); }
    else if (e.key === 'Enter' && found[lit]) { e.preventDefault(); pick(found[lit]); }
    else if (e.key === 'Escape') { e.nativeEvent.stopPropagation(); setText(''); input.current?.blur(); }
  };
  return (
    <li className="relative pl-[23px]">
      <div className="flex h-10 items-center rounded-xl border border-white/10 bg-black/30 transition-colors focus-within:border-accent/80">
        <span className="absolute top-[14.5px] left-0"><Dot /></span>
        <input ref={input} value={text} onChange={(e) => { setText(e.target.value); setLit(0); setOpen(true); }} onKeyDown={key} onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); if (!text) onLeave(); }}
          role="combobox" aria-label={placeholder} aria-expanded={found.length > 0} aria-controls={id} aria-activedescendant={found[lit] && `${id}-${lit}`} aria-autocomplete="list"
          placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] outline-none placeholder:text-dim/80" />
        {action}
      </div>
      {open && text.trim().length > 1 && net && (
        <ul id={id} role="listbox" aria-label="Starting points" className="mt-1 rounded-xl bg-white/[0.06] p-1">
          {found.map((s, i) => (
            <li key={s.key} id={`${id}-${i}`} role="option" aria-selected={i === lit}>
              <button type="button" tabIndex={-1} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(s)} onPointerEnter={() => setLit(i)} className={`block w-full rounded-lg px-2.5 py-1.5 text-left ${i === lit ? 'bg-white/[0.1]' : ''}`}>
                <span className="block truncate text-[15px] leading-snug">{s.label}</span><span className="block truncate text-[12.5px] leading-snug text-dim">{s.detail}</span>
              </button>
            </li>
          ))}
          {!found.length && <li className="px-2.5 py-1.5 text-[13.5px] text-dim">Try a New York neighborhood or subway station.</li>}
        </ul>
      )}
    </li>
  );
}
