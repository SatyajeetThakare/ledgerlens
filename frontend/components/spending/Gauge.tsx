"use client";

import { useEffect, useState } from "react";
import b from "./board.module.css";

const TICKS = 25;

/** A half dial. `value` is 0 to 1. Decorative: the text beside it states the same number. */
export function Gauge({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setV(Math.min(1, Math.max(0, value))));
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <svg viewBox="0 0 220 122" className="w-full max-w-72" aria-hidden>
      <defs>
        <linearGradient id="gauge-on" gradientUnits="userSpaceOnUse" x1="110" y1="8" x2="110" y2="38">
          <stop stopColor="#7cf0c4" /><stop offset="1" stopColor="#57b8f5" />
        </linearGradient>
      </defs>
      {Array.from({ length: TICKS }, (_, i) => (
        // A hair of slant: a perfectly straight line has no box width for the gradient to fill.
        <line key={i} x1="110" y1="8" x2="110.01" y2="38" strokeWidth="3" strokeLinecap="round" className={b.tick}
          stroke={i / (TICKS - 1) <= v && v > 0 ? "url(#gauge-on)" : "#232f52"} transform={`rotate(${-90 + i * 7.5} 110 112)`} style={{ transitionDelay: `${i * 32}ms` }} />
      ))}
      <g className={b.needle} style={{ transform: `rotate(${-90 + v * 180}deg)`, transformOrigin: "110px 112px" }}>
        <path d="M110 58l4 52a4 4 0 0 1-8 0z" fill="#c8d3ec" />
      </g>
    </svg>
  );
}
