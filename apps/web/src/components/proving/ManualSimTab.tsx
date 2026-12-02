"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Hand,
  Loader2,
  MessageSquarePlus,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { DD_LABEL, FIRM_PROGRAMS } from "@/lib/proving/firms";
import { sessionOf } from "@/lib/pilot/market";
import { SYMBOLS, isSymbol, type Timeframe } from "@/lib/vision/markets";
import {
  ACCOUNT_COLORS,
  accountState,
  type AccountState,
  type AccountTrade,
  type PropAccount,
} from "@/lib/vision/account";
import {
  dateOf,
  useAccounts,
  useHistory,
  useLibrary,
  useSaved,
  type Loaded,
} from "@/components/vision/backtest/data";
import { Replay } from "@/components/vision/backtest/Replay";
import { useVisionStore, type BacktestSettings } from "@/store/visionStore";
import { FirmMark } from "./QuickStart";

const MANUAL_STRATEGIES = [
  "VWAP Double Break v3 Sniper",
  "VWAP Double Break v2 Pro",
  "NY ORB 30m Breakout",
  "NY ORB 15m Breakout",
  "Liquidity Sweep & Reclaim",
  "Supply & Demand Retest",
  "Discretionary / Price Action",
] as const;

const MANUAL_SYMBOLS = ["NQ", "ES", "GC", "CL"] as const;
const MANUAL_TFS = ["1m", "5m", "15m", "1h"] as const;

const signed = (n: number) =>
  `${n >= 0 ? "+" : "-"}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const usd = (n: number) =>
  `$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

