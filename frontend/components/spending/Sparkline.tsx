import { areaPath, smoothPath, type Pt } from "./curve";

/** A tiny trend for a category card. Decorative: the card states the numbers in text. */
export function Sparkline({ values, className = "" }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const w = 120, h = 32, max = Math.max(1, ...values);
  const pts: Pt[] = values.map((v, i) => [(i / (values.length - 1)) * w, 2 + (1 - v / max) * (h - 4)]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={`h-8 w-full ${className}`} aria-hidden>
      <path d={areaPath(pts, h)} fill="currentColor" opacity="0.12" />
      <path d={smoothPath(pts)} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}
