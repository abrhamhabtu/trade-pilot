"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Check, Code2, Copy, FunctionSquare, Search, Sparkles } from "lucide-react";
import { DB_VERSIONS, generateVwapDbPineV6, type DbSuiteVersion } from "@/lib/vision/vwapDbSuite";

export interface IndicatorState {
  vwap: boolean;
  onVwap: boolean;
  vwapDb: boolean;
  vwapDbVersion: DbSuiteVersion;
  sr: boolean;
  orb: boolean;
  orbMinutes: 15 | 30;
  liquidity: boolean;
  fvg: boolean;
  emas: number[];
}

interface SavedPine {
  id: string;
  name: string;
  code: string;
  author?: string;
  tags?: string[];
}

const BUILTINS: {
  key: "vwap" | "onVwap" | "vwapDb" | "orb" | "sr" | "liquidity" | "fvg";
  name: string;
  desc: string;
  dot: string;
  tag: string;
}[] = [
  { key: "vwap", name: "NY Session VWAP", desc: "Volume-weighted average price anchored to 09:30 ET", dot: "bg-[#38bdf8]", tag: "Trend" },
  { key: "onVwap", name: "Overnight VWAP", desc: "18:00–09:30 ET Globex VWAP, frozen at NY open", dot: "bg-[#a855f7]", tag: "Trend" },
  { key: "vwapDb", name: "VWAP Double Break Suite", desc: "DB / DB2, white trigger candle, $325 cap, 2R boxes & ✓", dot: "bg-[#22c55e]", tag: "Suite" },
  { key: "orb", name: "Opening Range (ORB)", desc: "Per-session gold high/low range (30m or 15m NY open)", dot: "bg-[#facc15]", tag: "Levels" },
  { key: "sr", name: "S/R Channels", desc: "PDH, PDL, ONH, ONL + auto swing support & resistance", dot: "bg-[#f59e0b]", tag: "Levels" },
  { key: "fvg", name: "Fair Value Gaps (FVG)", desc: "Unfilled 3-candle bullish & bearish imbalances", dot: "bg-[#38bdf8]", tag: "SMC" },
  { key: "liquidity", name: "Liquidity Zones", desc: "Buy-side (BSL) & sell-side (SSL) swing pools", dot: "bg-[#a78bfa]", tag: "SMC" },
];

const MA_OPTIONS: { len: number; label: string; color: string; dot: string }[] = [
  { len: 9, label: "EMA 9", color: "#22d3ee", dot: "bg-[#22d3ee]" },
  { len: 20, label: "EMA 20", color: "#facc15", dot: "bg-[#facc15]" },
  { len: 50, label: "EMA 50", color: "#a78bfa", dot: "bg-[#a78bfa]" },
  { len: 200, label: "SMA 200", color: "#f472b6", dot: "bg-[#f472b6]" },
];

/** Map a saved Pine script's code/title to the matching native chart overlays. */
function overlaysForPine(script: SavedPine): Partial<IndicatorState> {
  const hay = `${script.name} ${script.code}`.toLowerCase();
  const patch: Partial<IndicatorState> = {};
  if (/double.?break|\bdb\b/.test(hay)) {
    patch.vwap = true;
    patch.vwapDb = true;
    patch.orb = true;
  }
  if (/overnight.*vwap|onvwap/.test(hay)) patch.onVwap = true;
  if (/vwap/.test(hay)) patch.vwap = true;
  if (/opening.?range|\borb\b/.test(hay)) patch.orb = true;
  if (/sr.?channel|support|resistance|\bpdh\b|\bpdl\b/.test(hay)) patch.sr = true;
  if (/\bfvg\b|fair.?value/.test(hay)) patch.fvg = true;
  if (/liquidity|sweep/.test(hay)) patch.liquidity = true;
  const detectedMAs: number[] = [];
  if (/\bema\s*\([^)]*,\s*9\b|ema9/i.test(hay)) detectedMAs.push(9);
  if (/\bema\s*\([^)]*,\s*20\b|ema20/i.test(hay)) detectedMAs.push(20);
  if (/\bema\s*\([^)]*,\s*50\b|ema50/i.test(hay)) detectedMAs.push(50);
  if (/\bsma\s*\([^)]*,\s*200\b|sma200|ema200/i.test(hay)) detectedMAs.push(200);
  if (detectedMAs.length) patch.emas = detectedMAs;
  if (!Object.keys(patch).length) patch.vwap = true;
  return patch;
}

