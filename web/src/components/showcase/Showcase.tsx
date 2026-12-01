"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MotionProvider } from "@/components/ui/Reveal";
import { Icon } from "./icons";
import { Tooltip } from "./bits";
import { SETUP, TOTAL_CHUNKS, VIEWS, dateText, go, int, isView, type View } from "./data";
import { useShow } from "./store";
import { Overview } from "./Overview";
import { Architecture } from "./Architecture";
import { Demo } from "./Demo";
import { Datasets } from "./Datasets";
import { Evaluation } from "./Evaluation";
import { Guardrails } from "./Guardrails";
import { Gateway } from "./Gateway";
import { Engineering } from "./Engineering";

const COMPONENTS: Record<View, () => ReactNode> = {
  overview: Overview, architecture: Architecture, demo: Demo, datasets: Datasets,
  evaluation: Evaluation, guardrails: Guardrails, gateway: Gateway, engineering: Engineering,
};

const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
function useView(): View {
  const raw = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "overview");
  return isView(raw) ? raw : "overview";
}

const THEMES = ["auto", "light", "dark"] as const;
type Theme = (typeof THEMES)[number];
const KEY = "showcase-theme";
const readTheme = (): Theme => {
  try {
    const t = localStorage.getItem(KEY);
    return THEMES.find((x) => x === t) ?? "auto";
  } catch {
    return "auto";
  }
};
const onTheme = (cb: () => void) => {
  window.addEventListener(KEY, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(KEY, cb);
    window.removeEventListener("storage", cb);
  };
};
const cycleTheme = () => {
  try {
    localStorage.setItem(KEY, THEMES[(THEMES.indexOf(readTheme()) + 1) % THEMES.length]);
  } catch {
    /* storage blocked: stay on auto */
  }
  window.dispatchEvent(new Event(KEY));
};

export function Showcase() {
  const view = useView();
  const theme = useSyncExternalStore(onTheme, readTheme, (): Theme => "auto");
  const health = useShow((s) => s.health);
  const refresh = useShow((s) => s.refresh);
  const answered = useShow((s) => s.msgs.find((m) => m.res && m.res.status !== "error"));
  const check = useShow((s) => s.check);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => document.visibilityState === "visible" && void refresh(), 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.matches("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= VIEWS.length) go(VIEWS[n - 1][0]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const backend = !health ? "wait" : health.online ? "ok" : "bad";
  const gateway = check ? (check.ok ? "ok" : "bad") : answered ? "ok" : "";
  const Body = COMPONENTS[view];

  return (
    <MotionProvider>
      <div className="sc" data-theme={theme === "auto" ? undefined : theme}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark" aria-hidden>
              <Icon name="search" />
            </span>
            <span>Enterprise Agentic RAG</span>
          </div>
          <div className="status-strip" role="status">
            <span className="pill"><span className={`dot ${backend}`} />{backend === "ok" ? "Backend online" : backend === "bad" ? "Backend offline" : "Checking backend"}</span>
            <span className="pill" data-tip={`Counted on ${dateText(SETUP.indexMeasuredAt)}. The backend has no live count endpoint.`}><span className="dot" />{int(TOTAL_CHUNKS)} chunks</span>
            <span className="pill"><span className={`dot ${gateway}`} />{gateway === "ok" ? "Gateway answered" : gateway === "bad" ? "Gateway failed" : "Gateway not checked"}</span>
          </div>
          <button id="themeBtn" className="icon-btn" onClick={cycleTheme} aria-label={`Theme: ${theme}. Switch theme`}>
            <Icon name={theme === "auto" ? "auto" : theme === "light" ? "sun" : "moon"} size={15} />
            <span>{theme[0].toUpperCase() + theme.slice(1)}</span>
          </button>
        </header>

        <div className="layout">
          <nav className="sidenav" aria-label="Sections">
            {VIEWS.map(([id, label], i) => (
              <button key={id} className={`nav-item ${view === id ? "active" : ""}`} aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>
                <Icon name={id} size={17} />
                <span>{label}</span>
                <span className="nav-key">{i + 1}</span>
              </button>
            ))}
            <div className="nav-foot">
              Press <b>1–8</b> to switch sections.
              <a href="/story">3D story</a>
              <a href="/evals">Eval runner</a>
              <a href="/console">3D console</a>
            </div>
          </nav>
          <main id="main">
            <AnimatePresence mode="wait" initial={false}>
              <motion.section key={view} className="view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <Body />
              </motion.section>
            </AnimatePresence>
          </main>
        </div>
        <Tooltip />
      </div>
    </MotionProvider>
  );
}
