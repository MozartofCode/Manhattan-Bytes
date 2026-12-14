/** What every visitor should be able to see: crowds are estimates, whose map this is, and where the small print lives. */
export const ESTIMATES = '/about/#crowds';
export function Fine({ className = '', crowds = true }: { className?: string; /** False where the crowd key already says it. */ crowds?: boolean }) {
  return (
    <p className={`fine ${className}`}>
      {crowds && <a href={ESTIMATES}>Crowds are estimates</a>}
      <span>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a></span>
      <span><a href="/about/#privacy">Privacy</a> and <a href="/about/#terms">terms</a></span>
    </p>
  );
}