function Ring({
  value,
  size = 58,
  stroke = 6,
  color = "#fff",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function ManualSimTab() {
  const desk = useAccounts();
  const library = useLibrary();
  const history = useHistory(library.lib);
  const saved = useSaved();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState("");
  const [activeReplay, setActiveReplay] = useState<{
    accountId: string;
    loaded: Loaded;
    settings: BacktestSettings;
    at?: number;
  } | null>(null);

  const latestRef = useRef(new Map<string, PropAccount>());
  useEffect(() => {
    for (const a of desk.accounts ?? []) latestRef.current.set(a.id, a);
  }, [desk.accounts]);

  const saveAccount = useCallback(
    async (a: PropAccount) => {
      latestRef.current.set(a.id, a);
      return desk.save(a);
    },
    [desk],
  );

  const accounts = desk.accounts ?? [];
  const rows = useMemo(() => {
    return accounts
      .map((a) => ({ a, s: accountState(a) }))
      .filter((x): x is { a: PropAccount; s: AccountState } => x.s !== null)
      .sort((x, y) => y.a.updatedAt - x.a.updatedAt);
  }, [accounts]);

  const activeRow =
    rows.find((r) => r.a.id === selectedId) ?? rows[0] ?? null;

  // Fleet KPIs
  const fleet = useMemo(() => {
    const totalPnl = rows.reduce((acc, r) => acc + r.s.profit, 0);
    const totalTrades = rows.reduce((acc, r) => acc + r.a.trades.length, 0);
    const totalWins = rows.reduce((acc, r) => acc + r.s.wins, 0);
    const totalR = rows.reduce((acc, r) => acc + r.s.netR, 0);
    const activeCount = rows.filter((r) => r.s.status === "active").length;
    const passedCount = rows.filter(
      (r) => r.s.status === "passed" || r.a.phase === "funded",
    ).length;
    return {
      totalPnl,
      totalTrades,
      winRate: totalTrades > 0 ? Math.round((totalWins / totalTrades) * 100) : null,
      totalR,
      activeCount,
      passedCount,
    };
  }, [rows]);

  const buildAccountSettings = useCallback(
    (a: PropAccount, daysAhead = 130, tfOverride?: Timeframe): BacktestSettings => {
      const fromT = a.cursorT ?? Date.parse(`${a.startDate}T12:00:00Z`) / 1000;
      const iso = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
      const hasLib = Boolean(library.lib?.series[a.symbol]);
      return {
        ...useVisionStore.getState().bt,
        symbol: a.symbol,
        tf: tfOverride ?? a.tf,
        source: hasLib ? "library" : "feed",
        days: -1,
        from: iso(fromT - 14 * 86_400),
        to: iso(fromT + daysAhead * 86_400),
        micro: a.micro,
        contracts: a.contracts,
        sizing: a.sizing,
        riskPct: a.riskPct,
        prop: { on: true, program: a.program },
      };
    },
    [library.lib],
  );

  const openInlineReplay = useCallback(
    async (a0: PropAccount, daysAhead = 130) => {
      const a = latestRef.current.get(a0.id) ?? a0;
      setLaunchingId(a.id);
      setLaunchError("");
      const settings = buildAccountSettings(a, daysAhead);
      const loaded = await history.load(settings);
      setLaunchingId(null);
      if (!loaded) {
        setLaunchError(
          history.error || `Could not load ${a.symbol} bars for ${a.startDate}. Try another start date.`,
        );
        return;
      }
      setActiveReplay({ accountId: a.id, loaded, settings });
      document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
    },
    [buildAccountSettings, history],
  );

  const addAccountTrade = useCallback(
    (id: string, t: AccountTrade) => {
      const a = latestRef.current.get(id);
      if (!a || a.trades.some((x) => x.id === t.id)) return;
      const before = accountState(a)?.status;
      const next: PropAccount = {
        ...a,
        trades: [...a.trades, t],
        cursorT: Math.max(a.cursorT ?? 0, t.exitT),
      };
      const after = accountState(next);
      if (after && after.status !== before && after.status !== "active") {
        next.events = [
          ...next.events,
          {
            at: Date.now(),
            kind: after.status === "passed" ? "passed" : "blown",
            text: after.headline,
          },
        ];
      }
      void saveAccount(next);
    },
    [saveAccount],
  );

  const saveCursor = useCallback(
    (id: string, t: number) => {
      const a = latestRef.current.get(id);
      if (a && a.cursorT !== t) void saveAccount({ ...a, cursorT: t });
    },
    [saveAccount],
  );

  const resetAccount = async (a: PropAccount, s: AccountState, launchAfter = false) => {
    if (
      !launchAfter &&
      !confirm(
        `Reset "${a.name}"? Your current attempt (${a.trades.length} trades, ${signed(s.profit)}) will be archived in attempt history.`,
      )
    )
      return;
    const next: PropAccount = {
      ...a,
      updatedAt: Date.now(),
      cursorT: null,
      trades: [],
      resets: a.resets + 1,
      history: [
        ...a.history,
        {
          at: Date.now(),
          result: s.status === "passed" ? "Passed" : s.status === "blown" ? "Blown" : "Reset",
          trades: a.trades.length,
          pnl: s.profit,
        },
      ],
      events: [
        ...a.events,
        {
          at: Date.now(),
          kind: "reset",
          text: `Account reset (#${a.resets + 1}) after ${a.trades.length} trades (${signed(s.profit)})`,
        },
      ],
    };
    const savedAcc = await saveAccount(next);
    if (launchAfter) void openInlineReplay(savedAcc);
  };

  const promoteToFunded = async (a: PropAccount) => {
    const next: PropAccount = {
      ...a,
      id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      name: `${a.name.replace(/\s*\(Funded\)$/i, "")} (Funded)`,
      phase: "funded",
      parentId: a.id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      trades: [],
      events: [
        {
          at: Date.now(),
          kind: "funded",
          text: `Funded account opened after passing ${a.name}`,
        },
      ],
      history: [],
      resets: 0,
    };
    await saveAccount(next);
    setSelectedId(next.id);
  };

  const addJournalNote = async (a: PropAccount) => {
    const text = noteText.trim();
    if (!text) return;
    setSavingNote(true);
    await saveAccount({
      ...a,
      updatedAt: Date.now(),
      events: [...a.events, { at: Date.now(), kind: "note", text }],
    });
    setNoteText("");
    setSavingNote(false);
  };

  // ── Full Embedded Manual Trading Terminal (stays inside Proving Ground -> Manual!) ──
  const liveReplayAccount = activeReplay
    ? accounts.find((a) => a.id === activeReplay.accountId) ??
      latestRef.current.get(activeReplay.accountId) ??
      null
    : null;

  if (activeReplay && liveReplayAccount && isSymbol(activeReplay.settings.symbol)) {
    const repState = accountState(liveReplayAccount);
    const libSeries = library.lib?.series[activeReplay.settings.symbol];
    const libraryRange = libSeries
      ? {
          from: new Date(libSeries.from * 1000).toISOString().slice(0, 10),
          to: new Date(libSeries.to * 1000).toISOString().slice(0, 10),
        }
      : null;

    return (
      <div className="space-y-4">
        {/* Seamless Terminal Top Bar */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-[22px] border border-white/[0.08] bg-white/[0.03] px-4 py-3 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setActiveReplay(null)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.09] px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:bg-white/[0.16]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Manual Accounts
          </button>

          {repState && <FirmMark firmId={repState.program.firmId} size={28} />}
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-white">
              {liveReplayAccount.name}
            </p>
            <p className="truncate text-[11.5px] text-zinc-400">
              {liveReplayAccount.strategy || "VWAP Double Break v3 Sniper"} ·{" "}
              {dateOf(activeReplay.loaded.bars[0].t)} –{" "}
              {dateOf(activeReplay.loaded.bars[activeReplay.loaded.bars.length - 1].t)}
            </p>
          </div>

          {/* Quick Window Extender */}
          {libSeries && (
            <div className="ml-auto flex items-center gap-1 rounded-full bg-black/35 p-1 ring-1 ring-white/[0.08]">
              {(
                [
                  { d: 90, l: "3M" },
                  { d: 180, l: "6M" },
                  { d: 365, l: "1Y" },
                ] as const
              ).map(({ d, l }) => (
                <button
                  key={l}
                  type="button"
                  disabled={launchingId === liveReplayAccount.id}
                  onClick={() => void openInlineReplay(liveReplayAccount, d)}
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-zinc-300 transition hover:bg-white/[0.12] hover:text-white disabled:opacity-40"
                >
                  +{l}
                </button>
              ))}
            </div>
          )}

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#30D158]/15 px-2.5 py-1 text-[11px] font-semibold text-[#86efac] ring-1 ring-[#30D158]/30">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#30D158]" />
            Auto-saving live
          </span>
        </div>

        <Replay
          key={`${activeReplay.loaded.key}:${activeReplay.at ?? ""}:${liveReplayAccount.id}`}
          account={liveReplayAccount}
          onAccountTrade={(t) => addAccountTrade(liveReplayAccount.id, t)}
          onCursor={(t) => saveCursor(liveReplayAccount.id, t)}
          onMore={() => void openInlineReplay(liveReplayAccount, 180)}
          loaded={activeReplay.loaded}
          sym={SYMBOLS[activeReplay.settings.symbol]}
          tf={activeReplay.settings.tf}
          onChangeTf={async (nextTf) => {
            const nextSettings = { ...activeReplay.settings, tf: nextTf };
            const nextLoaded = await history.load(nextSettings);
            if (nextLoaded) {
              setActiveReplay({ ...activeReplay, loaded: nextLoaded, settings: nextSettings });
            }
          }}
          libraryRange={libraryRange}
          onLoadDate={
            libSeries
              ? async (iso: string) => {
                  const targetSec = Date.parse(`${iso}T12:00:00Z`) / 1000;
                  const fromSec = Math.max(libSeries.from, targetSec - 30 * 86_400);
                  const toSec = Math.min(libSeries.to, targetSec + 90 * 86_400);
                  const nextSettings: BacktestSettings = {
                    ...activeReplay.settings,
                    source: "library",
                    days: -1,
                    from: new Date(fromSec * 1000).toISOString().slice(0, 10),
                    to: new Date(toSec * 1000).toISOString().slice(0, 10),
                  };
                  const nextLoaded = await history.load(nextSettings);
                  if (nextLoaded) {
                    const idx = nextLoaded.bars.findIndex((b) => {
                      const s = sessionOf(b.t);
                      return s.date >= iso && (s.date > iso || s.minute >= 600);
                    });
                    setActiveReplay({
                      ...activeReplay,
                      loaded: nextLoaded,
                      settings: nextSettings,
                      at: idx >= 0 ? idx : undefined,
                    });
                  }
                }
              : undefined
          }
          anchor={SYMBOLS[activeReplay.settings.symbol].kind === "crypto" ? "utc" : "rth"}
          reader="dbvwap"
          startAt={activeReplay.at}
          settings={activeReplay.settings}
          onSave={async ({ trades, from, to }) => {
            const net = trades.reduce((a, t) => a + t.pnl, 0);
            const item = await saved.save({
              item: {
                kind: "replay",
                name: `${liveReplayAccount.name} · ${dateOf(from)}${dateOf(to) !== dateOf(from) ? ` – ${dateOf(to)}` : ""}`,
                symbol: activeReplay.settings.symbol,
                tf: activeReplay.settings.tf,
                summary: {
                  trades: trades.length,
                  winRate: trades.length ? trades.filter((t) => t.pnl > 0).length / trades.length : 0,
                  pnl: net,
                  netR: trades.reduce((a, t) => a + t.r, 0),
                },
              },
              settings: activeReplay.settings,
              trades: trades.map((t) => ({ ...t })),
            });
            return !!item;
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Manual Fleet Header */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-6 backdrop-blur-xl">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#5AC8FA]/10 blur-3xl" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5AC8FA]">
              <Hand className="h-3.5 w-3.5" /> Saved Manual Prop Accounts · Persistent on Disk
            </p>
            <h2 className="mt-1 text-[26px] font-bold tracking-[-0.03em] text-white">
              Manual Proving Desk
            </h2>
            <p className="mt-1 max-w-2xl text-[14px] text-zinc-400">
              Trade your own manual prop evaluations bar by bar with live drawdown, consistency caps, and strategy tracking. Every fill and candle position saves automatically so you can leave and resume anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-black shadow-[0_10px_30px_-12px_rgba(255,255,255,0.5)] transition hover:brightness-95 active:scale-[0.97]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} /> New Manual Account
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile
            label="Combined Manual P&L"
            value={signed(fleet.totalPnl)}
            sub={`${fleet.totalTrades} trades logged`}
            tone={fleet.totalPnl > 0 ? "pos" : fleet.totalPnl < 0 ? "neg" : "neutral"}
          />
          <KpiTile
            label="Active Accounts"
            value={`${fleet.activeCount}`}
            sub={`${fleet.passedCount} passed / funded`}
          />
          <KpiTile
            label="Manual Win Rate"
            value={fleet.winRate !== null ? `${fleet.winRate}%` : "—"}
            sub={fleet.totalTrades ? `${fleet.totalR >= 0 ? "+" : ""}${fleet.totalR.toFixed(1)}R net` : "Take trades to track"}
          />
          <KpiTile
            label="Local Library Ready"
            value={library.lib?.series.NQ ? "2010 – 2026" : "Loading…"}
            sub={library.lib?.series.NQ ? `${(library.lib.series.NQ.bars / 1e6).toFixed(1)}M 1m NQ bars` : "Checking local data"}
          />
        </div>
      </section>

      {/* Account Cards Grid (Lucid Trading / WalletCard style) */}
      {desk.accounts === null ? (
        <div className="rounded-[24px] border border-white/[0.06] bg-white/[0.02] p-8 text-center text-[14px] text-zinc-400">
          Loading saved manual accounts…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-white/[0.12] bg-white/[0.02] p-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#5AC8FA]/15 text-[#5AC8FA]">
            <Hand className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-[20px] font-bold text-white">
            Start your first Manual Prop Account
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[14px] text-zinc-400">
            Pick Lucid Trading, Topstep, Top One Futures, or any firm, attach your strategy (like VWAP Double Break v3 Sniper), and trade real historical sessions bar-by-bar with automatic save & resume.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-black transition hover:brightness-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} /> Create Manual Account
          </button>
        </div>
      ) : (
        <section>
          <div className="mb-3 flex items-end justify-between px-1">
            <h3 className="text-[20px] font-bold tracking-[-0.02em] text-white">
              Your Manual Accounts
            </h3>
            <p className="text-[12.5px] text-zinc-500">
              Click a card to inspect rules, coaching & journal · click Resume Replay to trade
            </p>
          </div>
          {(launchError || desk.error) && (
            <div className="mb-3 rounded-2xl border border-tp-red/35 bg-tp-red/10 px-4 py-2.5 text-[13px] text-tp-red">
              {launchError || desk.error}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {rows.map(({ a, s }) => (
              <ManualAccountCard
                key={a.id}
                account={a}
                state={s}
                active={activeRow?.a.id === a.id}
                launching={launchingId === a.id}
                onSelect={() => setSelectedId(a.id)}
                onResume={() => void openInlineReplay(a)}
                onReset={() => void resetAccount(a, s)}
                onResetAndTrade={() => void resetAccount(a, s, true)}
                onPromote={() => void promoteToFunded(a)}
                onDelete={() => {
                  if (confirm(`Delete "${a.name}"? Its saved trades and notes will be removed.`)) {
                    if (selectedId === a.id) setSelectedId(null);
                    void desk.remove(a.id);
                  }
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="group grid min-h-[280px] place-items-center rounded-[28px] border border-dashed border-white/[0.1] text-zinc-500 transition duration-300 hover:border-white/25 hover:bg-white/[0.02] hover:text-zinc-200"
            >
              <span className="flex flex-col items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.06] transition group-hover:scale-110 group-hover:bg-white/[0.1]">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-[15px] font-semibold">New Manual Account</span>
                <span className="text-[12.5px] text-zinc-600">
                  Lucid, Topstep, Apex & more
                </span>
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Selected Account Deep-Dive Inspector */}
      {activeRow && (
        <ManualAccountDetail
          account={activeRow.a}
          state={activeRow.s}
          noteText={noteText}
          savingNote={savingNote}
          onChangeNote={setNoteText}
          onAddNote={() => void addJournalNote(activeRow.a)}
          onResume={() =>
            activeRow.s.status === "blown"
              ? void resetAccount(activeRow.a, activeRow.s, true)
              : void openInlineReplay(activeRow.a)
          }
          onReset={() => void resetAccount(activeRow.a, activeRow.s)}
        />
      )}

      {/* Create Manual Account Modal */}
      {creating && (
        <CreateManualModal
          onClose={() => setCreating(false)}
          onCreate={async (acc, launchNow) => {
            await saveAccount(acc);
            setSelectedId(acc.id);
            setCreating(false);
            if (launchNow) void openInlineReplay(acc);
          }}
        />
      )}
    </div>
  );
}

function ManualAccountCard({
  account: a,
  state: s,
  active,
  launching,
  onSelect,
  onResume,
  onReset,
  onResetAndTrade,
  onPromote,
  onDelete,
}: {
  account: PropAccount;
  state: AccountState;
  active: boolean;
  launching?: boolean;
  onSelect: () => void;
  onResume: () => void;
  onReset: () => void;
  onResetAndTrade: () => void;
  onPromote: () => void;
  onDelete: () => void;
}) {
  const p = s.program;
  const isInstant = p.model === "instant";
  const statusBadge =
    s.status === "blown"
      ? { label: "Blown", cls: "bg-tp-red/20 text-tp-red", instant: false }
      : s.status === "passed"
        ? { label: "Passed!", cls: "bg-tp-green/20 text-tp-green", instant: false }
        : a.phase === "funded"
          ? isInstant
            ? { label: "Instant Funded", cls: "border border-amber-400/35 bg-amber-400/15 text-amber-300", instant: true }
            : { label: "Funded", cls: "bg-tp-green/20 text-tp-green", instant: false }
          : { label: "Evaluation", cls: "bg-white/[0.12] text-white", instant: false };

  const targetGoal = a.phase === "funded" ? p.drawdown + 500 : p.target;
  const remaining = Math.max(0, targetGoal - s.profit);
  const progress = Math.max(0, Math.min(1, s.profit / Math.max(1, targetGoal)));
  const bufferPct = Math.max(0, Math.min(1, s.buffer / Math.max(1, p.drawdown)));

  const hasCons = p.consistencyPct < 100;
  const safeDailyCap = hasCons ? Math.round((p.consistencyPct / 100) * p.target) : null;
  const bestDayPct =
    hasCons && s.profit > 0
      ? Math.min(100, Math.round((s.bestDay / s.profit) * 100))
      : 0;
  const consRatio =
    hasCons && s.profit > 0 ? Math.min(1, bestDayPct / p.consistencyPct) : 0;
  const trueBreach = Boolean(hasCons && safeDailyCap && s.bestDay > safeDailyCap);

  const wr = a.trades.length ? Math.round((s.wins / a.trades.length) * 100) : null;
  const lastSavedDate = a.cursorT
    ? new Date(a.cursorT * 1000).toISOString().slice(0, 10)
    : a.startDate;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect()}
      className={clsx(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-[28px] p-5 text-left transition duration-500 ease-spring",
        active
          ? "-translate-y-1 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] ring-2 ring-white/50"
          : "ring-1 ring-white/[0.08] hover:-translate-y-0.5 hover:ring-white/20",
      )}
      style={{
        background: `radial-gradient(130% 120% at 100% 0%, ${a.color}38, transparent 55%), linear-gradient(160deg, ${a.color}1c, rgba(20,20,22,0.94) 55%)`,
      }}
    >
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

      {/* Firm Header */}
      <div className="flex items-start gap-3">
        <FirmMark firmId={p.firmId} size={38} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white">{a.name}</p>
          <p className="truncate text-[12px] text-white/55">
            {p.firm} · {p.program} · {p.sizeLabel}
          </p>
        </div>
        <span
          className={clsx(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold",
            statusBadge.cls,
          )}
        >
          {statusBadge.instant && <Zap className="h-3 w-3 fill-amber-300 text-amber-300" />}
          {statusBadge.label}
        </span>
      </div>

      {/* Strategy & Market Pill */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-white/85 ring-1 ring-white/[0.08]">
          <Sparkles className="h-3 w-3 text-[#5AC8FA]" />
          {a.strategy || "VWAP Double Break v3 Sniper"}
        </span>
        <span className="rounded-full bg-black/30 px-2 py-0.5 font-mono text-[10.5px] text-white/60">
          /{a.micro ? `M${a.symbol}` : a.symbol} · {a.tf} · {a.sizing === "risk" ? `${a.riskPct}% risk` : `${a.contracts} cts`}
        </span>
      </div>

      {/* Hero Profit & Progress Ring */}
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p
            className={clsx(
              "text-[36px] font-bold leading-none tracking-[-0.04em] tabular-nums",
              s.profit > 0
                ? "text-white"
                : s.profit < 0
                  ? "text-tp-red"
                  : "text-white/80",
            )}
          >
            {signed(s.profit)}
          </p>
          <p className="mt-1.5 text-[12.5px] text-white/55">
            {s.status === "passed" ? (
              <span className="font-semibold text-tp-green">Target & rules met!</span>
            ) : s.status === "blown" ? (
              <span className="font-semibold text-tp-red">{s.headline}</span>
            ) : remaining > 0 ? (
              <>
                <span className="font-semibold text-white/85">{usd(remaining)}</span>{" "}
                {a.phase === "funded" ? "to payout cushion" : "to pass"}
              </>
            ) : (
              "Target reached — finish min days / consistency"
            )}
          </p>
        </div>
        <Ring
          value={progress}
          size={56}
          stroke={6}
          color={
            s.status === "blown"
              ? "rgb(var(--tp-red))"
              : s.status === "passed" || a.phase === "funded"
                ? "rgb(var(--tp-green))"
                : "#fff"
          }
        >
          <span className="text-[12.5px] font-bold tabular-nums text-white">
            {Math.round(progress * 100)}%
          </span>
        </Ring>
      </div>

      {/* Room for Drawdown Bar (Lucid style) */}
      <div className="mt-4 space-y-2.5 border-t border-white/[0.08] pt-3.5">
        <div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-white/60">Room for drawdown</span>
            <span className="font-semibold tabular-nums text-white/90">
              {usd(Math.max(0, s.buffer))}{" "}
              <span className="font-normal text-white/45">
                · floor {usd(s.threshold)}
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className={clsx(
                "h-full rounded-full transition-all",
                bufferPct > 0.5
                  ? "bg-[#30D158]"
                  : bufferPct > 0.25
                    ? "bg-[#FFD60A]"
                    : "bg-[#FF453A]",
              )}
              style={{ width: `${Math.max(4, bufferPct * 100)}%` }}
            />
          </div>
        </div>

        {/* Consistency Bar (Lucid style) */}
        {hasCons && (
          <div>
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-white/60">
                Consistency ({p.consistencyPct}% rule)
              </span>
              <span
                className={clsx(
                  "font-semibold tabular-nums",
                  trueBreach
                    ? "text-[#FF7A85]"
                    : !s.consistency.ok
                      ? "text-amber-300"
                      : "text-[#86efac]",
                )}
              >
                {s.bestDay > 0
                  ? s.profit > 0
                    ? `Best ${usd(s.bestDay)} (${bestDayPct}%)`
                    : `Best ${usd(s.bestDay)}`
                  : `Safe ≤ ${usd(safeDailyCap ?? 0)}/d`}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={clsx(
                  "h-full rounded-full transition-all",
                  trueBreach
                    ? "bg-[#FF453A]"
                    : !s.consistency.ok
                      ? "bg-[#FFD60A]"
                      : "bg-[#5AC8FA]",
                )}
                style={{ width: `${Math.max(s.bestDay > 0 ? 8 : 0, consRatio * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Mini Stats Row */}
      <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl bg-black/25 px-3 py-2 text-[11px] tabular-nums">
        <div>
          <p className="text-white/45">Win rate</p>
          <p className="font-semibold text-white">{wr !== null ? `${wr}%` : "—"}</p>
        </div>
        <div>
          <p className="text-white/45">Days</p>
          <p className="font-semibold text-white">
            {s.daysTraded}
            {p.minDays > 0 ? ` / ${p.minDays}` : ""}
          </p>
        </div>
        <div>
          <p className="text-white/45">Saved at</p>
          <p className="truncate font-semibold text-[#9BE1FF]">{fmtDate(lastSavedDate)}</p>
        </div>
      </div>

      {/* Action Buttons */}
      <div
        className="mt-4 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {s.status === "passed" && a.phase === "eval" ? (
          <button
            type="button"
            onClick={onPromote}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#30D158] px-3.5 py-2 text-[13px] font-bold text-black transition hover:brightness-105"
          >
            <CheckCircle2 className="h-4 w-4" /> Open Funded Account
          </button>
        ) : s.status === "blown" ? (
          <button
            type="button"
            disabled={launching}
            onClick={onResetAndTrade}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-2 text-[13px] font-bold text-black transition hover:brightness-105 disabled:opacity-50"
          >
            {launching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Reset &amp; Trade Again
          </button>
        ) : (
          <button
            type="button"
            disabled={launching}
            onClick={onResume}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-bold text-black transition hover:brightness-95 disabled:opacity-50"
          >
            {launching ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading chart…
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                {a.trades.length > 0 || a.cursorT ? "Resume Replay" : "Start Replay"}
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          title="Reset account (keeps history)"
          className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.08] text-white/75 transition hover:bg-white/[0.16] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Delete account"
          className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.08] text-white/60 transition hover:bg-tp-red/20 hover:text-tp-red"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function ManualAccountDetail({
  account: a,
  state: s,
  noteText,
  savingNote,
  onChangeNote,
  onAddNote,
  onResume,
  onReset,
}: {
  account: PropAccount;
  state: AccountState;
  noteText: string;
  savingNote: boolean;
  onChangeNote: (v: string) => void;
  onAddNote: () => void;
  onResume: () => void;
  onReset: () => void;
}) {
  const p = s.program;
  const hasCons = p.consistencyPct < 100;
  const safeDailyCap = hasCons
    ? Math.floor((p.consistencyPct / 100) * p.target * 0.95)
    : null;
  const maxSafeRiskPerTrade = Math.max(50, Math.round(Math.max(0, s.buffer) * 0.12));
  const avgWin = useMemo(() => {
    const ws = a.trades.filter((t) => t.pnl > 0);
    return ws.length ? ws.reduce((sum, t) => sum + t.pnl, 0) / ws.length : 0;
  }, [a.trades]);
  const avgLoss = useMemo(() => {
    const ls = a.trades.filter((t) => t.pnl < 0);
    return ls.length ? ls.reduce((sum, t) => sum + Math.abs(t.pnl), 0) / ls.length : 0;
  }, [a.trades]);
  const profitFactor =
    avgLoss > 0 && a.trades.length > 0
      ? (a.trades.filter((t) => t.pnl > 0).reduce((acc, t) => acc + t.pnl, 0) /
          Math.max(1, a.trades.filter((t) => t.pnl < 0).reduce((acc, t) => acc + Math.abs(t.pnl), 0)))
      : null;

  const notes = a.events.filter((e) => e.kind === "note").slice().reverse();

  return (
    <section className="space-y-4 rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FirmMark firmId={p.firmId} size={42} />
          <div>
            <h3 className="text-[20px] font-bold tracking-[-0.02em] text-white">
              {a.name} · Rule Desk & Journal
            </h3>
            <p className="text-[13px] text-zinc-400">
              {p.firm} {p.program} ({p.sizeLabel}) · {DD_LABEL[p.ddType]} · Strategy:{" "}
              <span className="font-medium text-white/85">
                {a.strategy || "VWAP Double Break v3 Sniper"}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 py-2 text-[13px] font-semibold text-white/80 hover:bg-white/[0.14]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={onResume}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-bold text-black hover:brightness-105",
              s.status === "blown" ? "bg-amber-400" : "bg-[#5AC8FA]",
            )}
          >
            {s.status === "blown" ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" /> Reset &amp; Trade Again
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" /> Resume Trading
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Trading Plan & Risk Guardrails */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/[0.06]">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Target className="h-3.5 w-3.5 text-[#5AC8FA]" /> Next Session Target
          </p>
          <p className="mt-1.5 text-[22px] font-bold tabular-nums text-white">
            {safeDailyCap ? `≤ ${usd(safeDailyCap)}` : usd(Math.max(0, p.target - s.profit))}
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">
            {safeDailyCap
              ? `Stops you before ${p.consistencyPct}% consistency cap (${usd((p.consistencyPct / 100) * p.target)})`
              : "No daily consistency cap on this program"}
          </p>
        </div>

        <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/[0.06]">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#30D158]" /> Safe Risk / Trade
          </p>
          <p className="mt-1.5 text-[22px] font-bold tabular-nums text-white">
            ≤ {usd(maxSafeRiskPerTrade)}
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">
            12% of your {usd(Math.max(0, s.buffer))} remaining drawdown cushion
          </p>
        </div>

        <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/[0.06]">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5 text-[#BF5AF2]" /> Execution Edge
          </p>
          <p className="mt-1.5 text-[22px] font-bold tabular-nums text-white">
            {profitFactor !== null ? `${profitFactor.toFixed(2)} PF` : "—"}
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">
            Avg Win {avgWin ? usd(avgWin) : "—"} · Avg Loss {avgLoss ? usd(avgLoss) : "—"}
          </p>
        </div>

        <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/[0.06]">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Calendar className="h-3.5 w-3.5 text-amber-300" /> Rule Checklist
          </p>
          <p className="mt-1.5 text-[15px] font-bold text-white">
            {s.daysTraded} / {Math.max(1, p.minDays)} min days
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">
            {p.dll ? `Daily loss limit: ${usd(p.dll)}` : "No daily loss limit"} · Max {a.micro ? `${p.maxMicros} micros` : `${p.maxMinis} minis`}
          </p>
        </div>
      </div>

      {/* Daily Breakdown + Trade Log + Trader Notes */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* Recent Trades */}
        <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.06]">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-[14px] font-bold text-white">
              Saved Trade Log ({a.trades.length})
            </h4>
            <span className="text-[11.5px] text-zinc-500">
              Auto-saved from Replay
            </span>
          </div>
          {a.trades.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-zinc-500">
              No trades logged yet. Click <span className="font-semibold text-white">Resume Trading</span> to place your first trade in Replay.
            </p>
          ) : (
            <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
              {[...a.trades].reverse().map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2 text-[12.5px] tabular-nums"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={clsx(
                        "rounded px-1.5 py-0.5 text-[10.5px] font-bold uppercase",
                        t.side === "long"
                          ? "bg-[#30D158]/20 text-[#86efac]"
                          : "bg-[#FF7A85]/20 text-[#FFA3AB]",
                      )}
                    >
                      {t.side === "long" ? "L" : "S"} {t.qty}
                    </span>
                    <span className="text-zinc-300">{fmtDate(t.session)}</span>
                    <span className="text-zinc-500">{t.reason}</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold">
                    <span className={t.pnl >= 0 ? "text-[#86efac]" : "text-[#FFA3AB]"}>
                      {signed(t.pnl)}
                    </span>
                    <span className="text-[11.5px] text-zinc-500">
                      {t.r >= 0 ? "+" : ""}
                      {t.r.toFixed(2)}R
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daily Sessions & Trader Notes */}
        <div className="space-y-4">
          {/* Daily P&L */}
          <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.06]">
            <h4 className="mb-2.5 text-[14px] font-bold text-white">
              Daily Sessions ({s.curve.length})
            </h4>
            {s.curve.length === 0 ? (
              <p className="text-[12.5px] text-zinc-500">
                Daily P&L & consistency tracking appears after your first session.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {s.curve.slice(-12).map((d) => {
                  const overCap = Boolean(
                    hasCons && safeDailyCap && d.pnl > (p.consistencyPct / 100) * p.target,
                  );
                  return (
                    <span
                      key={d.date}
                      title={`${fmtDate(d.date)} · Balance ${usd(d.balance)} · Floor ${usd(d.floor)}`}
                      className={clsx(
                        "inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[11px] ring-1",
                        overCap
                          ? "bg-amber-400/15 text-amber-200 ring-amber-400/40"
                          : d.pnl >= 0
                            ? "bg-[#30D158]/10 text-[#86efac] ring-[#30D158]/25"
                            : "bg-[#FF7A85]/10 text-[#FFA3AB] ring-[#FF7A85]/25",
                      )}
                    >
                      {d.date.slice(5)} · {signed(d.pnl)}
                      {overCap && <ShieldAlert className="h-3 w-3" />}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Persistent Session Notes */}
          <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.06]">
            <h4 className="mb-2 flex items-center gap-1.5 text-[14px] font-bold text-white">
              <BookOpen className="h-4 w-4 text-[#5AC8FA]" /> Session Notes
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => onChangeNote(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onAddNote()}
                placeholder="Log a lesson or plan for your next session…"
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#14171d] px-3 py-2 text-[12.5px] text-white placeholder:text-zinc-500 focus:border-[#5AC8FA] focus:outline-none"
              />
              <button
                type="button"
                disabled={savingNote || !noteText.trim()}
                onClick={onAddNote}
                className="inline-flex items-center gap-1 rounded-xl bg-white/[0.12] px-3 py-2 text-[12.5px] font-semibold text-white hover:bg-white/[0.2] disabled:opacity-40"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" /> Save
              </button>
            </div>
            {notes.length > 0 && (
              <ul className="mt-2.5 max-h-[120px] space-y-1.5 overflow-y-auto">
                {notes.map((n, i) => (
                  <li
                    key={`${n.at}-${i}`}
                    className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[12px] text-zinc-300"
                  >
                    <span className="mr-2 font-mono text-[10.5px] text-zinc-500">
                      {new Date(n.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                    {n.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function CreateManualModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (acc: PropAccount, launchNow: boolean) => Promise<void>;
}) {
  // Group FIRM_PROGRAMS by firm name so the user picks Firm -> Program -> Size cleanly (no giant native select!)
  const firms = useMemo(() => {
    const map = new Map<string, { firm: string; firmId: string; programs: Map<string, typeof FIRM_PROGRAMS> }>();
    for (const p of FIRM_PROGRAMS) {
      let entry = map.get(p.firm);
      if (!entry) {
        entry = { firm: p.firm, firmId: p.firmId, programs: new Map() };
        map.set(p.firm, entry);
      }
      const list = entry.programs.get(p.program) ?? [];
      list.push(p);
      entry.programs.set(p.program, list);
    }
    return [...map.values()];
  }, []);

  // Default to Lucid Trading 50K if available, else first 50K program
  const defaultProgram =
    FIRM_PROGRAMS.find((p) => p.firm.toLowerCase().includes("lucid") && p.size === 50000) ??
    FIRM_PROGRAMS.find((p) => p.size === 50000) ??
    FIRM_PROGRAMS[0];

  const [selectedFirmName, setSelectedFirmName] = useState(defaultProgram.firm);
  const [selectedProgramName, setSelectedProgramName] = useState(defaultProgram.program);
  const [programKey, setProgramKey] = useState(defaultProgram.key);
  const [strategy, setStrategy] = useState<string>(MANUAL_STRATEGIES[0]);
  const [symbol, setSymbol] = useState<(typeof MANUAL_SYMBOLS)[number]>("NQ");
  const [tf, setTf] = useState<(typeof MANUAL_TFS)[number]>("5m");
  const [micro, setMicro] = useState(true);
  const [contracts, setContracts] = useState(2);
  const [startDate, setStartDate] = useState("2025-12-08");
  const [customName, setCustomName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeFirm = firms.find((f) => f.firm === selectedFirmName) ?? firms[0];
  const firmProgramNames = [...activeFirm.programs.keys()];
  const activeProgramName = activeFirm.programs.has(selectedProgramName)
    ? selectedProgramName
    : firmProgramNames[0];
  const tiers = activeFirm.programs.get(activeProgramName) ?? [];
  const selectedProgram =
    tiers.find((t) => t.key === programKey) ??
    tiers.find((t) => t.size === 50000) ??
    tiers[0] ??
    FIRM_PROGRAMS[0];

  const selectFirm = (firmName: string) => {
    setSelectedFirmName(firmName);
    const f = firms.find((x) => x.firm === firmName);
    if (!f) return;
    const firstProgName = [...f.programs.keys()][0];
    setSelectedProgramName(firstProgName);
    const list = f.programs.get(firstProgName) ?? [];
    const pick = list.find((t) => t.size === 50000) ?? list[0];
    if (pick) setProgramKey(pick.key);
  };

  const selectProgram = (progName: string) => {
    setSelectedProgramName(progName);
    const list = activeFirm.programs.get(progName) ?? [];
    const pick = list.find((t) => t.size === 50000) ?? list[0];
    if (pick) setProgramKey(pick.key);
  };

  const submit = async (launchNow: boolean) => {
    setSubmitting(true);
    const color =
      ACCOUNT_COLORS[Math.floor(Math.random() * ACCOUNT_COLORS.length)];
    const name =
      customName.trim() ||
      `${selectedProgram.firm} ${selectedProgram.sizeLabel} · ${strategy.split(" ").slice(0, 2).join(" ")}`;
    const now = Date.now();
    const acc: PropAccount = {
      id: `m${now.toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      name,
      color,
      createdAt: now,
      updatedAt: now,
      program: selectedProgram.key,
      phase: selectedProgram.model === "instant" ? "funded" : "eval",
      symbol,
      tf,
      micro,
      sizing: "fixed",
      contracts: Math.max(1, contracts),
      riskPct: 0.5,
      mode: "manual",
      strategy,
      startDate,
      cursorT: null,
      trades: [],
      events: [
        {
          at: now,
          kind: "created",
          text: `Created manual ${selectedProgram.firm} ${selectedProgram.sizeLabel} (${strategy})`,
        },
      ],
      history: [],
      resets: 0,
    };
    await onCreate(acc, launchNow);
    setSubmitting(false);
  };

  const DATE_PRESETS = [
    { label: "Jan 2026", iso: "2026-01-05" },
    { label: "Dec 2025", iso: "2025-12-08" },
    { label: "Apr 2025", iso: "2025-04-01" },
    { label: "Aug 2024", iso: "2024-08-01" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/[0.14] bg-[#101218] shadow-[0_36px_110px_rgba(0,0,0,0.98)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top subtle glow */}
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#5AC8FA]/60 to-transparent" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-6 py-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5AC8FA]">
              <Hand className="h-3.5 w-3.5" /> Manual Proving Desk
            </p>
            <h3 className="mt-0.5 text-[22px] font-bold tracking-[-0.02em] text-white">
              Create Saved Prop Account
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.07] text-zinc-400 transition hover:bg-white/[0.15] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 1. Firm Picker Pills */}
          <div>
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
              1 · Prop Firm
            </p>
            <div className="flex flex-wrap gap-2">
              {firms.map((f) => {
                const active = f.firm === activeFirm.firm;
                return (
                  <button
                    key={f.firm}
                    type="button"
                    onClick={() => selectFirm(f.firm)}
                    className={clsx(
                      "inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold ring-1 transition",
                      active
                        ? "bg-white/[0.13] text-white ring-[#5AC8FA]/70 shadow-[0_0_24px_-8px_rgba(90,200,250,0.8)]"
                        : "bg-white/[0.03] text-zinc-300 ring-white/[0.08] hover:bg-white/[0.08] hover:text-white",
                    )}
                  >
                    <FirmMark firmId={f.firmId} size={22} />
                    <span>{f.firm}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Program & Size Cards */}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                2 · Program & Account Size
              </p>
              {firmProgramNames.length > 1 && (
                <div className="flex flex-wrap gap-1 rounded-xl bg-black/40 p-1 ring-1 ring-white/[0.06]">
                  {firmProgramNames.map((pn) => {
                    const isAct = pn === activeProgramName;
                    return (
                      <button
                        key={pn}
                        type="button"
                        onClick={() => selectProgram(pn)}
                        className={clsx(
                          "rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition",
                          isAct
                            ? "bg-white text-black shadow-sm"
                            : "text-zinc-400 hover:text-white",
                        )}
                      >
                        {pn}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tiers.map((t) => {
                const isAct = t.key === selectedProgram.key;
                const isInstant = t.model === "instant";
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setProgramKey(t.key)}
                    className={clsx(
                      "flex flex-col items-start rounded-2xl p-3 text-left ring-1 transition",
                      isAct
                        ? "bg-[#5AC8FA]/[0.12] ring-[#5AC8FA]/70 shadow-[0_0_24px_-10px_rgba(90,200,250,0.85)]"
                        : "bg-black/30 ring-white/[0.07] hover:bg-white/[0.05] hover:ring-white/[0.16]",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="text-[17px] font-bold tracking-tight text-white">
                        {t.sizeLabel}
                      </span>
                      {isInstant && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                          <Zap className="h-2.5 w-2.5 fill-amber-300" /> Instant
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] tabular-nums text-zinc-300">
                      Target <span className="font-semibold text-white">{usd(t.target)}</span>
                    </p>
                    <p className="text-[11px] tabular-nums text-zinc-400">
                      DD {usd(t.drawdown)} · {t.consistencyPct}% cons
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-zinc-400">
              <span>{DD_LABEL[selectedProgram.ddType]}</span>
              <span>·</span>
              <span>Max {micro ? `${selectedProgram.maxMicros} micros` : `${selectedProgram.maxMinis} minis`}</span>
              <span>·</span>
              <span>{selectedProgram.dll ? `DLL ${usd(selectedProgram.dll)}` : "No daily loss limit"}</span>
              {selectedProgram.minDays > 0 && (
                <>
                  <span>·</span>
                  <span>{selectedProgram.minDays} min days</span>
                </>
              )}
            </div>
          </div>

          {/* 3. Strategy / Playbook Pills */}
          <div>
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
              3 · Strategy / Playbook
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MANUAL_STRATEGIES.map((st, idx) => {
                const isAct = strategy === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStrategy(st)}
                    className={clsx(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 transition",
                      isAct
                        ? "bg-white text-black ring-white"
                        : "bg-white/[0.04] text-zinc-300 ring-white/[0.08] hover:bg-white/[0.09] hover:text-white",
                    )}
                  >
                    {idx === 0 && (
                      <span className={clsx("h-1.5 w-1.5 rounded-full", isAct ? "bg-emerald-600" : "bg-[#30D158]")} />
                    )}
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Market, Timeframe & Contracts */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                Market
              </p>
              <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1 ring-1 ring-white/[0.08]">
                {MANUAL_SYMBOLS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSymbol(s)}
                    className={clsx(
                      "flex-1 rounded-lg py-1.5 text-[12px] font-bold transition",
                      symbol === s
                        ? "bg-[#5AC8FA] text-black"
                        : "text-zinc-400 hover:text-white",
                    )}
                  >
                    {micro ? `M${s}` : s}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMicro((m) => !m)}
                className="mt-1.5 text-[11px] font-semibold text-[#5AC8FA] hover:underline"
              >
                Switch to {micro ? "Minis (/NQ)" : "Micros (/MNQ)"}
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                Timeframe
              </p>
              <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1 ring-1 ring-white/[0.08]">
                {MANUAL_TFS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTf(t)}
                    className={clsx(
                      "flex-1 rounded-lg py-1.5 text-[12px] font-bold transition",
                      tf === t
                        ? "bg-white text-black"
                        : "text-zinc-400 hover:text-white",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                Default Contracts
              </p>
              <div className="flex items-center justify-between rounded-xl bg-black/40 p-1 ring-1 ring-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setContracts((c) => Math.max(1, c - 1))}
                  className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.07] text-[15px] font-bold text-white hover:bg-white/[0.15]"
                >
                  −
                </button>
                <span className="text-[14px] font-bold tabular-nums text-white">
                  {contracts} {contracts === 1 ? "ct" : "cts"}
                </span>
                <button
                  type="button"
                  onClick={() => setContracts((c) => Math.min(50, c + 1))}
                  className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.07] text-[15px] font-bold text-white hover:bg-white/[0.15]"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* 5. Start Date & Optional Label */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  Start Date
                </p>
                <div className="flex gap-1">
                  {DATE_PRESETS.map((dp) => (
                    <button
                      key={dp.iso}
                      type="button"
                      onClick={() => setStartDate(dp.iso)}
                      className={clsx(
                        "rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition",
                        startDate === dp.iso
                          ? "bg-[#5AC8FA]/25 text-[#9BE1FF]"
                          : "bg-white/[0.05] text-zinc-400 hover:text-white",
                      )}
                    >
                      {dp.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="date"
                value={startDate}
                min="2010-06-07"
                max="2026-10-30"
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-[13px] font-medium text-white focus:border-[#5AC8FA] focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                Account Label (optional)
              </p>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={`${selectedProgram.firm} ${selectedProgram.sizeLabel}`}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-[13px] text-white placeholder:text-zinc-500 focus:border-[#5AC8FA] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-black/30 px-6 py-4">
          <p className="hidden text-[12px] text-zinc-400 sm:block">
            <span className="font-semibold text-white">{selectedProgram.firm}</span> · {selectedProgram.program} {selectedProgram.sizeLabel}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(false)}
              className="rounded-full bg-white/[0.08] px-4 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-white/[0.15]"
            >
              Save Only
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-black shadow-[0_10px_30px_-10px_rgba(255,255,255,0.5)] transition hover:brightness-95 active:scale-[0.98]"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Create & Start Replay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "pos" | "neg" | "neutral";
}) {
  return (
    <div className="rounded-2xl bg-black/25 px-4 py-3 ring-1 ring-inset ring-white/[0.05]">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
        {label}
      </p>
      <p
        className={clsx(
          "mt-1 text-[24px] font-bold tracking-[-0.03em] tabular-nums",
          tone === "pos"
            ? "text-[#86efac]"
            : tone === "neg"
              ? "text-[#FFA3AB]"
              : "text-white",
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[12px] text-zinc-400">{sub}</p>
    </div>
  );
}
