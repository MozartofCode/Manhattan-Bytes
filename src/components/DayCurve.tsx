import { type PointerEvent, useId } from 'react';
import { CLOSED_COLOR, type Slot } from '../lib/crowd.ts';

const hour = (m: number) => { const h = Math.floor(m / 60) % 24; const mm = m % 60; return `${h % 12 || 12}${mm ? `:${mm}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const W = 1000; const H = 48; const TOP = 7;

/**
 * Today's crowd as one line from opening to closing, running edge to edge like a horizon.
 * Slide along it to read any hour. The words above say the same thing, so it's hidden from screen readers.
 */
export function DayCurve({ slots, level, minute, color, peek, onPeek }: { slots: Slot[]; level: number | null; minute: number; color: string; peek: Slot | null; onPeek(s: Slot | null): void }) {
  const id = useId();
  const first = slots[0].minute; const last = slots.at(-1)!.minute;
  const x = (m: number) => Math.min(W, Math.max(0, ((m - first) / Math.max(30, last - first)) * W));
  const y = (l: number) => H - l * (H - TOP);
  const pts = slots.map((s) => [x(s.minute), y(s.crowd?.level ?? 0)] as const);
  // Catmull-Rom through every half hour, so the line flows instead of stepping.
  const line = pts.reduce((d, [px, py], i) => {
    if (!i) return `M${px},${py}`;
    const [ax, ay] = pts[i - 1]; const [bx, by] = pts[i - 2] ?? pts[i - 1]; const [cx, cy] = pts[i + 1] ?? pts[i];
    const keep = (v: number) => Math.min(H, Math.max(TOP, v));
    return `${d}C${ax + (px - bx) / 6},${keep(ay + (py - by) / 6)} ${px - (cx - ax) / 6},${keep(py - (cy - ay) / 6)} ${px},${py}`;
  }, '');
  const nowX = level === null ? 0 : x(minute);
  const dot = peek ? { at: x(peek.minute), level: peek.crowd?.level ?? 0 } : level === null ? null : { at: nowX, level };
  const read = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPeek(slots[Math.min(slots.length - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (slots.length - 1))))]);
  };
  const part = (from: number, to: number, opacity: number) => (
    <svg x={from} width={Math.max(0, to - from)} height={H + 2} viewBox={`${from} 0 ${Math.max(1, to - from)} ${H + 2}`} preserveAspectRatio="none" opacity={opacity}>
      <path d={line} fill="none" stroke={`url(#${id}s)`} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
  return (
    <div aria-hidden className="cursor-crosshair touch-pan-y select-none" onPointerDown={read} onPointerMove={read} onPointerLeave={() => onPeek(null)} onPointerCancel={() => onPeek(null)}>
      <div className="relative" style={{ height: H + 2 }}>
        <svg className="block size-full" viewBox={`0 0 ${W} ${H + 2}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1={0} x2={W} y1={0} y2={0}>{slots.map((s) => <stop key={s.minute} offset={x(s.minute) / W} stopColor={s.crowd?.color ?? CLOSED_COLOR} />)}</linearGradient>
            <linearGradient id={`${id}f`} x1={0} x2={0} y1={0} y2={1}><stop offset={0} stopColor={color} stopOpacity={0.14} /><stop offset={1} stopColor={color} stopOpacity={0} /></linearGradient>
          </defs>
          <path d={`${line}L${W},${H + 2}L0,${H + 2}Z`} fill={`url(#${id}f)`} />
          {part(0, nowX, 0.3)}{part(nowX, W, 1)}
        </svg>
        {dot && <span className="pointer-events-none absolute size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] bg-ink" style={{ left: `clamp(8px, ${(dot.at / W) * 100}%, calc(100% - 8px))`, top: y(dot.level), borderColor: color, boxShadow: `0 0 14px ${color}` }} />}
      </div>
      <div className="flex justify-between px-5 pt-1.5 pb-2.5 text-[12px] leading-none text-dim"><span>Opens {hour(first)}</span><span>Closes {hour(last + 30)}</span></div>
    </div>
  );
}