export function ReplayIndicators({
  state,
  onChange,
}: {
  state: IndicatorState;
  onChange: (next: IndicatorState) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pines, setPines] = useState<SavedPine[]>([]);
  const [appliedPineId, setAppliedPineId] = useState<string | null>(null);
  const [copiedVer, setCopiedVer] = useState<DbSuiteVersion | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/pine", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (Array.isArray(j?.scripts)) setPines(j.scripts);
        else if (Array.isArray(j)) setPines(j);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const activeCount =
    Number(state.vwap) +
    Number(state.onVwap) +
    Number(state.vwapDb) +
    Number(state.sr) +
    Number(state.orb) +
    Number(state.liquidity) +
    Number(state.fvg) +
    state.emas.length;

  const q = query.trim().toLowerCase();
  const filteredBuiltins = useMemo(
    () => (q ? BUILTINS.filter((b) => `${b.name} ${b.desc} ${b.tag}`.toLowerCase().includes(q)) : BUILTINS),
    [q],
  );
  const filteredMAs = useMemo(
    () => (q ? MA_OPTIONS.filter((m) => m.label.toLowerCase().includes(q)) : MA_OPTIONS),
    [q],
  );
  const filteredPines = useMemo(
    () => (q ? pines.filter((p) => `${p.name} ${p.author ?? ""}`.toLowerCase().includes(q)) : pines),
    [pines, q],
  );

  const toggleMa = (len: number) => {
    const has = state.emas.includes(len);
    onChange({
      ...state,
      emas: has ? state.emas.filter((x) => x !== len) : [...state.emas, len].sort((a, b) => a - b),
    });
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ring-1 transition",
          open
            ? "bg-[#5AC8FA]/20 text-[#5AC8FA] ring-[#5AC8FA]/45"
            : "bg-white/[0.06] text-white/85 ring-white/[0.1] hover:bg-white/[0.12] hover:text-white",
        )}
      >
        <FunctionSquare className="h-3.5 w-3.5 text-[#5AC8FA]" />
        Indicators
        {activeCount > 0 && (
          <span className="rounded-full bg-[#5AC8FA]/20 px-1.5 py-0.2 font-mono text-[10px] text-[#7dd3fc]">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[90] mt-2 w-[356px] overflow-hidden rounded-[22px] border border-white/[0.15] bg-[#111318] shadow-[0_28px_80px_rgba(0,0,0,0.96)]">
          {/* Search */}
          <div className="flex items-center gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search VWAP, DB, ORB, EMA, Pine…"
              className="w-full bg-transparent text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          <div className="max-h-[420px] space-y-3 overflow-y-auto p-3 [scrollbar-width:thin]">
            {/* Core Indicators */}
            {filteredBuiltins.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  Built-in Indicators
                </p>
                <div className="space-y-1">
                  {filteredBuiltins.map((item) => {
                    const on = state[item.key];
                    const activeDbMeta = DB_VERSIONS.find((v) => v.id === state.vwapDbVersion) ?? DB_VERSIONS[0];
                    return (
                      <div key={item.key} className={clsx("rounded-xl transition", on ? "bg-white/[0.06] ring-1 ring-white/[0.12]" : "")}>
                        <button
                          type="button"
                          onClick={() => onChange({ ...state, [item.key]: !on })}
                          className={clsx(
                            "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition",
                            !on && "hover:bg-white/[0.04]",
                          )}
                        >
                          <span className={clsx("h-2 w-2 shrink-0 rounded-full", item.dot, !on && "opacity-35")} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
                              {item.name}
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-medium text-zinc-400">
                                {item.tag}
                              </span>
                            </span>
                            <span className="block truncate text-[11px] text-zinc-400">{item.desc}</span>
                          </span>
                          <span
                            className={clsx(
                              "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition",
                              on ? "border-[#30D158] bg-[#30D158]/20 text-[#30D158]" : "border-white/[0.12] text-transparent",
                            )}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </button>

                        {/* VWAP Double Break Suite Version Switcher + 1-Click Copy Pine v6 */}
                        {item.key === "vwapDb" && (
                          <div className="border-t border-white/[0.07] px-2.5 pb-2.5 pt-2">
                            <div className="grid grid-cols-3 gap-1">
                              {DB_VERSIONS.map((v) => {
                                const sel = state.vwapDbVersion === v.id;
                                return (
                                  <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => onChange({ ...state, vwapDb: true, vwapDbVersion: v.id })}
                                    className={clsx(
                                      "rounded-lg border px-2 py-1.5 text-left transition",
                                      sel
                                        ? "border-[#30D158]/50 bg-[#30D158]/15 text-white"
                                        : "border-white/[0.07] bg-black/30 text-zinc-400 hover:border-white/[0.15] hover:text-zinc-200",
                                    )}
                                  >
                                    <span className="block text-[11px] font-bold">{v.short}</span>
                                    <span className={clsx("block font-mono text-[9.5px]", v.id === "v1" ? "text-rose-400" : "text-[#30D158]")}>
                                      {v.badge.split(" · ")[0]}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 text-[10.5px] leading-snug text-zinc-400">{activeDbMeta.stats}</p>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(generateVwapDbPineV6(state.vwapDbVersion));
                                setCopiedVer(state.vwapDbVersion);
                                window.setTimeout(() => setCopiedVer(null), 2000);
                              }}
                              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#30D158] px-3 py-1.5 text-[11.5px] font-bold text-black transition hover:brightness-105"
                            >
                              {copiedVer === state.vwapDbVersion ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedVer === state.vwapDbVersion
                                ? `Copied ${activeDbMeta.short} Pine v6 — paste in TradingView!`
                                : `Copy ${activeDbMeta.short} Pine v6 for TradingView`}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Moving Averages */}
            {filteredMAs.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  Moving Averages
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredMAs.map((ma) => {
                    const on = state.emas.includes(ma.len);
                    return (
                      <button
                        key={ma.len}
                        type="button"
                        onClick={() => toggleMa(ma.len)}
                        className={clsx(
                          "flex items-center justify-between rounded-xl border px-2.5 py-2 text-[12px] font-semibold transition",
                          on
                            ? "border-white/[0.18] bg-white/[0.09] text-white"
                            : "border-white/[0.06] bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200",
                        )}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className={clsx("h-2 w-2 rounded-full", ma.dot, !on && "opacity-40")} />
                          {ma.label}
                        </span>
                        {on && <Check className="h-3.5 w-3.5 text-[#30D158]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Saved Pine Scripts */}
            {filteredPines.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  <Code2 className="h-3 w-3" /> Your Saved Pine Scripts
                </p>
                <div className="space-y-1">
                  {filteredPines.map((p) => {
                    const active = appliedPineId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          const patch = overlaysForPine(p);
                          onChange({
                            ...state,
                            ...patch,
                            emas: patch.emas ? [...new Set([...state.emas, ...patch.emas])].sort((a, b) => a - b) : state.emas,
                          });
                          setAppliedPineId(p.id);
                        }}
                        className={clsx(
                          "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition",
                          active ? "bg-[#5AC8FA]/12 ring-1 ring-[#5AC8FA]/35" : "hover:bg-white/[0.05]",
                        )}
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#5AC8FA]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] font-semibold text-white">{p.name}</span>
                          <span className="block truncate text-[10.5px] text-zinc-500">
                            {p.author ? `by ${p.author} · ` : ""}Click to apply matching chart overlays
                          </span>
                        </span>
                        {active && <Check className="h-3.5 w-3.5 text-[#5AC8FA]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
