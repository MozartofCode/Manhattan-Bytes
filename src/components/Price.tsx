export function Price({ level }: { level: number }) {
  return (
    <span role="img" aria-label={`Price ${level} of 4`} className="tracking-wide">
      <span aria-hidden>{'$'.repeat(level)}</span><span aria-hidden className="opacity-30">{'$'.repeat(4 - level)}</span>
    </span>
  );
}
