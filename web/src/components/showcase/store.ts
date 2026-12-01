"use client";

import { create } from "zustand";
import { getHealth, newThreadId, postQuery } from "@/lib/api";
import { parseRoute } from "@/lib/pipeline";
import type { HealthResponse, ProxyQueryResponse } from "@/lib/types";

export interface Msg { id: number; q: string; at: number; pending: boolean; res?: ProxyQueryResponse; error?: string; secs?: number; step?: number }
export interface Check { ok: boolean; secs: number; detail: string }

interface State {
  health: HealthResponse | null;
  thread: string;
  msgs: Msg[];
  done: number[];
  busy: boolean;
  check: Check | null;
  checking: boolean;
  refresh: () => Promise<void>;
  newThread: () => void;
  ask: (q: string, step?: number) => Promise<void>;
  runCheck: () => Promise<void>;
}

let seq = 0;
const freshThread = () => `showcase-${newThreadId().slice(0, 6)}`;

export const useShow = create<State>((set, get) => ({
  health: null,
  thread: "",
  msgs: [],
  done: [],
  busy: false,
  check: null,
  checking: false,

  refresh: async () => set({ health: await getHealth() }),
  newThread: () => set({ thread: freshThread(), msgs: [], done: [] }),

  ask: async (raw, step) => {
    const q = raw.trim();
    if (!q || get().busy) return;
    const thread = get().thread || freshThread();
    const id = ++seq;
    const at = performance.now();
    set((s) => ({ thread, busy: true, msgs: [...s.msgs, { id, q, at, pending: true, step }] }));
    const r = await postQuery(q, thread);
    const secs = (performance.now() - at) / 1000;
    const failed = !r.ok || r.data.status === "error";
    set((s) => ({
      busy: false,
      done: step !== undefined && !failed && !s.done.includes(step) ? [...s.done, step] : s.done,
      // a "New conversation" click drops the old thread; don't re-add its late answer
      msgs: s.msgs.map((m) => (m.id === id ? { ...m, pending: false, secs, ...(r.ok ? { res: r.data } : { error: r.error.message }) } : m)),
    }));
  },

  runCheck: async () => {
    if (get().checking) return;
    set({ checking: true });
    const at = performance.now();
    const r = await postQuery(`My name is Check ${Math.round(at)}`, freshThread());
    const secs = (performance.now() - at) / 1000;
    const info = r.ok ? parseRoute(r.data.thought_process, r.data.status, r.data.answer) : null;
    const ok = r.ok && info?.route !== "error" && info?.route !== "guardrails";
    set({ checking: false, check: { ok, secs, detail: r.ok ? (r.data.answer ?? "").slice(0, 120) : r.error.message } });
  },
}));
