"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/", label: "Showcase" },
  { href: "/story", label: "3D story" },
    { href: "/console", label: "Console" },
  { href: "/evals", label: "Evals" },
] as const;

export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/SohamRandive/Enterprise-Agentic-RAG";

export function Nav() {
  const path = usePathname();
  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between gap-4 rounded-full border border-white/[0.07] bg-ink-950/60 px-3 py-2 backdrop-blur-xl sm:px-4">
        <Link href="/" className="flex items-center gap-2.5 rounded-full pr-2" aria-label="Enterprise Agentic RAG home">
          <Logo className="size-7" />
          <span className="hidden font-display text-[15px] font-semibold tracking-tight sm:inline">
            Agentic<span className="text-signal">RAG</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-0.5 text-[13px]">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : !l.href.includes("#") && path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 transition-colors ${
                  active ? "bg-white/[0.08] text-white" : "text-ink-300 hover:text-white"
                } ${l.href.includes("#") ? "hidden md:inline-flex" : ""}`}
              >
                {l.label}
              </Link>
            );
          })}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-1 rounded-full p-2 text-ink-300 transition-colors hover:text-white"
            aria-label="Source on GitHub"
          >
            <GithubMark className="size-4" />
          </a>
        </nav>
      </div>
    </header>
  );
}

export function GithubMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
