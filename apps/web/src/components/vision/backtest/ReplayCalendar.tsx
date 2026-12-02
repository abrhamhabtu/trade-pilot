"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, Shuffle, Sparkles } from "lucide-react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toIso(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseIso(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y: y || 2026, m: (m || 1) - 1, d: d || 1 };
}

function fmtShort(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function ReplayCalendar({
  currentDate,
  availableDates,
  setupCounts,
  libraryRange,
  onSelectDate,
  onLoadDate,
  onRandomDay,
  onLoadMore,
}: {
  currentDate: string | null;
  availableDates: string[];
  setupCounts: Map<string, number>;
  libraryRange?: { from: string; to: string } | null;
  onSelectDate: (iso: string) => void;
  onLoadDate?: (iso: string) => void;
  onRandomDay?: () => void;
  onLoadMore?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const availableSet = useMemo(() => new Set(availableDates), [availableDates]);
  const firstDate = availableDates[0] ?? null;
  const lastDate = availableDates[availableDates.length - 1] ?? null;

  const anchorIso = currentDate ?? lastDate ?? new Date().toISOString().slice(0, 10);
  const [{ y, m }, setMonth] = useState(() => {
    const p = parseIso(anchorIso);
    return { y: p.y, m: p.m };
  });

  // Sync displayed month when opening
  useEffect(() => {
    if (!open) return;
    const p = parseIso(anchorIso);
    setMonth({ y: p.y, m: p.m });
  }, [open, anchorIso]);

  // Close on outside click or Escape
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

  // Reset loading spinner when more dates arrive
  useEffect(() => {
    setLoadingMore(false);
  }, [availableDates.length]);

  const monthName = new Date(y, m, 1).toLocaleDateString("en-US", { month: "long" });
  const years = useMemo(() => {
    const minY = libraryRange ? parseIso(libraryRange.from).y : firstDate ? parseIso(firstDate).y : y;
    const maxY = libraryRange ? parseIso(libraryRange.to).y : lastDate ? parseIso(lastDate).y : y;
    const out: number[] = [];
    for (let yr = maxY; yr >= minY; yr--) out.push(yr);
    return out;
  }, [libraryRange, firstDate, lastDate, y]);
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const stepMonth = (delta: -1 | 1) => {
    const next = new Date(y, m + delta, 1);
    setMonth({ y: next.getFullYear(), m: next.getMonth() });
  };

  const monthHasLoaded = useMemo(() => {
    const prefix = `${y}-${String(m + 1).padStart(2, "0")}-`;
    return availableDates.some((d) => d.startsWith(prefix));
  }, [availableDates, y, m]);

  const isBeforeLoaded = firstDate ? toIso(y, m, daysInMonth) < firstDate : false;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold ring-1 transition",
          open
            ? "bg-[#5AC8FA]/20 text-[#5AC8FA] ring-[#5AC8FA]/45"
            : "bg-white/[0.08] text-white ring-white/[0.08] hover:bg-white/[0.13]",
        )}
      >
        <CalendarIcon className="h-4 w-4 text-[#5AC8FA]" />
        <span>{currentDate ? fmtShort(currentDate) : "Go to date"}</span>
      </button>

      {open && (
        <div className="absolute bottom-full right-0 z-[80] mb-2 w-[316px] overflow-hidden rounded-[22px] border border-white/[0.15] bg-[#111318] p-3.5 shadow-[0_28px_80px_rgba(0,0,0,0.96)]">
          {/* Month Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="grid h-7 w-7 place-items-center rounded-lg bg-white/[0.06] text-zinc-300 transition hover:bg-white/[0.14] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <span className="text-[13.5px] font-bold tracking-tight text-white">{monthName}</span>
              {years.length > 1 ? (
                <select
                  value={y}
                  onChange={(e) => setMonth({ y: Number(e.target.value), m })}
                  aria-label="Select year"
                  className="rounded-md border border-white/[0.12] bg-[#1a1d24] px-1.5 py-0.5 text-[12.5px] font-bold text-[#5AC8FA] focus:border-[#5AC8FA] focus:outline-none"
                >
                  {years.map((yr) => (
                    <option key={yr} value={yr} className="bg-[#111318] text-white">
                      {yr}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[13.5px] font-bold tracking-tight text-white">{y}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="grid h-7 w-7 place-items-center rounded-lg bg-white/[0.06] text-zinc-300 transition hover:bg-white/[0.14] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday row */}
          <div className="grid grid-cols-7 gap-1 pb-1 text-center font-mono text-[10px] uppercase text-zinc-500">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day === null) return <span key={`e-${idx}`} />;
              const iso = toIso(y, m, day);
              const loaded = availableSet.has(iso);
              const dow = new Date(y, m, day).getDay();
              const isWeekday = dow !== 0 && dow !== 6;
              const inLibrary = Boolean(
                !loaded &&
                  onLoadDate &&
                  libraryRange &&
                  isWeekday &&
                  iso >= libraryRange.from &&
                  iso <= libraryRange.to,
              );
              const clickable = loaded || inLibrary;
              const active = currentDate === iso;
              const setups = setupCounts.get(iso) ?? 0;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (loaded) onSelectDate(iso);
                    else if (inLibrary && onLoadDate) onLoadDate(iso);
                    setOpen(false);
                  }}
                  title={
                    loaded
                      ? `${fmtShort(iso)}${setups ? ` · ${setups} setup${setups === 1 ? "" : "s"}` : ""}`
                      : inLibrary
                        ? `Load ${fmtShort(iso)} from your library`
                        : "Market closed or outside library"
                  }
                  className={clsx(
                    "relative grid h-8 w-full place-items-center rounded-lg text-[12px] font-medium tabular-nums transition",
                    active
                      ? "bg-[#5AC8FA] font-bold text-black shadow-[0_0_16px_rgba(90,200,250,0.5)]"
                      : loaded
                        ? "bg-white/[0.08] text-zinc-100 hover:bg-white/[0.18]"
                        : inLibrary
                          ? "bg-white/[0.03] text-zinc-300 hover:bg-[#5AC8FA]/20 hover:text-white"
                          : "text-zinc-700",
                  )}
                >
                  {day}
                  {loaded && !active && (
                    <span
                      className={clsx(
                        "absolute bottom-1 h-1 w-1 rounded-full",
                        setups > 0 ? "bg-[#30D158]" : "bg-white/25",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Prompt to load earlier history when browsing older months */}
          {!monthHasLoaded && isBeforeLoaded && onLoadMore && (
            <div className="mt-2.5 rounded-xl border border-[#5AC8FA]/25 bg-[#5AC8FA]/[0.08] p-2.5 text-center text-[11.5px] text-zinc-200">
              <p className="text-zinc-300">Earlier than loaded range ({firstDate ? fmtShort(firstDate) : "—"}).</p>
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => {
                  setLoadingMore(true);
                  onLoadMore();
                }}
                className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#5AC8FA] px-3 py-1 text-[11.5px] font-bold text-black transition hover:brightness-105 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                {loadingMore ? "Loading earlier months…" : "Load earlier history"}
              </button>
            </div>
          )}

          {/* Legend + Quick Actions */}
          <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-2.5">
            <div className="flex items-center justify-between text-[10.5px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#30D158]" /> Setups formed
              </span>
              <span className="font-mono">{availableDates.length} sessions loaded</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {firstDate && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(firstDate);
                    setOpen(false);
                  }}
                  className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
                >
                  Earliest
                </button>
              )}
              {lastDate && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(lastDate);
                    setOpen(false);
                  }}
                  className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
                >
                  Latest
                </button>
              )}
              {onRandomDay && (
                <button
                  type="button"
                  onClick={() => {
                    onRandomDay();
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
                >
                  <Shuffle className="h-3 w-3" /> Random setup
                </button>
              )}
              {onLoadMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => {
                    setLoadingMore(true);
                    onLoadMore();
                  }}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#5AC8FA]/30 bg-[#5AC8FA]/12 px-2 py-1 text-[11px] font-semibold text-[#5AC8FA] transition hover:bg-[#5AC8FA]/20 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" /> {loadingMore ? "Loading…" : "+ More history"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
