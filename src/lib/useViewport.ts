import { useEffect, useState } from 'react';

export function useViewport() {
  const read = () => ({ vw: window.innerWidth, vh: window.innerHeight });
  const [v, set] = useState(read);
  useEffect(() => { const on = () => set(read()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return v;
}
export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)';
  const [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}
