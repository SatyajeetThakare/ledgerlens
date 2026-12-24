import { groupRank } from "@/shared/categoryGroups";

/** Shared Tailwind class strings so pages stay consistent. */
export const input = "rounded-xl border border-zinc-700 bg-zinc-950/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none transition-colors focus:border-emerald-400";
export const button = "rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40";
export const card = "rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4";

/** A steady colour per category: the step spreads neighbouring ids around the wheel. */
export const categoryHue = (id: number | null) => ((id ?? 0) * 137) % 360;

/** A steady colour per category group, spread around the wheel in the map's order. */
export const groupHue = (id: string) => (groupRank(id) * 67 + 150) % 360;
