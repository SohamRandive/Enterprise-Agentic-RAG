/* Icon paths from the original showcase page (MIT, see THIRD_PARTY_LICENSES.md). */
const P: Record<string, string[]> = {
  overview: ["M3 12 12 3l9 9", "M5 10v10h14V10"],
  architecture: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M8.5 14h7v7h-7z", "M6.5 10v2h11v-2M12 12v2"],
  demo: ["M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"],
  datasets: ["M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z", "M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"],
  evaluation: ["M4 20V10M10 20V4M16 20v-7M22 20H2"],
  guardrails: ["M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"],
  gateway: ["M4 7h11M4 17h11", "m15 4 3 3-3 3M15 14l3 3-3 3"],
  engineering: ["M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"],
  check: ["m5 12 5 5 9-10"],
  x: ["M6 6l12 12M18 6 6 18"],
  brain: ["M3 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M7 12h3c2 0 3-1 4-3l3-3M10 12c2 0 3 1 4 3l3 3"],
  search: ["M4 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0", "m20 20-3.5-3.5"],
  sort: ["M3 6h18M6 12h12M10 18h4"],
  bolt: ["M13 2 4 14h7l-1 8 9-12h-7z"],
  route: ["M4 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"],
  memory: ["M4 4h16v16H4z", "M9 9h6v6H9z"],
  user: ["M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0", "M4 21c0-4 3.6-7 8-7s8 3 8 7"],
  sun: ["M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0", "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
  moon: ["M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"],
  auto: ["M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0", "M12 3v18M12 3a9 9 0 0 1 0 18"],
  copy: ["M9 9h12v12H9z", "M5 15V5a2 2 0 0 1 2-2h10"],
  alert: ["M12 3 2 21h20z", "M12 10v5M12 18h0"],
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: "none" }}>
      {(P[name] ?? P.check).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
