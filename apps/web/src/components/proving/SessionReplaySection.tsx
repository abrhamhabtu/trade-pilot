"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  MessageSquarePlus,
  Sparkles,
  X,
} from "lucide-react";
import type { Bar } from "@/lib/pilot/market";
import type { DaySim, Instrument, SimTrade, Timeframe } from "@/lib/proving/engine";
import type { FirmProgram } from "@/lib/proving/firms";
import { TvSessionChart } from "./TvSessionChart";

const EMPTY: SimTrade[] = [];
const signed = (n: number) => `${n >= 0 ? "+" : "-"}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const usdAbs = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const shortDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const et = (t: number) =>
  new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

function tradeInsight(
  t: SimTrade,
  safeDailyCap: number | null,
  consistencyPct: number,
): { text: string; tone: "amber" | "green" | "muted" } | null {
  if (t.exit === "open") return null;
  if (safeDailyCap !== null && t.pnl > safeDailyCap) {
    return {
      text: `Exceeds ${usdAbs(safeDailyCap)}/day (${consistencyPct}%) cap — size down or cap daily gain`,
      tone: "amber",
    };
  }
  const riskDollars = t.r !== 0 && t.pnl !== 0 ? Math.abs(t.pnl / t.r) : 0;
  if (t.pnl < 0 && riskDollars > 0 && t.mfe >= riskDollars * 0.65) {
    return { text: `Saw +${usdAbs(t.mfe)} peak first — breakeven stop?`, tone: "amber" };
  }
  if (t.pnl > 0 && riskDollars > 0 && Math.abs(t.mae) <= riskDollars * 0.25) {
    return { text: "Clean fill · minimal drawdown", tone: "green" };
  }
  if (t.pnl > 0 && riskDollars > 0 && Math.abs(t.mae) >= riskDollars * 0.75) {
    return { text: `Survived -${usdAbs(t.mae)} heat near stop`, tone: "amber" };
  }
  return null;
}

const EXIT_META: Record<SimTrade["exit"], { label: string; cls: string }> = {
  target: { label: "✓ Target", cls: "bg-tp-green/15 text-tp-green border-tp-green/25" },
  stop: { label: "× Stopped", cls: "bg-tp-red/15 text-tp-red border-tp-red/25" },
  breakeven: { label: "= Breakeven", cls: "bg-white/[0.08] text-zinc-300 border-white/[0.1]" },
  time: { label: "EOD Flat", cls: "bg-tp-yellow/15 text-tp-yellow border-tp-yellow/25" },
  open: { label: "Open", cls: "bg-tp-blue/15 text-tp-blue border-tp-blue/25" },
};

export function SessionReplaySection({
  days,
  focus,
  focusDay,
  session,
  levels,
  instrument,
  timeframe,
  program,
  selectedTradeId,
  onSelectDate,
  onSelectTrade,
  onNote,
}: {
  days: DaySim[];
  focus: string | null;
  focusDay: DaySim | null;
  session: Bar[];
  levels: { label: string; px: number }[];
  instrument: Instrument;
  timeframe: Timeframe;
  program: FirmProgram;
  selectedTradeId: string | null;
  onSelectDate: (date: string) => void;
  onSelectTrade: (id: string | null) => void;
  onNote: (target: { date?: string; tradeId?: string }) => void;
}) {
  const [tradedOnly, setTradedOnly] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showRail, setShowRail] = useState(true);

  // Close Cinema Modal on Escape
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const visibleDays = useMemo(
    () => (tradedOnly ? days.filter((d) => d.trades.length > 0) : days),
    [days, tradedOnly],
  );

  const currentIdx = useMemo(
    () => visibleDays.findIndex((d) => d.date === focus),
    [visibleDays, focus],
  );

  const stepSession = (delta: -1 | 1) => {
    if (!visibleDays.length) return;
    if (currentIdx === -1) {
      onSelectDate(visibleDays[visibleDays.length - 1].date);
      onSelectTrade(null);
      return;
    }
    const next = visibleDays[currentIdx + delta];
    if (next) {
      onSelectDate(next.date);
      onSelectTrade(null);
    }
  };

  const trades = focusDay?.trades ?? EMPTY;
  const wins = trades.filter((t) => t.pnl > 0).length;
  const losses = trades.filter((t) => t.pnl < 0).length;
  const netR = trades.reduce((acc, t) => acc + t.r, 0);
  const maxHeat = trades.length ? Math.min(0, ...trades.map((t) => t.mae)) : 0;
  const maxPeak = trades.length ? Math.max(0, ...trades.map((t) => t.mfe)) : 0;

  // Prop-firm daily consistency cap (e.g. 20% of $3,000 target = $600/day max safe pace)
  const hasConsistencyCap = program.consistencyPct < 100;
  const safeDailyCap = hasConsistencyCap ? Math.round((program.consistencyPct / 100) * program.target) : null;
  const overDailyCap = Boolean(focusDay && safeDailyCap !== null && focusDay.pnl > safeDailyCap);
  const inflatedTarget =
    overDailyCap && focusDay && program.consistencyBasis === "totalProfit"
      ? Math.round(focusDay.pnl / (program.consistencyPct / 100))
      : null;

  const studioBody = (isModal: boolean) => (
    <div
      className={clsx(
        "flex flex-col",
        isModal
          ? "h-full overflow-y-auto rounded-[26px] border border-white/[0.12] bg-[#111215] p-5 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.95)]"
          : "rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-5 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.85)] backdrop-blur-xl",
      )}
    >
      {/* Header row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Session replay</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h3 className="text-[19px] font-bold tracking-tight text-white">
                {focus ? shortDate(focus) : "—"}
              </h3>
              {focusDay?.partial && (
                <span className="inline-flex items-center gap-1 rounded-full bg-tp-red/15 px-2 py-0.5 text-[10.5px] font-semibold text-tp-red">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tp-red" /> LIVE
                </span>
              )}
              {focusDay && (
                <span
                  className={clsx(
                    "rounded-full px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums",
                    focusDay.pnl > 0
                      ? "bg-tp-green/15 text-tp-green"
                      : focusDay.pnl < 0
                        ? "bg-tp-red/15 text-tp-red"
                        : "bg-white/[0.06] text-zinc-400",
                  )}
                >
                  {signed(focusDay.pnl)}
                </span>
              )}
              {trades.length > 0 && (
                <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11.5px] text-zinc-300 tabular-nums">
                  {netR >= 0 ? "+" : ""}
                  {netR.toFixed(1)}R · {wins}W {losses}L
                </span>
              )}
              {overDailyCap && safeDailyCap !== null && (
                <span
                  title={`Safe daily pace is ${usdAbs(safeDailyCap)}/day (${program.consistencyPct}% consistency rule)`}
                  className="inline-flex items-center gap-1 rounded-full border border-tp-yellow/30 bg-tp-yellow/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-tp-yellow"
                >
                  <AlertTriangle className="h-3 w-3" /> Over {usdAbs(safeDailyCap)}/day cap ({program.consistencyPct}%)
                </span>
              )}
              {focusDay?.halted && (
                <span className="rounded-full bg-tp-yellow/15 px-2.5 py-0.5 text-[11px] font-medium text-tp-yellow">
                  Halted: {focusDay.halted}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: session navigation + P&L bar strip */}
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:max-w-[58%]">
          <button
            type="button"
            onClick={() => setTradedOnly((v) => !v)}
            aria-pressed={tradedOnly}
            className={clsx(
              "rounded-lg border px-2 py-1 text-[11px] font-medium transition",
              tradedOnly
                ? "border-white/[0.16] bg-white/[0.1] text-zinc-100"
                : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:text-zinc-300",
            )}
          >
            Traded only
          </button>

          <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-white/[0.03] p-0.5">
            <button
              type="button"
              onClick={() => stepSession(-1)}
              disabled={currentIdx <= 0}
              aria-label="Previous session"
              className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stepSession(1)}
              disabled={currentIdx === -1 || currentIdx >= visibleDays.length - 1}
              aria-label="Next session"
              className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.06] bg-black/25 px-2 py-1.5 [scrollbar-width:thin]">
            {visibleDays.map((d) => {
              const active = focus === d.date;
              const breachesCap = safeDailyCap !== null && d.pnl > safeDailyCap;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => {
                    onSelectDate(d.date);
                    onSelectTrade(null);
                  }}
                  title={`${shortDate(d.date)} · ${d.trades.length} ${d.trades.length === 1 ? "trade" : "trades"} · ${signed(d.pnl)}${breachesCap ? ` (over ${usdAbs(safeDailyCap!)}/day ${program.consistencyPct}% cap)` : ""}`}
                  className={clsx(
                    "relative h-6 w-3.5 shrink-0 rounded-[4px] transition-all",
                    !d.trades.length
                      ? "bg-white/[0.07]"
                      : d.pnl >= 0
                        ? "bg-tp-green"
                        : "bg-tp-red",
                    active
                      ? "scale-y-110 ring-2 ring-white ring-offset-1 ring-offset-[#121316]"
                      : "hover:scale-y-105 hover:opacity-95",
                  )}
                  style={
                    d.trades.length
                      ? { opacity: active ? 1 : 0.42 + Math.min(0.55, Math.abs(d.pnl) / 800) }
                      : { opacity: active ? 0.9 : 0.45 }
                  }
                >
                  {breachesCap && (
                    <span className="absolute -top-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-tp-yellow ring-1 ring-black/80" />
                  )}
                </button>
              );
            })}
          </div>

          {isModal && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Close fullscreen replay"
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-zinc-300 transition hover:bg-white/[0.15] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Studio Layout: Square Split (default) or Wide Full-Width (toggleable via "Wide" / "Inspector") */}
      <div
        className={clsx(
          "grid grid-cols-1 gap-4",
          showRail && "xl:grid-cols-[minmax(0,1fr)_350px]",
          isModal && "min-h-0 flex-1",
        )}
      >
        <div className="min-w-0">
          <TvSessionChart
            bars={session}
            trades={trades}
            levels={levels}
            instrument={instrument}
            timeframe={timeframe}
            selectedTradeId={selectedTradeId}
            onSelectTrade={onSelectTrade}
            expanded={isModal}
            onToggleExpand={() => setExpanded((v) => !v)}
            showRail={showRail}
            onToggleRail={() => setShowRail((v) => !v)}
            height={isModal ? 680 : 620}
          />
        </div>

        {/* Trade Inspector: Right Rail in Split mode, or cleanly below in Wide mode */}
        <aside
          className={clsx(
            "flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-black/25",
            showRail && "xl:h-[714px]",
          )}
        >
          {/* Rail / Section top scoreboard */}
          <div className="border-b border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                <Crosshair className="h-3.5 w-3.5 text-zinc-500" />
                Trade Inspector
                {safeDailyCap !== null && (
                  <span className="ml-1 rounded-md bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-medium normal-case tracking-normal text-zinc-400">
                    Cap {usdAbs(safeDailyCap)}/d ({program.consistencyPct}%)
                  </span>
                )}
              </p>
              {focusDay && (
                <button
                  type="button"
                  onClick={() => onNote({ date: focusDay.date })}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white"
                >
                  <MessageSquarePlus className="h-3 w-3" /> Session note
                </button>
              )}
            </div>

            {trades.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 ring-1 ring-white/[0.05]">
                  <span className="block text-[9.5px] uppercase tracking-wider text-zinc-500">Session</span>
                  <span className={clsx("font-mono text-[13px] font-bold tabular-nums", (focusDay?.pnl ?? 0) >= 0 ? "text-tp-green" : "text-tp-red")}>
                    {signed(focusDay?.pnl ?? 0)}
                  </span>
                </div>
                <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 ring-1 ring-white/[0.05]">
                  <span className="block text-[9.5px] uppercase tracking-wider text-zinc-500">Max Heat</span>
                  <span className="font-mono text-[13px] font-semibold tabular-nums text-tp-red">
                    -{usdAbs(maxHeat)}
                  </span>
                </div>
                <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 ring-1 ring-white/[0.05]">
                  <span className="block text-[9.5px] uppercase tracking-wider text-zinc-500">Best Peak</span>
                  <span className="font-mono text-[13px] font-semibold tabular-nums text-tp-green">
                    +{usdAbs(maxPeak)}
                  </span>
                </div>
              </div>
            )}

            {/* Compact Consistency Cap Alert inside Inspector */}
            {overDailyCap && safeDailyCap !== null && focusDay && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-tp-yellow/25 bg-tp-yellow/[0.08] px-2.5 py-2 text-[11.5px] leading-snug text-amber-100/90">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tp-yellow" />
                <p>
                  <span className="font-semibold text-tp-yellow">{signed(focusDay.pnl)}</span> exceeds{" "}
                  <span className="font-mono font-semibold text-white">{usdAbs(safeDailyCap)}/day</span> ({program.consistencyPct}% rule).
                  {inflatedTarget && inflatedTarget > program.target && (
                    <>
                      {" "}Required profit rises to{" "}
                      <span className="font-mono font-semibold text-tp-yellow">{usdAbs(inflatedTarget)}</span> (+{usdAbs(inflatedTarget - program.target)}).
                    </>
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Scrollable trade cards (1-col in rail, 2-col grid when Wide) */}
          <div
            className={clsx(
              "flex-1 overflow-y-auto p-3 [scrollbar-width:thin]",
              showRail ? "space-y-2.5" : trades.length > 1 ? "grid grid-cols-1 gap-3 lg:grid-cols-2" : "space-y-2.5",
            )}
          >
            {trades.length > 0 ? (
              trades.map((t, idx) => (
                <TradeInspectorCard
                  key={t.id}
                  trade={t}
                  index={idx + 1}
                  safeDailyCap={safeDailyCap}
                  consistencyPct={program.consistencyPct}
                  compact={showRail}
                  selected={selectedTradeId === t.id}
                  onSelect={() => onSelectTrade(selectedTradeId === t.id ? null : t.id)}
                  onNote={() => onNote({ date: t.date, tradeId: t.id })}
                />
              ))
            ) : (
              <div className="grid h-full min-h-[160px] place-items-center text-center text-[12.5px] text-zinc-500">
                <div>
                  <p className="font-medium text-zinc-400">No trades this session</p>
                  <p className="mt-1 text-[11.5px] text-zinc-600">Toggle &ldquo;Traded only&rdquo; above to step between active days.</p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );

  return (
    <>
      <section id="session-replay">{studioBody(false)}</section>
      {expanded && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 p-4 backdrop-blur-md sm:p-6"
          onClick={() => setExpanded(false)}
        >
          <div className="mx-auto h-full max-w-[1600px]" onClick={(e) => e.stopPropagation()}>
            {studioBody(true)}
          </div>
        </div>
      )}
    </>
  );
}

function TradeInspectorCard({
  trade: t,
  index,
  safeDailyCap,
  consistencyPct,
  compact,
  selected,
  onSelect,
  onNote,
}: {
  trade: SimTrade;
  index: number;
  safeDailyCap: number | null;
  consistencyPct: number;
  compact: boolean;
  selected: boolean;
  onSelect: () => void;
  onNote: () => void;
}) {
  const isLong = t.side === "long";
  const isWin = t.pnl >= 0;
  const exitMeta = EXIT_META[t.exit];
  const insight = tradeInsight(t, safeDailyCap, consistencyPct);

  const maeAbs = Math.abs(Math.min(0, t.mae));
  const mfeAbs = Math.max(0, t.mfe);
  const maxExcursion = Math.max(maeAbs, mfeAbs, 1);
  const maePct = Math.min(100, Math.round((maeAbs / maxExcursion) * 100));
  const mfePct = Math.min(100, Math.round((mfeAbs / maxExcursion) * 100));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      className={clsx(
        "group relative flex cursor-pointer flex-col rounded-2xl border p-3.5 text-left transition-all",
        selected
          ? "border-white/30 bg-white/[0.075] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_12px_32px_-16px_rgba(0,0,0,0.8)]"
          : "border-white/[0.07] bg-white/[0.025] hover:border-white/[0.15] hover:bg-white/[0.045]",
      )}
    >
      {/* Top row: side + result */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-zinc-500">#{index}</span>
            <span
              className={clsx(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide",
                isLong ? "bg-tp-green/15 text-tp-green" : "bg-tp-red/15 text-tp-red",
              )}
            >
              {isLong ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {isLong ? "Long" : "Short"} {t.qty}
            </span>
            <span className={clsx("rounded-md border px-1.5 py-0.5 text-[10px] font-medium", exitMeta.cls)}>
              {exitMeta.label}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-zinc-400">
            {et(t.entryT)}
            {t.exit !== "open" ? ` → ${et(t.exitT)}` : " → open"} ET
          </p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <p className={clsx("text-[15px] font-bold leading-tight", isWin ? "text-tp-green" : "text-tp-red")}>
            {signed(t.pnl)}
          </p>
          <p className={clsx("text-[11px]", isWin ? "text-tp-green/80" : "text-tp-red/80")}>
            {t.r >= 0 ? "+" : ""}
            {t.r.toFixed(2)}R
          </p>
        </div>
      </div>

      {/* Setup reason */}
      <p className="mt-2 text-[12px] leading-snug text-zinc-300">{t.why}</p>

      {/* Price levels grid */}
      <div
        className={clsx(
          "mt-2.5 grid rounded-xl bg-black/30 px-2.5 py-2 font-mono text-[10.5px] tabular-nums",
          compact ? "grid-cols-2 gap-x-3 gap-y-1.5" : "grid-cols-4 gap-2",
        )}
      >
        <div className={compact ? "flex items-center justify-between" : undefined}>
          <span className="block text-[9.5px] uppercase text-zinc-500">Entry</span>
          <span className="text-zinc-200">{t.entryPx.toFixed(2)}</span>
        </div>
        <div className={compact ? "flex items-center justify-between" : undefined}>
          <span className="block text-[9.5px] uppercase text-zinc-500">Exit</span>
          <span className="text-zinc-200">{t.exit === "open" ? "—" : t.exitPx.toFixed(2)}</span>
        </div>
        <div className={compact ? "flex items-center justify-between" : undefined}>
          <span className="block text-[9.5px] uppercase text-zinc-500">Stop</span>
          <span className="text-tp-red/90">{t.stopPx.toFixed(2)}</span>
        </div>
        <div className={compact ? "flex items-center justify-between" : undefined}>
          <span className="block text-[9.5px] uppercase text-zinc-500">Target</span>
          <span className="text-tp-green/90">{t.targetPx.toFixed(2)}</span>
        </div>
      </div>

      {/* MAE / MFE Execution Bar */}
      <div className="mt-2.5 space-y-1">
        <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
          <span className="text-zinc-400">
            Heat <span className="text-tp-red">-{usdAbs(maeAbs)}</span>
          </span>
          <span className="text-zinc-400">
            Peak <span className="text-tp-green">+{usdAbs(mfeAbs)}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <div className="flex h-1.5 justify-end overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full bg-tp-red/75" style={{ width: `${maePct}%` }} />
          </div>
          <div className="flex h-1.5 justify-start overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full bg-tp-green/80" style={{ width: `${mfePct}%` }} />
          </div>
        </div>
      </div>

      {/* Insight + footer actions */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2">
        {insight ? (
          <span
            className={clsx(
              "inline-flex min-w-0 items-center gap-1 text-[10.5px] font-medium",
              insight.tone === "amber" ? "text-tp-yellow" : insight.tone === "green" ? "text-tp-green/90" : "text-zinc-400",
            )}
          >
            <Sparkles className="h-3 w-3 shrink-0" />
            <span className="truncate">{insight.text}</span>
          </span>
        ) : (
          <span className="text-[10.5px] text-zinc-500">
            {selected ? "Focused · click to reset" : "Click to zoom in"}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNote();
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-100"
        >
          <MessageSquarePlus className="h-3 w-3" /> Note
        </button>
      </div>
    </div>
  );
}
