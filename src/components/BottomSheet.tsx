import { type PointerEvent, type ReactNode, useEffect, useRef } from 'react';
import { animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';

export type Snap = 'peek' | 'half' | 'full';
export const PEEK = 232;
/** Just the search box and filters, when there is nothing to list under them. */
const EMPTY = 250;
/** Visible height of each snap point, in px. */
export const snapHeight = (s: Snap, vh: number, empty = false) => (s === 'peek' ? PEEK : empty ? EMPTY : s === 'half' ? Math.max(Math.round(vh * 0.56), Math.min(500, vh - 220)) : vh - 64);

interface Props { snap: Snap; vh: number; /** Nothing matches, so there is no list. */ empty: boolean; reducedMotion: boolean; onSnap(s: Snap): void; children: ReactNode }

/** Mobile sheet. Drag the top area between three snap points; the map stays live above it. */
export function BottomSheet({ snap, vh, empty, reducedMotion, onSnap, children }: Props) {
  const max = snapHeight('full', vh);
  const y = useMotionValue(max - snapHeight(snap, vh, empty));
  const hidden = useTransform(y, (v) => `${Math.max(0, v)}px`);
  const controls = useDragControls();
  const moved = useRef(false);
  useEffect(() => {
    const to = max - snapHeight(snap, vh, empty);
    if (reducedMotion) { y.set(to); return; }
    const a = animate(y, to, { type: 'spring', stiffness: 380, damping: 38 });
    return () => a.stop();
  }, [snap, vh, empty, max, reducedMotion, y]);

  const order: Snap[] = ['peek', 'half', 'full'];
  return (
    <motion.div
      className="glass absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-[560px] flex-col rounded-t-[22px] border-b-0" style={{ height: max, y }}
      drag="y" dragListener={false} dragControls={controls} dragConstraints={{ top: 0, bottom: max - PEEK }} dragElastic={0.06} dragMomentum={false}
      onDragStart={() => { moved.current = true; }}
      onDragEnd={(_, info) => {
        const shown = max - y.get() - info.velocity.y * 0.18;
        const next = order.reduce((a, b) => (Math.abs(snapHeight(b, vh, empty) - shown) < Math.abs(snapHeight(a, vh, empty) - shown) ? b : a));
        if (next === snap) animate(y, max - snapHeight(next, vh, empty), { type: 'spring', stiffness: 380, damping: 38 });
        onSnap(next);
        setTimeout(() => { moved.current = false; }, 0);
      }}
    >
      <button
        type="button" className="flex h-7 w-full shrink-0 touch-none items-center justify-center" aria-label={snap === 'full' ? 'Collapse panel' : 'Expand panel'}
        onPointerDown={(e: PointerEvent) => controls.start(e)}
        onClick={() => { if (!moved.current) onSnap(snap === 'full' ? 'peek' : order[order.indexOf(snap) + 1]); }}
      ><span className="h-1 w-10 rounded-full bg-white/25" /></button>
      <div className="flex min-h-0 flex-1 flex-col">{children}<motion.div aria-hidden className="shrink-0" style={{ height: hidden }} /></div>
    </motion.div>
  );
}
