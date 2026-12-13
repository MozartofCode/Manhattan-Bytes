import { CLOSED_COLOR, type Slot } from '../lib/crowd.ts';

const hour = (m: number) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`; };

/** Today's crowd from opening to closing. The line above says it in words, so this is hidden from screen readers. */
export function CrowdDay({ slots }: { slots: Slot[] }) {
  const every = slots.length > 34 ? 12 : slots.length > 18 ? 8 : 4; // half hours between labels
  return (
    <div aria-hidden className="mt-4">
      <div className="flex h-11 items-end gap-[2px]">
        {slots.map((s) => (
          <span key={s.minute} className="relative flex-1 rounded-[2px]" style={{
            height: s.crowd ? `${Math.max(9, s.crowd.level * 100)}%` : 2, background: s.crowd?.color ?? CLOSED_COLOR, opacity: s.now ? 1 : s.past || !s.crowd ? 0.18 : 0.6,
          }}>{s.now && <i className="absolute -top-2 left-1/2 size-1 -translate-x-1/2 rounded-full bg-white" />}</span>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px] text-[12px] text-dim">
        {slots.map((s, i) => <span key={s.minute} className="relative h-4 flex-1">{i % every === 0 && i < slots.length - every / 2 && <span className="absolute left-0 whitespace-nowrap">{hour(s.minute)}</span>}</span>)}
      </div>
    </div>
  );
}
