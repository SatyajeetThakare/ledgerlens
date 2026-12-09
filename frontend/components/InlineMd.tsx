import { Fragment } from "react";

/**
 * Renders the inline markdown used in the docs: **bold**, `code` and [text](url). Links to other repo docs
 * (not http) are shown as code, since they are files, not pages.
 */
export function InlineMd({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`"))
          return <code key={i} className="rounded bg-black/5 px-1 text-[0.85em] dark:bg-white/10">{p.slice(1, -1)}</code>;
        const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          return /^https?:/.test(link[2]) ? (
            <a key={i} href={link[2]} className="underline decoration-amber-500/60 underline-offset-2" target="_blank" rel="noreferrer">{link[1]}</a>
          ) : (
            <code key={i} className="rounded bg-black/5 px-1 text-[0.85em] dark:bg-white/10">{link[1]}</code>
          );
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}
