import { CROWD_IS_SAMPLE, LEVELS, type Crowd } from '../lib/crowd.ts';

/** A tiny building, filled the way the map fills it. */
export function CrowdMark({ crowd, height = 22 }: { crowd: Crowd | null; height?: number }) {
  return (
    <span aria-hidden className="relative inline-block w-[9px] shrink-0 overflow-hidden rounded-[2px] border border-white/25 bg-white/5" style={{ height }}>
      {crowd && <span className="absolute inset-x-0 bottom-0 transition-[height,background] duration-500" style={{ height: `${Math.round(crowd.level * 100)}%`, background: crowd.color, boxShadow: `0 0 10px ${crowd.color}` }} />}
    </span>
  );
}

export function CrowdKey({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3.5 text-[13px] text-dim ${className}`} role="group" aria-label="How to read the map">
      {LEVELS.map((l, i) => <span key={l.name} className="flex items-center gap-1.5"><CrowdMark height={16} crowd={{ level: [0.25, 0.58, 0.95][i], name: l.name, color: l.color }} />{l.label}</span>)}
      {CROWD_IS_SAMPLE && <span className="border-l border-line pl-3.5">Sample data</span>}
    </div>
  );
}
