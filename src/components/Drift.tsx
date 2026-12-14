import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SPEED = 16; // pixels a second: slow enough to read, quick enough to notice
const REST = 2500; // how long it waits after a swipe before moving again

/**
 * A tray that slides by on its own and loops. It is a real scroller, so a swipe or wheel
 * works at any time, and it holds still under a pointer, a finger or keyboard focus.
 * With less motion asked for, or too little to fill it, it simply stays put.
 */
export function Drift({ children, down = false, still, className = '', lead = 0 }: { children(copy: boolean): ReactNode; /** Move upwards instead of sideways. */ down?: boolean; still: boolean; className?: string; /** Empty space before the first item, in pixels. */ lead?: number }) {
  const box = useRef<HTMLDivElement>(null); const first = useRef<HTMLDivElement>(null);
  const [fills, setFills] = useState(false);
  useLayoutEffect(() => {
    const check = () => { const b = box.current; const f = first.current; if (b && f) setFills(down ? f.offsetHeight > b.clientHeight : f.offsetWidth > b.clientWidth); };
    check();
    const o = new ResizeObserver(check); o.observe(box.current!); o.observe(first.current!);
    return () => o.disconnect();
  }, [down]);
  const moves = fills && !still;

  useEffect(() => {
    const b = box.current;
    if (!moves || !b) return;
    const read = () => (down ? b.scrollTop : b.scrollLeft);
    let at = read(); let last = 0; let over = false; let touching = false; let until = 0; let frame = 0;
    const tick = (t: number) => {
      if (!first.current) return; // a last frame can land just after it leaves the page
      const dt = Math.min(50, t - last); last = t;
      const loop = down ? first.current!.offsetHeight : first.current!.offsetWidth;
      if (over || touching || t < until || b.querySelector(':focus-visible')) at = read();
      else {
        at += (SPEED * dt) / 1000;
        if (at >= loop + lead) at -= loop; // the second copy looks the same, so this can't be seen
        if (down) b.scrollTop = at; else b.scrollLeft = at;
      }
      frame = requestAnimationFrame(tick);
    };
    const rest = () => { until = performance.now() + REST; };
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') over = true; };
    const leave = () => { over = false; };
    const hold = () => { touching = true; };
    const release = () => { touching = false; rest(); };
    const on: [string, (e: never) => void][] = [['pointerenter', enter], ['pointerleave', leave], ['touchstart', hold], ['touchend', release], ['touchcancel', release], ['wheel', rest]];
    for (const [k, f] of on) b.addEventListener(k, f as unknown as EventListener, { passive: true });
    frame = requestAnimationFrame((t) => { last = t; tick(t); });
    return () => { cancelAnimationFrame(frame); for (const [k, f] of on) b.removeEventListener(k, f as unknown as EventListener); };
  }, [moves, down, lead]);

  const row = down ? '' : 'flex w-max shrink-0';
  return (
    <div ref={box} className={`scroll-none overscroll-contain ${down ? 'overflow-y-auto' : 'flex overflow-x-auto'} ${className}`} style={down ? { paddingTop: lead } : { paddingLeft: lead }}>
      <div ref={first} className={row}>{children(false)}</div>
      {moves && <div aria-hidden className={row}>{children(true)}</div>}
    </div>
  );
}
