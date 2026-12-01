/** Mark: a bright signal core inside a ring of scattered noise points. */
export function Logo({ className = "" }: { className?: string }) {
  const noise = [
    [6, 9], [25, 7], [28, 22], [9, 27], [3, 18], [20, 29], [16, 3], [29, 14],
  ];
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <radialGradient id="logo-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ccfbf1" />
          <stop offset="55%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="#0d1220" stroke="rgb(255 255 255 / 0.08)" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#f43f5e" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="2 2.2" />
      {noise.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.1" fill="#f59e0b" fillOpacity="0.75" />
      ))}
      <circle cx="16" cy="16" r="6" fill="url(#logo-core)" />
      <circle cx="16" cy="16" r="1.9" fill="#f0fdfa" />
    </svg>
  );
}
