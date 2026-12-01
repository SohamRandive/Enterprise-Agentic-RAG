"use client";

import { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { MotionProvider } from "@/components/ui/Reveal";
import { useConsole, type AssistantTurn } from "@/lib/console-store";
import { Chat } from "./Chat";
import { Inspector } from "./Inspector";
import { HealthPill, Sidebar, useHealth } from "./Sidebar";

export function ConsoleApp() {
  const { health, refresh } = useHealth();
  const ensureThread = useConsole((s) => s.ensureThread);
  const threadId = useConsole((s) => s.threadId);
  const clear = useConsole((s) => s.clear);
  const inspectorRef = useRef<HTMLDivElement>(null);

  const selected = useConsole((s) => {
    const assistants = s.turns.filter((t): t is AssistantTurn => t.role === "assistant");
    return assistants.find((t) => t.id === s.selectedId) ?? assistants.at(-1) ?? null;
  });

  useEffect(() => {
    void Promise.resolve(useConsole.persist.rehydrate()).then(() => ensureThread());
  }, [ensureThread]);

  const scrollToInspector = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) inspectorRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <MotionProvider>
      <main id="main" className="mx-auto grid max-w-[1600px] gap-3 px-3 pb-3 pt-20 sm:px-4 lg:h-dvh lg:grid-cols-[260px_minmax(0,1fr)_420px] xl:grid-cols-[280px_minmax(0,1fr)_480px]">
        {/* Compact status bar below lg — the full sidebar is too tall for small screens */}
        <div className="panel flex items-center gap-3 px-4 py-2.5 lg:hidden">
          <HealthPill health={health} />
          <span className="ml-auto font-mono text-[11px] text-ink-500">mem {threadId.slice(0, 8)}</span>
          <button onClick={clear} className="rounded p-1.5 text-ink-400 hover:text-white" aria-label="Clear history and memory">
            <Trash2 className="size-4" />
          </button>
        </div>
        <div className="hidden min-h-0 lg:flex">
          <Sidebar health={health} onRefresh={refresh} />
        </div>
        <Chat health={health} onInspect={scrollToInspector} />
        <div ref={inspectorRef} className="min-h-0 scroll-mt-20 lg:flex lg:flex-col">
          <Inspector turn={selected} />
        </div>
      </main>
    </MotionProvider>
  );
}
