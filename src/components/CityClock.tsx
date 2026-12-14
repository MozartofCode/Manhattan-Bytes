import { useMemo } from 'react';
import { Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { clock, type Moment } from '../lib/hours.ts';
import { phaseAt, skyAt, type Phase, type sunTimes } from '../lib/sky.ts';

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The slider's day runs 6 am to 6 am, so a night out stays in one piece. */
const START = 360;
const ICONS: Record<Phase, typeof Sun> = { night: Moon, sunrise: Sunrise, day: Sun, sunset: Sunset };

/** Splits a moment into the evening it belongs to and its place on the slider. */
const toDial = ({ day, minute }: Moment) => (minute < START ? { day: (day + 6) % 7, value: minute + 1440 } : { day, value: minute });
const fromDial = (day: number, value: number): Moment => (value >= 1440 ? { day: (day + 1) % 7, minute: value - 1440 } : { day, minute: value });
export const spokenTime = (m: Moment) => `${NAMES[m.day]} ${clock(m.minute)}`;

interface Props { now: Moment; live: Moment; away: boolean; sun: ReturnType<typeof sunTimes>; openCount: number; onChange(m: Moment | null): void;
  /** Phones: the slider gets its own row, and the clock can be put away. */
  onClose?(): void; className?: string }

/** New York time as a dial: live by default, or dragged to any hour of the coming week. */
export function CityClock({ now, live, away, sun, openCount, onChange, onClose, className = '' }: Props) {
  const dial = toDial(now);
  const today = toDial(live).day;
  const Icon = ICONS[phaseAt(now.minute, sun)];
  const track = useMemo(() => `linear-gradient(90deg, ${Array.from({ length: 49 }, (_, i) => skyAt((START + i * 30) % 1440, sun).track).join(',')})`, [sun]);
  return (
    <div role="group" aria-label="Time in New York" className={`glass flex items-center ${onClose ? 'flex-wrap gap-x-2.5 gap-y-1 rounded-[22px] py-2 pr-2 pl-4' : 'h-14 gap-3.5 rounded-full pr-3 pl-4'} ${className}`}>
      <Icon aria-hidden size={19} className="shrink-0" style={{ color: skyAt(now.minute, sun).shore }} />
      <div className={`shrink-0 leading-tight ${onClose ? 'flex-1' : 'w-[82px]'}`}>
        <p className="text-[16px] font-medium tabular-nums">{clock(now.minute)}</p>
        <p className="text-[12.5px] whitespace-nowrap text-dim tabular-nums">{openCount} open</p>
      </div>
      <input
        type="range" min={START} max={START + 1425} step={15} value={Math.floor(dial.value / 15) * 15} className={`slide daylight min-w-0 ${onClose ? 'order-last !h-11 basis-full !w-auto mr-2' : 'flex-1'}`} style={{ ['--track' as string]: track }}
        aria-label="Time of day" aria-valuetext={`${spokenTime(now)}, ${openCount} places open`}
        onChange={(e) => onChange(fromDial(dial.day, +e.target.value))}
      />
      <select aria-label="Day" value={dial.day} onChange={(e) => onChange(fromDial(+e.target.value, dial.value))} className="h-9 shrink-0 cursor-pointer appearance-none rounded-full bg-white/[0.06] px-3 text-center text-[13.5px] text-text hover:bg-white/10 [&>option]:bg-[#10141f]">
        {NAMES.map((_, i) => (today + i) % 7).map((d) => <option key={d} value={d}>{d === today ? 'Today' : NAMES[d].slice(0, 3)}</option>)}
      </select>
      {away && <button type="button" className="h-9 shrink-0 rounded-full bg-accent px-3.5 text-[13.5px] font-medium text-white hover:brightness-110" onClick={() => onChange(null)}>Now</button>}
      {onClose && <button type="button" className="icon-btn shrink-0" aria-label="Hide the clock" onClick={onClose}><X size={18} /></button>}
    </div>
  );
}
