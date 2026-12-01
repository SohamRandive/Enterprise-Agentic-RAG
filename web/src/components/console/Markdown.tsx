"use client";

import { memo, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const MdBlock = memo(function MdBlock({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noreferrer noopener">
            {children}
          </a>
        ),
      }}
    >
      {text}
    </ReactMarkdown>
  );
});

/**
 * Renders the backend answer as markdown. When `animate` is set, reveals it progressively —
 * the Streamlit UI does the same character stream; this one is time-boxed and skippable.
 */
export function Markdown({ text, animate, onDone }: { text: string; animate: boolean; onDone?: () => void }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const done = useRef(!animate);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!animate) return;
    const total = text.length;
    const duration = Math.min(2200, Math.max(500, total * 6));
    const start = performance.now();
    let last = 0;
    let raf = requestAnimationFrame(function tick(now) {
      const n = Math.min(total, Math.ceil(((now - start) / duration) * total));
      if (n === total || now - last > 33) {
        last = now;
        setShown(n);
      }
      if (n < total) raf = requestAnimationFrame(tick);
      else if (!done.current) {
        done.current = true;
        onDoneRef.current?.();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [animate, text]);

  const skip = () => {
    if (shown < text.length) {
      setShown(text.length);
      if (!done.current) {
        done.current = true;
        onDoneRef.current?.();
      }
    }
  };

  const partial = shown < text.length;
  return (
    <div className="prose-answer" onClick={partial ? skip : undefined} title={partial ? "Click to show the full answer" : undefined}>
      <MdBlock text={partial ? text.slice(0, shown) : text} />
      {partial && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-blink bg-signal/80" aria-hidden />}
    </div>
  );
}
