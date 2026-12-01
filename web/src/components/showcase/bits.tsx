"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Icon } from "./icons";

export function Head({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="view-head">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}

export function Card({ title, sub, action, children, style }: { title?: string; sub?: ReactNode; action?: ReactNode; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div className="card" style={style}>
      {title && (
        <div className="card-head">
          <div>
            <h2>{title}</h2>
            {sub && <p className="sub">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export const Tile = ({ label, value, note, flat }: { label: string; value: string; note: string; flat?: boolean }) => (
  <div className="card tile" style={flat ? { boxShadow: "none", background: "var(--surface-2)", border: 0 } : undefined}>
    <div className="tile-label">{label}</div>
    <div className="tile-value" style={flat ? { fontSize: 26 } : undefined}>{value}</div>
    <div className="tile-note">{note}</div>
  </div>
);

export const Chip = ({ tone = "", icon, children }: { tone?: "" | "good" | "bad" | "warn" | "info"; icon?: string; children: ReactNode }) => (
  <span className={`chip ${tone}`}>
    {icon && <Icon name={icon} size={12} />}
    {children}
  </span>
);

export const Mine = ({ when }: { when: string }) => <Chip tone="info">Measured {when}</Chip>;

export const Row = ({ dot, label, children }: { dot: "ok" | "bad" | "wait" | ""; label: string; children: ReactNode }) => (
  <div className="status-row">
    <span className={`dot ${dot}`} />
    <span className="label">{label}</span>
    <span className="detail">{children}</span>
  </div>
);

export const Legend = ({ items }: { items: [string, string][] }) => (
  <div className="legend">
    {items.map(([c, l]) => (
      <span key={l}>
        <i className="swatch" style={{ background: c }} />
        {l}
      </span>
    ))}
  </div>
);

const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const Grid = () => (
  <div className="gridlines">
    {TICKS.map((t) => (
      <i key={t} style={{ left: `${t * 100}%` }} />
    ))}
  </div>
);
export const Axis = () => (
  <div className="axis">
    <span />
    <div className="axis-ticks">
      {TICKS.map((t) => (
        <span key={t} style={{ left: `${t * 100}%` }}>{t.toFixed(1)}</span>
      ))}
    </div>
  </div>
);

/** One or two bars on a shared 0–1 axis. CSS reserves label space right of 1.0 so bar lengths stay true. */
export function Bars({ label, note, values, tips, pending }: { label: string; note?: string; values: (number | null)[]; tips: string[]; pending?: string }) {
  return (
    <div className="group-row">
      <div className="hbar-label">
        {label}
        {note && <span className="muted">{note}</span>}
      </div>
      <div className="group-bars">
        <Grid />
        {values.map((v, i) => (
          <div key={i} className="hbar-track" style={{ height: 22 }} data-tip={tips[i]} tabIndex={0}>
            {v === null ? (
              <span className="hbar-pending">{pending}</span>
            ) : (
              <>
                <div className={`hbar-fill ${i ? "s2" : ""}`} style={{ width: `${v * 100}%` }} />
                <span className="hbar-value">{v.toFixed(2)}</span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Table({ head, rows, num = [] }: { head: string[]; rows: ReactNode[][]; num?: number[] }) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className={num.includes(i) ? "num" : undefined}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={num.includes(j) ? "num" : undefined}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Fold({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="sources" style={{ marginTop: 14, border: "1px solid var(--border)", borderRadius: 12 }}>
      <summary>{summary}</summary>
      <div style={{ padding: "0 16px 14px" }}>{children}</div>
    </details>
  );
}

/** One tooltip for every [data-tip] element, for mouse and keyboard focus. Text only, never HTML. */
export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current;
    if (!tip) return;
    const find = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>("[data-tip]") : null);
    const place = (x: number, y: number) => {
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      tip.style.left = `${x + 14 + w > innerWidth - 8 ? x - w - 14 : x + 14}px`;
      tip.style.top = `${y + 14 + h > innerHeight - 8 ? y - h - 14 : y + 14}px`;
    };
    const over = (e: Event) => {
      const el = find(e.target);
      tip.classList.toggle("show", !!el);
      if (!el) return;
      tip.textContent = el.dataset.tip ?? "";
      if (e.type === "focusin") {
        const r = el.getBoundingClientRect();
        place(r.left + r.width / 2, r.bottom);
      }
    };
    const move = (e: PointerEvent) => tip.classList.contains("show") && place(e.clientX, e.clientY);
    const hide = () => tip.classList.remove("show");
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("pointermove", move);
    document.addEventListener("focusout", hide);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("focusout", hide);
    };
  }, []);
  return <div ref={ref} className="tooltip" role="tooltip" />;
}
