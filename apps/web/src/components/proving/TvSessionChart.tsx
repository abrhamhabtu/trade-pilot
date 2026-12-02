"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { Bar } from "@/lib/pilot/market";
import type { Instrument, SimTrade } from "@/lib/proving/engine";
import { TradeZonesPrimitive, type MappedTradeZone } from "./tradeZonesPrimitive";

const TV_SYMBOL: Record<Instrument, string> = {
  MNQ: "CME_MINI:MNQ1!",
  MES: "CME_MINI:MES1!",
  NQ: "CME_MINI:NQ1!",
  ES: "CME_MINI:ES1!",
};

const SPEEDS = [1, 2, 4] as const;

interface HudBar {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  vwap: number;
  up: boolean;
}

/** Theme colours, read from the app's CSS variables so the chart follows the palette. */
function palette() {
  const css = getComputedStyle(document.documentElement);
  const rgb = (name: string, a = 1) => `rgba(${css.getPropertyValue(name).trim().split(/\s+/).join(", ")}, ${a})`;
  return {
    green: rgb("--tp-green"),
    red: rgb("--tp-red"),
    blue: rgb("--tp-blue"),
    yellow: rgb("--tp-yellow"),
    yellowSoft: rgb("--tp-yellow", 0.42),
    redSoft: rgb("--tp-red", 0.65),
    greenSoft: rgb("--tp-green", 0.65),
  };
}

