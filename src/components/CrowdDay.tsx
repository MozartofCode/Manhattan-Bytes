import type { PointerEvent } from 'react';
import { CLOSED_COLOR, type Slot } from '../lib/crowd.ts';

const hour = (m: number) => { const h = Math.floor(m / 60) % 24; const mm = m % 60; return `${h % 12 || 12}${mm ? `:${mm}` : ''}${h < 12 ? 'am' : 'pm'}`; };

/**
 * Today's crowd from opening to closing. Point at it, or slide a finger along it, to read any hour.
 * The words beside it say the same thing, so it's hidden from screen readers.
 */
export function CrowdDay({ slots, peek, onPeek }: { slots: Slot[]; peek: Slot | null; onPeek(s: Slot | null): void }) {
  const read = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPeek(slots[Math.min(slots.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * slots.length)))]);
  };
  return (
    <div aria-hidden className="w-[42%] shrink-0 cursor-crosshair touch-pan-y select-none" onPointerDown={read} onPointerMove={read} onPointerLeave={() => onPeek(null)} onPointerCancel={() => onPeek(null)}>
      <div className="flex h-9 items-end gap-px">
        {slots.map((s) => (
          <span key={s.minute} className="flex-1 rounded-[1.5px] transition-opacity duration-100" style={{
            height: s.crowd ? `${Math.max(9, s.crowd.level * 100)}%` : 2, background: s.crowd?.color ?? CLOSED_COLOR,
            opacity: peek ? (s === peek ? 1 : 0.28) : s.now ? 1 : s.past || !s.crowd ? 0.18 : 0.5,
          }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11.5px] leading-none text-dim"><span>{hour(slots[0].minute)}</span><span>{hour(slots.at(-1)!.minute + 30)}</span></div>
    </div>
  );
}
