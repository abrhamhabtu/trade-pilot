"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, Code2, Copy, GitCommitHorizontal, GitCompare, History, RotateCcw, X } from "lucide-react";
import { programByKey, type FirmProgram } from "@/lib/proving/firms";
import { generatePineScript } from "@/lib/proving/pineExport";
import { versionsOf, type ProvingTest } from "@/store/provingStore";

interface DiffLine {
  type: "same" | "add" | "del";
  text: string;
  lineA?: number;
  lineB?: number;
}

/** Simple LCS line diff between two Pine Script versions (usually ~140 lines -> instant). */
function diffLines(prevText: string, nextText: string): DiffLine[] {
  const a = prevText.split("\n");
  const b = nextText.split("\n");
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i], lineA: i + 1, lineB: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "del", text: a[i], lineA: i + 1 });
      i++;
    } else {
      out.push({ type: "add", text: b[j], lineB: j + 1 });
      j++;
    }
  }
  while (i < m) {
    out.push({ type: "del", text: a[i], lineA: i + 1 });
    i++;
  }
  while (j < n) {
    out.push({ type: "add", text: b[j], lineB: j + 1 });
    j++;
  }
  return out;
}

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function PineVersionModal({
  test,
  program,
  onRestore,
  onClose,
}: {
  test: ProvingTest;
  program: FirmProgram;
  onRestore: (versionId: string) => void;
  onClose: () => void;
}) {
  const versions = useMemo(() => versionsOf(test), [test]);
  const latest = versions[versions.length - 1];
  const [selectedId, setSelectedId] = useState(latest.id);
  const [tab, setTab] = useState<"code" | "diff">("code");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const selectedIdx = Math.max(
    0,
    versions.findIndex((v) => v.id === selectedId),
  );
  const activeVer = versions[selectedIdx] ?? latest;
  const prevVer = selectedIdx > 0 ? versions[selectedIdx - 1] : null;
  const isLatest = activeVer.id === latest.id;

  const activeProgram = programByKey(activeVer.programKey) ?? program;
  const prevProgram = prevVer ? programByKey(prevVer.programKey) ?? program : null;

  const activeCode = useMemo(
    () => generatePineScript(activeVer.cfg, activeProgram, `${test.name} (v${activeVer.version})`),
    [activeVer, activeProgram, test.name],
  );
  const prevCode = useMemo(
    () => (prevVer && prevProgram ? generatePineScript(prevVer.cfg, prevProgram, `${test.name} (v${prevVer.version})`) : ""),
    [prevVer, prevProgram, test.name],
  );

  const codeDiff = useMemo(() => (prevVer ? diffLines(prevCode, activeCode) : []), [prevVer, prevCode, activeCode]);
  const addedCount = useMemo(() => codeDiff.filter((l) => l.type === "add").length, [codeDiff]);
  const removedCount = useMemo(() => codeDiff.filter((l) => l.type === "del").length, [codeDiff]);

  return (
    <div
      className="fixed inset-0 z-[95] grid place-items-center bg-black/75 p-3 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#101216] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-tp-green/30 bg-tp-green/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-tp-green">
                <Code2 className="h-3 w-3" /> Pine Script v5
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {versions.length} {versions.length === 1 ? "version" : "versions"} tracked
              </span>
            </div>
            <h3 className="mt-1 truncate text-[17px] font-bold text-white">
              {test.name} ·{" "}
              <span className="font-medium text-zinc-400">
                {activeProgram.firm} {activeProgram.program} ({activeProgram.sizeLabel})
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {prevVer && (
              <div className="flex items-center rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
                <button
                  type="button"
                  onClick={() => setTab("code")}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition",
                    tab === "code" ? "bg-white/[0.14] text-white" : "text-zinc-400 hover:text-zinc-200",
                  )}
                >
                  <Code2 className="h-3.5 w-3.5" /> Code
                </button>
                <button
                  type="button"
                  onClick={() => setTab("diff")}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition",
                    tab === "diff" ? "bg-white/[0.14] text-white" : "text-zinc-400 hover:text-zinc-200",
                  )}
                >
                  <GitCompare className="h-3.5 w-3.5" /> Diff vs v{prevVer.version}
                  <span className="font-mono text-[10.5px] text-tp-green">+{addedCount}</span>
                  <span className="font-mono text-[10.5px] text-tp-red">-{removedCount}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeCode);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-tp-green px-3.5 py-2 text-[12.5px] font-semibold text-black transition hover:brightness-105"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : `Copy v${activeVer.version}`}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Pine Script modal"
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-zinc-300 transition hover:bg-white/[0.15] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body: Left Version Timeline + Right Code/Diff */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)]">
          {/* Left Rail: Version History Timeline */}
          <aside className="flex min-h-0 flex-col border-b border-white/[0.08] bg-white/[0.015] lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                <History className="h-3.5 w-3.5 text-zinc-500" /> Version History
              </span>
              <span className="text-[11px] text-zinc-500">Click to inspect</span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3 [scrollbar-width:thin]">
              {[...versions].reverse().map((v) => {
                const selected = v.id === activeVer.id;
                const current = v.id === latest.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(v.id);
                      if (v.version === 1 && tab === "diff") setTab("code");
                    }}
                    className={clsx(
                      "w-full rounded-2xl border p-3 text-left transition",
                      selected
                        ? "border-tp-green/45 bg-tp-green/[0.08]"
                        : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.045]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <GitCommitHorizontal className={clsx("h-3.5 w-3.5", selected ? "text-tp-green" : "text-zinc-500")} />
                        <span className="font-mono text-[12.5px] font-bold text-white">v{v.version}</span>
                        {current && (
                          <span className="rounded-full bg-tp-green/20 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-tp-green">
                            Live
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-zinc-500">{fmtDate(v.at)}</span>
                    </div>

                    <p className="mt-1.5 text-[12px] font-medium leading-snug text-zinc-200">{v.reason}</p>

                    {v.changes.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {v.changes.slice(0, 3).map((ch, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-md bg-black/35 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                          >
                            <span className="text-zinc-500">{ch.field}:</span> {ch.to}
                          </span>
                        ))}
                        {v.changes.length > 3 && (
                          <span className="rounded-md bg-black/35 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                            +{v.changes.length - 3} more
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[10.5px] text-zinc-500">Baseline strategy & rules</p>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Pane: Changelog Summary + Code / Diff */}
          <div className="flex min-h-0 flex-col bg-[#080a0d]">
            {/* What Changed & Why Banner */}
            <div className="border-b border-white/[0.07] bg-white/[0.02] px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                    v{activeVer.version} · {fmtDate(activeVer.at)}
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-semibold text-white">{activeVer.reason}</p>
                </div>
                {!isLatest && (
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(activeVer.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-tp-blue/40 bg-tp-blue/15 px-3 py-1.5 text-[12px] font-semibold text-tp-blue transition hover:bg-tp-blue/25"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore v{activeVer.version} & Re-run
                  </button>
                )}
              </div>

              {activeVer.changes.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {activeVer.changes.map((ch, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2 text-[11.5px]"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{ch.field}</span>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono">
                        <span className="truncate text-tp-red/80 line-through">{ch.from}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-zinc-600" />
                        <span className="truncate font-semibold text-tp-green">{ch.to}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Code or Line-by-Line Diff */}
            {tab === "diff" && prevVer ? (
              <div className="flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed [scrollbar-width:thin]">
                {codeDiff.map((line, i) => (
                  <div
                    key={i}
                    className={clsx(
                      "flex gap-3 px-2 py-0.5",
                      line.type === "add" && "bg-tp-green/[0.13] text-emerald-200",
                      line.type === "del" && "bg-tp-red/[0.13] text-rose-200",
                      line.type === "same" && "text-zinc-400",
                    )}
                  >
                    <span className="w-8 shrink-0 select-none text-right text-[10.5px] text-zinc-600">
                      {line.lineA ?? ""}
                    </span>
                    <span className="w-8 shrink-0 select-none text-right text-[10.5px] text-zinc-600">
                      {line.lineB ?? ""}
                    </span>
                    <span className="w-3 shrink-0 select-none font-bold">
                      {line.type === "add" ? "+" : line.type === "del" ? "-" : " "}
                    </span>
                    <span className="whitespace-pre">{line.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <pre className="flex-1 overflow-auto p-5 font-mono text-[12px] leading-relaxed text-zinc-200 [scrollbar-width:thin]">
                <code>{activeCode}</code>
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