/** Seconds to add to a UTC timestamp so the chart's clock reads New York time. */
function etShift(t: number) {
  const d = new Date(t * 1000);
  const ny = new Date(d.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const utc = new Date(d.toLocaleString("en-US", { timeZone: "UTC" }));
  return Math.round((ny.getTime() - utc.getTime()) / 1000);
}

const fmtClockET = (t: number) =>
  new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

/**
 * TradingView-grade square-proportioned session chart with candlesticks, RTH VWAP,
 * opening key levels, Long/Short R:R position boxes, live OHLCV HUD, trade focus zoom,
 * fullscreen toggle, and candle-by-candle Bar Replay.
 */
export function TvSessionChart({
  bars,
  trades,
  levels,
  instrument,
  timeframe = "5m",
  selectedTradeId = null,
  onSelectTrade,
  expanded = false,
  onToggleExpand,
  showRail = true,
  onToggleRail,
  height = 600,
}: {
  bars: Bar[];
  trades: SimTrade[];
  levels: { label: string; px: number }[];
  instrument: Instrument;
  timeframe?: string;
  selectedTradeId?: string | null;
  onSelectTrade?: (id: string | null) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  showRail?: boolean;
  onToggleRail?: () => void;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const vwapRef = useRef<ISeriesApi<"Line"> | null>(null);
  const primitiveRef = useRef<TradeZonesPrimitive | null>(null);
  const levelLinesRef = useRef<IPriceLine[]>([]);

  const [showZones, setShowZones] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showLevels, setShowLevels] = useState(true);
  const [hud, setHud] = useState<HudBar | null>(null);

  // Bar-by-bar replay state: null = full session visible; number = index of last visible bar (inclusive)
  const [replayIdx, setReplayIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const speed = SPEEDS[speedIdx];

  // Reset replay when session bars change
  useEffect(() => {
    setReplayIdx(null);
    setPlaying(false);
  }, [bars]);

  // Playback timer
  useEffect(() => {
    if (!playing || !bars.length) return;
    const ms = Math.round(520 / speed);
    const id = window.setInterval(() => {
      setReplayIdx((prev) => {
        const cur = prev ?? 0;
        if (cur >= bars.length - 1) {
          setPlaying(false);
          return bars.length - 1;
        }
        return cur + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, bars.length]);

  const shift = useMemo(() => (bars.length ? etShift(bars[0].t) : 0), [bars]);

  const fullVwap = useMemo(() => {
    let pv = 0;
    let vol = 0;
    return bars.map((b) => {
      pv += ((b.h + b.l + b.c) / 3) * (b.v || 1);
      vol += b.v || 1;
      return pv / vol;
    });
  }, [bars]);

  const visibleCount = replayIdx === null ? bars.length : Math.max(1, Math.min(bars.length, replayIdx + 1));
  const visibleBars = useMemo(() => bars.slice(0, visibleCount), [bars, visibleCount]);

  const lastHud = useMemo<HudBar | null>(() => {
    if (!visibleBars.length) return null;
    const i = visibleBars.length - 1;
    const b = visibleBars[i];
    return { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, vwap: fullVwap[i] ?? b.c, up: b.c >= b.o };
  }, [visibleBars, fullVwap]);

  const mappedTrades = useMemo<MappedTradeZone[]>(() => {
    if (!visibleBars.length || !trades.length) return [];
    const at = (t: number) => (t + shift) as UTCTimestamp;
    const lastBarT = visibleBars[visibleBars.length - 1].t;
    const barAt = (t: number) => visibleBars.reduce((best, b) => (b.t <= t ? b : best), visibleBars[0]).t;

    const out: MappedTradeZone[] = [];
    for (const trade of trades) {
      if (trade.entryT > lastBarT) continue;
      const from = barAt(trade.entryT);
      const reachedExit = trade.exit !== "open" && trade.exitT <= lastBarT;
      const endT = reachedExit ? trade.exitT : lastBarT;
      const exitBar = barAt(endT);
      const to = exitBar > from ? exitBar : (visibleBars.find((x) => x.t > from)?.t ?? from + 60);
      out.push({
        trade,
        fromTime: at(from),
        toTime: at(to),
        exitTime: at(exitBar),
        inFlight: !reachedExit,
      });
    }
    return out;
  }, [visibleBars, trades, shift]);

  // Mount chart once per session bars / height change
  useEffect(() => {
    const el = box.current;
    if (!el || !bars.length) return;
    const c = palette();
    const at = (t: number) => (t + shift) as UTCTimestamp;

    const chart = createChart(el, {
      height,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#71717a",
        fontSize: 11,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.028)" },
        horzLines: { color: "rgba(255,255,255,0.035)" },
      },
      rightPriceScale: {
        borderColor: "rgba(255,255,255,0.08)",
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: "rgba(255,255,255,0.08)",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed, labelBackgroundColor: "#27272a" },
        horzLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed, labelBackgroundColor: "#27272a" },
      },
      autoSize: true,
    });

    const candles = chart.addCandlestickSeries({
      upColor: c.green,
      downColor: c.red,
      borderUpColor: c.green,
      borderDownColor: c.red,
      wickUpColor: c.greenSoft,
      wickDownColor: c.redSoft,
      priceLineVisible: false,
    });
    candles.setData(bars.map((b) => ({ time: at(b.t), open: b.o, high: b.h, low: b.l, close: b.c })));

    const vwap = chart.addLineSeries({
      color: c.blue,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    vwap.setData(bars.map((b, i) => ({ time: at(b.t), value: fullVwap[i] })));

    const primitive = new TradeZonesPrimitive(mappedTrades, selectedTradeId, showZones);
    candles.attachPrimitive(primitive);

    const idxByTime = new Map<number, number>();
    bars.forEach((b, i) => idxByTime.set(b.t + shift, i));

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== "number") {
        setHud(null);
        return;
      }
      const i = idxByTime.get(param.time);
      if (i == null) {
        setHud(null);
        return;
      }
      const b = bars[i];
      setHud({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, vwap: fullVwap[i] ?? b.c, up: b.c >= b.o });
    });

    chartRef.current = chart;
    candlesRef.current = candles;
    vwapRef.current = vwap;
    primitiveRef.current = primitive;
    levelLinesRef.current = [];

    chart.timeScale().fitContent();

    return () => {
      chartRef.current = null;
      candlesRef.current = null;
      vwapRef.current = null;
      primitiveRef.current = null;
      levelLinesRef.current = [];
      chart.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars, height, shift, fullVwap]);

  // Update candle & VWAP series slices smoothly during Bar Replay
  useEffect(() => {
    const candles = candlesRef.current;
    const vwap = vwapRef.current;
    if (!candles || !vwap || !bars.length) return;
    const at = (t: number) => (t + shift) as UTCTimestamp;
    candles.setData(visibleBars.map((b) => ({ time: at(b.t), open: b.o, high: b.h, low: b.l, close: b.c })));
    vwap.setData(visibleBars.map((b, i) => ({ time: at(b.t), value: fullVwap[i] })));
  }, [visibleBars, bars.length, shift, fullVwap]);

  // Sync Position Boxes primitive state
  useEffect(() => {
    primitiveRef.current?.setState(mappedTrades, selectedTradeId, showZones);
  }, [mappedTrades, selectedTradeId, showZones]);

  // Sync VWAP visibility
  useEffect(() => {
    vwapRef.current?.applyOptions({ visible: showVwap });
  }, [showVwap]);

  // Sync key level lines
  useEffect(() => {
    const candles = candlesRef.current;
    if (!candles || !bars.length) return;

    for (const pl of levelLinesRef.current) {
      try {
        candles.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    levelLinesRef.current = [];

    if (!showLevels) return;
    const c = palette();
    const lo = Math.min(...bars.map((b) => b.l));
    const hi = Math.max(...bars.map((b) => b.h));
    const hideAxis = Boolean(selectedTradeId && showZones);

    for (const l of levels.filter((x) => x.px >= lo * 0.996 && x.px <= hi * 1.004)) {
      const pl = candles.createPriceLine({
        price: l.px,
        color: c.yellowSoft,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: !hideAxis,
        title: l.label,
      });
      levelLinesRef.current.push(pl);
    }
  }, [bars, levels, showLevels, selectedTradeId, showZones]);

  // Context-rich zoom on selected trade: keeps ~54–68 candles visible so candles stay crisp and proportional
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !bars.length) return;
    if (replayIdx !== null) return;
    if (!selectedTradeId) {
      chart.timeScale().fitContent();
      return;
    }
    const trade = trades.find((t) => t.id === selectedTradeId);
    if (!trade) {
      chart.timeScale().fitContent();
      return;
    }
    // If the whole session is already compact (<= 70 bars), keep the full session view so candles stay crisp
    if (bars.length <= 70) {
      chart.timeScale().fitContent();
      return;
    }
    let entryIdx = 0;
    let exitIdx = bars.length - 1;
    for (let i = 0; i < bars.length; i++) {
      if (bars[i].t <= trade.entryT) entryIdx = i;
      if (trade.exit !== "open" && bars[i].t <= trade.exitT) exitIdx = i;
    }
    const span = Math.max(4, exitIdx - entryIdx);
    // Keep a wide, context-rich window (~56 bars minimum) with generous lead-in and post-exit follow-through
    const minWindow = 56;
    const extra = Math.max(0, minWindow - span);
    const padBefore = Math.max(16, Math.round(extra * 0.35));
    const padAfter = Math.max(28, Math.round(extra * 0.65));
    let from = entryIdx - padBefore;
    let to = exitIdx + padAfter;
    if (from < -2) {
      to += -2 - from;
      from = -2;
    }
    if (to > bars.length + 4) {
      from = Math.max(-2, from - (to - (bars.length + 4)));
      to = bars.length + 4;
    }
    chart.timeScale().setVisibleLogicalRange({ from, to });
  }, [selectedTradeId, trades, bars, replayIdx]);

  const handleFit = useCallback(() => {
    setPlaying(false);
    setReplayIdx(null);
    onSelectTrade?.(null);
    chartRef.current?.timeScale().fitContent();
  }, [onSelectTrade]);

  const togglePlay = () => {
    if (!bars.length) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    // Start a few bars before the selected trade (or first trade) so replay jumps right into the action
    if (replayIdx === null || replayIdx >= bars.length - 1) {
      const targetTrade = (selectedTradeId ? trades.find((t) => t.id === selectedTradeId) : trades[0]) ?? null;
      let startBar = 0;
      if (targetTrade) {
        const idx = bars.findIndex((b) => b.t >= targetTrade.entryT);
        startBar = Math.max(0, (idx >= 0 ? idx : 0) - 5);
      }
      setReplayIdx(startBar);
    }
    setPlaying(true);
  };

  const stepBar = (delta: -1 | 1) => {
    if (!bars.length) return;
    setPlaying(false);
    setReplayIdx((prev) => {
      const base = prev === null ? bars.length - 1 : prev;
      return Math.max(0, Math.min(bars.length - 1, base + delta));
    });
  };

  if (!bars.length) {
    return (
      <div
        style={{ height }}
        className="grid place-items-center rounded-2xl border border-dashed border-white/[0.08] bg-black/20 text-[13px] text-zinc-500"
      >
        No bars for this session yet.
      </div>
    );
  }

  const activeHud = hud ?? lastHud;
  const isReplaying = replayIdx !== null;
  const currentBarIdx = replayIdx ?? bars.length - 1;
  const currentClock = bars[currentBarIdx] ? fmtClockET(bars[currentBarIdx].t) : "";
  const focusedTrade = selectedTradeId ? trades.find((t) => t.id === selectedTradeId) ?? null : null;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0c10]">
      {/* Top chart bar: OHLCV HUD + Layer toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
          <span className="font-semibold tracking-wide text-zinc-100">
            {instrument} <span className="text-zinc-500">· {timeframe}</span>
          </span>
          {activeHud && (
            <span className="flex items-center gap-2 text-zinc-400">
              <span>
                O <span className={activeHud.up ? "text-tp-green" : "text-tp-red"}>{activeHud.o.toFixed(2)}</span>
              </span>
              <span>
                H <span className={activeHud.up ? "text-tp-green" : "text-tp-red"}>{activeHud.h.toFixed(2)}</span>
              </span>
              <span>
                L <span className={activeHud.up ? "text-tp-green" : "text-tp-red"}>{activeHud.l.toFixed(2)}</span>
              </span>
              <span>
                C <span className={activeHud.up ? "text-tp-green" : "text-tp-red"}>{activeHud.c.toFixed(2)}</span>
              </span>
              {showVwap && (
                <span>
                  VWAP <span className="text-tp-blue">{activeHud.vwap.toFixed(2)}</span>
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <LayerPill active={showZones} onClick={() => setShowZones((v) => !v)} dot="bg-tp-green">
            R:R Boxes
          </LayerPill>
          <LayerPill active={showVwap} onClick={() => setShowVwap((v) => !v)} dot="bg-tp-blue">
            VWAP
          </LayerPill>
          <LayerPill active={showLevels} onClick={() => setShowLevels((v) => !v)} dot="bg-tp-yellow">
            Levels
          </LayerPill>
          <button
            type="button"
            onClick={handleFit}
            title="Fit full session"
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition",
              selectedTradeId || isReplaying
                ? "border-tp-blue/40 bg-tp-blue/15 text-tp-blue hover:bg-tp-blue/20"
                : "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200",
            )}
          >
            <RotateCcw className="h-3 w-3" /> {selectedTradeId || isReplaying ? "Reset" : "Fit"}
          </button>
          {onToggleRail && (
            <button
              type="button"
              onClick={onToggleRail}
              title={showRail ? "Hide side inspector (stretch chart full width)" : "Show side inspector"}
              className="hidden items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white xl:inline-flex"
            >
              {showRail ? <PanelRightClose className="h-3 w-3" /> : <PanelRightOpen className="h-3 w-3" />}
              {showRail ? "Wide" : "Inspector"}
            </button>
          )}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              title={expanded ? "Exit fullscreen" : "Expand studio"}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white"
            >
              {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
              {expanded ? "Exit" : "Expand"}
            </button>
          )}
          <a
            href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(TV_SYMBOL[instrument])}`}
            target="_blank"
            rel="noreferrer"
            title={`Open ${instrument} on TradingView`}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-white/[0.14] hover:text-zinc-100"
          >
            TV <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Focused Trade Ribbon — crisp high-contrast readout when inspecting a trade */}
      {focusedTrade && (() => {
        const isLong = focusedTrade.side === "long";
        const isWin = focusedTrade.pnl >= 0;
        const riskPts = Math.abs(focusedTrade.entryPx - focusedTrade.stopPx);
        const rewardPts = Math.abs(focusedTrade.targetPx - focusedTrade.entryPx);
        const plannedR = riskPts > 0 ? rewardPts / riskPts : 0;
        return (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/[0.06] bg-white/[0.03] px-3.5 py-2 font-mono text-[11.5px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span
                className={clsx(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wide",
                  isLong ? "bg-tp-green/20 text-tp-green" : "bg-tp-red/20 text-tp-red",
                )}
              >
                {isLong ? "▲ LONG" : "▼ SHORT"} {focusedTrade.qty}
              </span>
              <span className="text-zinc-400">
                Entry <span className="font-semibold text-zinc-100">{focusedTrade.entryPx.toFixed(2)}</span>
                {focusedTrade.exit !== "open" && (
                  <>
                    {" → "}Exit <span className="font-semibold text-zinc-100">{focusedTrade.exitPx.toFixed(2)}</span>
                  </>
                )}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-tp-green">
                Target <span className="font-semibold">+{rewardPts.toFixed(1)} pts</span> ({plannedR.toFixed(1)}R)
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-tp-red">
                Stop <span className="font-semibold">-{riskPts.toFixed(1)} pts</span> (1.0R)
              </span>
            </div>
            <span className={clsx("font-bold", isWin ? "text-tp-green" : "text-tp-red")}>
              {focusedTrade.pnl >= 0 ? "+" : "-"}${Math.abs(Math.round(focusedTrade.pnl)).toLocaleString("en-US")} (
              {focusedTrade.r >= 0 ? "+" : ""}
              {focusedTrade.r.toFixed(1)}R)
            </span>
          </div>
        );
      })()}

      {/* Main Chart Canvas */}
      <div ref={box} style={{ height }} className="w-full" />

      {/* Bottom Bar-by-Bar Replay Scrubber */}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-white/[0.06] bg-white/[0.02] px-3.5 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepBar(-1)}
            disabled={currentBarIdx <= 0}
            aria-label="Step back one bar"
            className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-zinc-300 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pause replay" : "Play bar-by-bar replay"}
            className={clsx(
              "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-semibold transition",
              playing
                ? "bg-tp-green text-black"
                : "border border-white/[0.1] bg-white/[0.07] text-zinc-100 hover:bg-white/[0.12]",
            )}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause" : "Replay"}
          </button>
          <button
            type="button"
            onClick={() => stepBar(1)}
            disabled={currentBarIdx >= bars.length - 1}
            aria-label="Step forward one bar"
            className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-zinc-300 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            title="Replay speed"
            className="h-7 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 font-mono text-[11px] font-semibold text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            {speed}x
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, bars.length - 1)}
          value={currentBarIdx}
          onChange={(e) => {
            setPlaying(false);
            const v = Number(e.target.value);
            setReplayIdx(v >= bars.length - 1 ? null : v);
          }}
          aria-label="Session replay timeline"
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/[0.1] accent-tp-green"
        />

        <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
          {currentClock} ET ·{" "}
          <span className={isReplaying ? "text-tp-green" : "text-zinc-500"}>
            {currentBarIdx + 1}/{bars.length}
          </span>
        </span>
      </div>
    </div>
  );
}

function LayerPill({
  active,
  onClick,
  dot,
  children,
}: {
  active: boolean;
  onClick: () => void;
  dot: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition",
        active
          ? "border-white/[0.14] bg-white/[0.08] text-zinc-100"
          : "border-transparent bg-transparent text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-300",
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full transition-opacity", dot, active ? "opacity-100" : "opacity-30")} />
      {children}
    </button>
  );
}
