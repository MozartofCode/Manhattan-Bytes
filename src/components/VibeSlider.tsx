export function VibeSlider({ value, onChange }: { value: number; onChange(v: number): void }) {
  const pct = (value + 1) * 50;
  const [a, b] = pct < 50 ? [pct, 50] : [50, pct];
  const track = `linear-gradient(90deg, rgba(255,255,255,.13) ${a}%, var(--accent) ${a}%, var(--accent) ${b}%, rgba(255,255,255,.13) ${b}%)`;
  const spoken = value === 0 ? 'No preference' : `${Math.abs(value) > 0.6 ? 'Strongly' : 'Leaning'} ${value < 0 ? 'casual and cheap' : 'special occasion'}`;
  return (
    <div>
      <input
        type="range" min={-1} max={1} step={0.1} value={value} className="vibe" style={{ ['--track' as string]: track }}
        aria-label="Vibe, from casual and cheap to special occasion" aria-valuetext={spoken}
        onChange={(e) => { const v = +e.target.value; onChange(Math.abs(v) < 0.15 ? 0 : v); }} onDoubleClick={() => onChange(0)}
      />
      <div className="flex justify-between text-[12.5px] text-dim" aria-hidden>
        <span className={value < 0 ? 'text-text' : ''}>Casual and cheap</span>
        <span className={value > 0 ? 'text-text' : ''}>Special occasion</span>
      </div>
    </div>
  );
}
