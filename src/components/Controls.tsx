import { useEffect, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { Search, X } from 'lucide-react';
import type { Facet, Parsed } from '../lib/search.ts';
import type { CuisineGroup } from '../lib/types.ts';
import type { Option } from '../lib/picks.ts';
import { GROUPS } from '../lib/groups.ts';

const EXAMPLES = ['cheap late-night ramen', 'date night West Village', 'best slice under $5', 'brunch on the Upper West Side', 'somewhere fancy with a view'];

function useExample(paused: boolean) {
  const [text, setText] = useState(EXAMPLES[0]);
  useEffect(() => {
    if (paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0; let n = EXAMPLES[0].length; let dir = -1; let t = 0;
    const step = () => {
      n += dir;
      let wait = dir > 0 ? 48 : 18;
      if (n <= 0) { dir = 1; i = (i + 1) % EXAMPLES.length; wait = 260; }
      else if (n >= EXAMPLES[i].length && dir > 0) { dir = -1; wait = 2600; }
      setText(EXAMPLES[i].slice(0, Math.max(0, n)));
      t = window.setTimeout(step, wait);
    };
    t = window.setTimeout(step, 3000);
    return () => clearTimeout(t);
  }, [paused]);
  return text;
}

interface InputProps {
  query: string; clearable: boolean; /** Sits at the end of the box. */ action?: ReactNode; hasResults: boolean; activeOption: string | undefined; inputRef: RefObject<HTMLInputElement | null>; className?: string;
  onQuery(q: string): void; onClear(): void; onKeyDown(e: KeyboardEvent<HTMLInputElement>): void; onFocus?(): void;
}
export function SearchInput(p: InputProps) {
  const [focused, setFocused] = useState(false);
  const example = useExample(Boolean(p.query));
  return (
    <div className={`relative flex items-center rounded-2xl border bg-black/30 transition-[border-color,box-shadow] duration-200 ${focused ? 'border-accent/80 shadow-[0_0_0_4px_rgba(124,92,255,0.18)]' : 'border-white/10'} ${p.className ?? ''}`}>
      <Search aria-hidden size={19} className="ml-4 shrink-0 text-dim" />
      <input
        ref={p.inputRef} value={p.query} onChange={(e) => p.onQuery(e.target.value)} onKeyDown={p.onKeyDown}
        onFocus={() => { setFocused(true); p.onFocus?.(); }} onBlur={() => setFocused(false)}
        role="combobox" aria-expanded={p.hasResults} aria-controls="results" aria-activedescendant={p.activeOption} aria-autocomplete="list"
        aria-label="What are you craving?" placeholder={example || ' '} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-[19px] tracking-[-0.01em] text-text outline-none placeholder:text-dim/75"
      />
      {p.clearable && <button type="button" className={`icon-btn shrink-0 ${p.action ? '' : 'mr-1.5'}`} onClick={p.onClear} aria-label="Clear search"><X size={18} /></button>}
      {p.action}
    </div>
  );
}

export function CuisineLamps({ group, onGroup, className = '' }: { group: CuisineGroup | null; onGroup(g: CuisineGroup | null): void; className?: string }) {
  return (
    <div className={`@container ${className}`}><div className="lamps grid grid-cols-8" role="group" aria-label="Filter by cuisine">
      {GROUPS.map((g) => (
        <button key={g.id} type="button" className="lamp" aria-pressed={group === g.id} aria-label={g.label} title={g.label} onClick={() => onGroup(group === g.id ? null : g.id)}>
          <i><g.Icon aria-hidden size={17} strokeWidth={1.9} /></i><span className="@max-[345px]:text-[10px] @max-[345px]:tracking-[-0.02em] @max-[290px]:text-[9px]">{g.short}</span>
        </button>
      ))}
    </div></div>
  );
}

/** Five shortcuts that suit the time of day, sharing one row. */
export function Shortcuts({ options, parsed, onToggle, className = '' }: { options: Option[]; parsed: Parsed; onToggle(words: string): void; className?: string }) {
  return (
    <div className={`@container ${className}`}><div role="group" aria-label="Popular right now" className="flex gap-1 @min-[360px]:gap-1.5">
      {options.map((x) => <button key={x.label} type="button" className="chip !h-10 flex-auto justify-center !px-1 @max-[349px]:!text-[12.5px]" aria-pressed={parsed.facets.some((f) => f.text === x.words)} onClick={() => onToggle(x.words)}>{x.label}</button>)}
    </div></div>
  );
}

/** What the search understood, as removable tokens. */
export function Tokens({ parsed, away, onRemove, className = '' }: { parsed: Parsed; away: boolean; onRemove(f: Facet): void; className?: string }) {
  if (!parsed.facets.length) return null;
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`} aria-label="Understood from your search">
      {parsed.facets.map((f) => (
        <li key={f.kind + f.label}>
          <button type="button" onClick={() => onRemove(f)} aria-label={`Remove ${f.label}`} className="group flex h-8 items-center gap-1.5 rounded-lg bg-accent/25 pr-2 pl-3 text-[13.5px] text-[#ddd5ff] transition-colors hover:bg-accent/40">
            {away && f.kind === 'open' ? 'Open then' : f.label}<X aria-hidden size={13} className="opacity-60 group-hover:opacity-100" />
          </button>
        </li>
      ))}
    </ul>
  );
}
