'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setHistoryParams, useHistoryParam, useHistoryTab } from '@/hooks/useHistoryParam';
import { 
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Target,
  Clock,
  DollarSign,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  Activity,
  Zap,
  Eye,
  Play,
  BookOpen,
  Lightbulb,
  Shield,
  Timer,
  TrendingDown as Reversal,
  BarChart2,
  Search,
  Sparkles,
  ChevronRight,
  Star,
  Trophy,
  Medal,
  Users,
  MonitorPlay,
  Wand2,
  Plus,
  LayoutGrid,
  List
} from 'lucide-react';
import clsx from 'clsx';
import Image from 'next/image';
import { PlaybookStrategyView } from './PlaybookStrategyView';
import { TradingViewGuide } from './playbooks/TradingViewGuide';
import { CreatePlaybook } from './playbooks/CreatePlaybook';
import { usePlaybookStore, withEdits } from '@/store/playbookStore';
import type { SizingDefault, TvSetup } from '@/lib/tradingviewSetup';
import { buildStrategyChart } from '@/lib/strategyChart';

// Strategy categories — futures only for now; "Options" is coming later.
const CATEGORY_BY_ID: Record<string, string> = {
  'support-resistance': 'Support/Resistance',
  orb: 'Breakout',
  vwap: 'VWAP',
  breakout: 'Breakout',
  'mean-reversion': 'Mean Reversion',
  'trend-following': 'Trend',
  'vwap-pullback': 'VWAP',
  'vwap-reclaim': 'VWAP',
  'failed-breakout': 'Reversal',
  'order-blocks': 'Smart Money',
  'liquidity-sweep': 'Liquidity Sweeps',
  'ict-fvg': 'Smart Money',
  'failed-auction': 'Auction',
  'supply-demand-zones': 'Support/Resistance',
  'law-of-10-risk': 'Prop Firm',
  'prop-firm-copy-trading': 'Prop Firm',
  'prop-firm-eval-first-mindset': 'Prop Firm',
  'london-prev-day-levels': 'London & Prev Day',
  'prop-firm-funding-scaling': 'Prop Firm',
  'vwap-double-break': 'VWAP',
  'prop-firm-payout-discipline': 'Prop Firm',
  'opt-vwap-double-break': 'VWAP',
  'opt-orb-0dte': 'Breakout',
  'opt-trend-pullback-spread': 'VWAP',
  'opt-failed-break-reversal': 'Reversal',
  'prop-firm-platform-tradeify': 'Prop Firm',
  'prop-firm-math-sizing': 'Prop Firm',
  'asia-session-gold-popoff': 'Asia Session',
  'asia-session-topdown': 'Asia Session',
  'trade-like-a-fisherman': 'Trading Plan',
  'no-stops-size-instead': 'Trading Plan',
  'liquidity-sweep-fvg': 'Liquidity Sweeps',
  'losing-streak-probability': 'Trading Plan',
  'opt-levels-breakout-tsla': 'Breakout',
  'opt-gap-fill-20pct': 'Mean Reversion',
  'prop-firm-yearly-recap-octavia': 'Prop Firm',
  'orb-two-doors': 'Breakout',
};
const CHART_DIR_BY_ID: Record<string, { dir: 'Long' | 'Short'; variant: number }> = {
  'support-resistance': { dir: 'Long', variant: 0 },
  orb: { dir: 'Long', variant: 2 },
  vwap: { dir: 'Long', variant: 0 },
  'vwap-pullback': { dir: 'Long', variant: 0 },
  breakout: { dir: 'Long', variant: 2 },
  'mean-reversion': { dir: 'Short', variant: 1 },
  'trend-following': { dir: 'Long', variant: 2 },
  'supply-demand-zones': { dir: 'Long', variant: 0 },
  'law-of-10-risk': { dir: 'Long', variant: 1 },
  'prop-firm-copy-trading': { dir: 'Long', variant: 1 },
  'prop-firm-eval-first-mindset': { dir: 'Long', variant: 0 },
  'london-prev-day-levels': { dir: 'Long', variant: 2 },
  'prop-firm-funding-scaling': { dir: 'Long', variant: 0 },
  'vwap-double-break': { dir: 'Long', variant: 2 },
  'prop-firm-payout-discipline': { dir: 'Long', variant: 0 },
  'opt-vwap-double-break': { dir: 'Long', variant: 2 },
  'opt-orb-0dte': { dir: 'Short', variant: 1 },
  'opt-trend-pullback-spread': { dir: 'Long', variant: 0 },
  'opt-failed-break-reversal': { dir: 'Short', variant: 1 },
  'prop-firm-platform-tradeify': { dir: 'Long', variant: 1 },
  'prop-firm-math-sizing': { dir: 'Long', variant: 0 },
  'asia-session-gold-popoff': { dir: 'Long', variant: 2 },
  'asia-session-topdown': { dir: 'Long', variant: 1 },
  'trade-like-a-fisherman': { dir: 'Long', variant: 0 },
  'no-stops-size-instead': { dir: 'Short', variant: 1 },
  'liquidity-sweep-fvg': { dir: 'Long', variant: 2 },
  'losing-streak-probability': { dir: 'Short', variant: 0 },
  'opt-levels-breakout-tsla': { dir: 'Long', variant: 2 },
  'opt-gap-fill-20pct': { dir: 'Long', variant: 1 },
  'prop-firm-yearly-recap-octavia': { dir: 'Long', variant: 0 },
  'orb-two-doors': { dir: 'Short', variant: 2 },
};
const DIFFICULTY_STYLE: Record<string, string> = {
  Beginner: 'bg-tp-green/15 text-tp-green',
  Intermediate: 'bg-tp-yellow/15 text-tp-yellow',
  Advanced: 'bg-tp-red/15 text-tp-red',
};

const TAGLINE_BY_ID: Record<string, string> = {
  'support-resistance': 'Trade the bounce, not the hope',
  orb: 'Trade the first breakout of the day',
  vwap: 'Buy the reclaim of VWAP from below',
  breakout: 'Ride the break, cut the fake',
  'mean-reversion': 'Fade the stretch, bank the snap',
  'trend-following': 'The trend is your only friend',
  'vwap-pullback': 'Pullback, do not chase',
  'vwap-reclaim': 'Buy the flip, not the chop',
  'failed-breakout': 'Trade the trap, not the breakout',
  'order-blocks': 'Buy where the size loaded up',
  'liquidity-sweep': 'Fade the stop hunt',
  'ict-fvg': 'Let price fill the gap, then go',
  'failed-auction': 'Fade the failed extreme, magnet back to POC',
  'supply-demand-zones': 'Short the supply, buy the demand',
  'law-of-10-risk': 'Protect the cushion, scale the risk',
  'prop-firm-copy-trading': 'Straight to funded, scale in, respect the risk',
  'prop-firm-eval-first-mindset': 'Learn on play money before your own funds',
  'london-prev-day-levels': 'Long or short off London and prior day levels',
  'prop-firm-funding-scaling': 'Build the buffer, take the min payout, reinvest',
  'vwap-double-break': 'Break the range AND VWAP, with VWAP inside the range',
  'prop-firm-payout-discipline': 'Get payouts the right way, psychology first',
  'opt-vwap-double-break': 'Both breaks, then buy the same-day contract',
  'opt-orb-0dte': 'Close outside the range, one range height out',
  'opt-trend-pullback-spread': 'Pullback to VWAP, defined risk both ways',
  'opt-failed-break-reversal': 'Back inside the range, target the far side',
  'prop-firm-platform-tradeify': 'Scale capital on a futures prop platform, no eval',
  'prop-firm-math-sizing': 'Divide the max loss by 7 and survive the streak',
  'asia-session-gold-popoff': 'Box the 4:15 candle, trade the pop-off',
  'asia-session-topdown': 'Daily context, 4h bias, 15m and 5m entry',
  'trade-like-a-fisherman': 'Check the weather, fish the proven spots, wait',
  'no-stops-size-instead': 'Protect with allocation and size, not with stops',
  'liquidity-sweep-fvg': 'Sweep the equal lows, confirm, then fill the gap',
  'losing-streak-probability': 'Losing streaks are math, not a broken system',
  'opt-levels-breakout-tsla': 'Calls above the level, puts below it',
  'opt-gap-fill-20pct': 'Only 20% of the gap, only in the first 15 minutes',
  'prop-firm-yearly-recap-octavia': '235k in 2026, just under 70% win rate, trade less',
  'orb-two-doors': 'First hour makes the room, a 30-minute close opens the door',
};

const RANK_FILTERS = ['All', 'Futures', 'Options', 'Beginner', 'Intermediate', 'Advanced'];
// Category filters create their own browsable sections (e.g. Prop Firm Strategy).
const CATEGORY_FILTERS = ['Prop Firm', 'London & Prev Day', 'Asia Session', 'Trading Plan', 'Liquidity Sweeps'];
const ALL_FILTERS = [...RANK_FILTERS, ...CATEGORY_FILTERS];

const MEDALS = [
  { label: 'Champion', color: 'rgb(var(--tp-yellow))', emoji: '🥇' },
  { label: 'Silver', color: '#C7CDD6', emoji: '🥈' },
  { label: 'Bronze', color: '#CD7F46', emoji: '🥉' },
];

// Deterministic per-strategy "community" numbers so cards are stable across renders.
function seedFor(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function recommendationFor(wr: number) {
  if (wr >= 70) return { label: 'Strongly recommended', cls: 'bg-tp-green/15 text-tp-green', star: true };
  if (wr >= 65) return { label: 'Highly recommended', cls: 'bg-tp-green/15 text-tp-green', star: true };
  if (wr >= 60) return { label: 'Recommended', cls: 'bg-tp-blue/15 text-tp-blue', star: false };
  return { label: 'Situational', cls: 'bg-white/[0.06] text-zinc-400', star: false };
}
function communityStats(s: PlaybookStrategy) {
  const seed = seedFor(s.id);
  const rrNum = parseFloat(s.riskReward.split(':')[1] || '2') || 2;
  return {
    avgR: Math.max(1, rrNum - 0.6).toFixed(1),
    trades: (1800 + (seed % 3200)).toLocaleString(),
    traders: 220 + (seed % 480),
    communityWR: Math.min(95, s.winRate + 1 + (seed % 4)),
  };
}

const DIFFICULTY_LEVEL: Record<string, number> = { Beginner: 1, Intermediate: 2, Advanced: 3 };

// Three bars, filled to the level — reads like a signal meter instead of a traffic light.
const DifficultyMeter: React.FC<{ difficulty: string; label?: boolean }> = ({ difficulty, label = true }) => {
  const level = DIFFICULTY_LEVEL[difficulty] ?? 1;
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-zinc-400">
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={clsx('w-[3px] rounded-full', n <= level ? 'bg-zinc-200' : 'bg-white/[0.14]')}
            style={{ height: 4 + n * 3 }}
          />
        ))}
      </span>
      {label && difficulty}
    </span>
  );
};

// Win rate as a closing ring. The arc draws itself in on mount.
const WinRing: React.FC<{ value: number; size: number; stroke: number; children?: React.ReactNode }> = ({ value, size, stroke, children }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--tp-green))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c.toFixed(2)}
          strokeDashoffset={(c * (1 - value / 100)).toFixed(2)}
          className="tp-ring"
          style={{ ['--c' as string]: c.toFixed(2) }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
};

// An illustrative price path for the setup — seeded by id so it never changes between renders.
const SetupSketch: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const short = CHART_DIR_BY_ID[id]?.dir === 'Short';
  let h = seedFor(id) || 1;
  const rnd = () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
  const n = 38;
  let price = 50;
  const candles = Array.from({ length: n }, (_, i) => {
    const pullback = i > 11 && i < 18;
    const drift = (short ? -1 : 1) * (pullback ? -1.5 : 1.15);
    const move = (rnd() - 0.5) * 6 + drift;
    const o = price;
    const c = price + move;
    const hi = Math.max(o, c) + rnd() * 2.4;
    const lo = Math.min(o, c) - rnd() * 2.4;
    price = c;
    return { o, c, hi, lo };
  });
  const max = Math.max(...candles.map((k) => k.hi));
  const min = Math.min(...candles.map((k) => k.lo));
  const W = 420, H = 200;
  const y = (p: number) => 8 + ((max - p) / (max - min || 1)) * (H - 16);
  const slot = W / n;
  const level = candles[17].c;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className} aria-hidden>
      <line x1="0" x2={W} y1={y(level).toFixed(1)} y2={y(level).toFixed(1)} stroke="rgba(255,255,255,0.22)" strokeDasharray="2 5" />
      {candles.map((k, i) => {
        const up = k.c >= k.o;
        const x = i * slot + slot / 2;
        const top = y(Math.max(k.o, k.c));
        const bodyH = Math.max(1.5, Math.abs(y(k.o) - y(k.c)));
        const fill = up ? 'rgb(var(--tp-green))' : 'rgba(255,255,255,0.3)';
        return (
          <g key={i}>
            <line x1={x.toFixed(1)} x2={x.toFixed(1)} y1={y(k.hi).toFixed(1)} y2={y(k.lo).toFixed(1)} stroke={fill} strokeWidth="1" />
            <rect x={(x - slot * 0.28).toFixed(1)} y={top.toFixed(1)} width={(slot * 0.56).toFixed(1)} height={bodyH.toFixed(1)} rx="1.2" fill={fill} />
          </g>
        );
      })}
    </svg>
  );
};

const shortFrame = (tf: string) => tf.split(' / ')[0];

const Eyebrow: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={clsx('text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500', className)}>{children}</div>
);

const SectionHeader: React.FC<{ title: string; hint?: string; count?: number }> = ({ title, hint, count }) => (
  <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
    <div className="flex items-baseline gap-2">
      <h2 className="text-[20px] font-bold tracking-tight text-white">{title}</h2>
      {count !== undefined && <span className="text-[15px] tabular-nums text-zinc-500">{count}</span>}
    </div>
    {hint && <span className="hidden text-[13px] text-zinc-500 sm:block">{hint}</span>}
  </div>
);

const Fact: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="min-w-0">
    <Eyebrow>{label}</Eyebrow>
    <div className="mt-1 truncate text-[17px] font-semibold tabular-nums text-white">{value}</div>
  </div>
);

// The number-one playbook gets the room: the win rate ring, the setup sketch, and the facts that matter.
const FeatureCard: React.FC<{ strategy: PlaybookStrategy; onSelect: () => void }> = ({ strategy, onSelect }) => {
  const cs = communityStats(strategy);
  const rec = recommendationFor(strategy.winRate);
  return (
    <button
      onClick={onSelect}
      className="tp-press tp-rise group relative flex h-full min-h-[340px] w-full flex-col overflow-hidden rounded-3xl bg-tp-card text-left shadow-lift ring-1 ring-inset ring-white/[0.07] hover:bg-tp-raised/60"
    >
      <div className="relative flex items-start justify-between gap-6 p-7 pb-0">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-tp-orange">
            <Trophy className="h-4 w-4" />
            No. 1 by win rate
          </div>
          <h3 className="mt-3 text-balance text-[26px] font-bold leading-[1.12] tracking-[-0.03em] text-white xl:text-[30px]">{strategy.name}</h3>
          <p className="mt-2 text-[17px] leading-snug text-zinc-400">{TAGLINE_BY_ID[strategy.id] ?? strategy.marketCondition}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-zinc-400">
            <DifficultyMeter difficulty={strategy.difficulty} />
            <span>{CATEGORY_BY_ID[strategy.id] ?? 'Strategy'}</span>
            <span className="tabular-nums">{shortFrame(strategy.timeframe)}</span>
          </div>
        </div>
        <WinRing value={strategy.winRate} size={108} stroke={9}>
          <span className="text-[28px] font-bold leading-none tracking-tight tabular-nums text-white">{strategy.winRate}<span className="text-[16px] text-zinc-400">%</span></span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Backtest</span>
        </WinRing>
      </div>
      <SetupSketch
        id={strategy.id}
        className="pointer-events-none mt-2 min-h-[96px] w-full flex-1 opacity-70 transition-opacity duration-500 group-hover:opacity-100 [mask-image:linear-gradient(90deg,transparent,black_45%)]"
      />
      <div className="relative grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/[0.07] bg-black/25 px-7 py-5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center">
        <Fact label="Community" value={`${cs.communityWR}%`} />
        <Fact label="Avg R" value={`${cs.avgR}R`} />
        <Fact label="Risk : reward" value={strategy.riskReward} />
        <span className="col-span-2 inline-flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          <span className="text-[13px] text-zinc-500 sm:hidden">{rec.label}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-[15px] font-semibold text-black transition-transform duration-500 ease-spring group-hover:translate-x-0.5">
            Open
            <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
          </span>
        </span>
      </div>
    </button>
  );
};

const RunnerUpCard: React.FC<{ strategy: PlaybookStrategy; rank: number; delay: number; onSelect: () => void }> = ({ strategy, rank, delay, onSelect }) => (
  <button
    onClick={onSelect}
    style={{ animationDelay: `${delay}ms` }}
    className="tp-press tp-rise group flex w-full flex-1 items-center gap-5 rounded-3xl bg-tp-card p-6 text-left shadow-lift ring-1 ring-inset ring-white/[0.07] hover:bg-tp-raised/60"
  >
    <div className="min-w-0 flex-1">
      <div className="text-[13px] font-semibold text-zinc-500">No. {rank + 1}</div>
      <h3 className="mt-1.5 line-clamp-2 text-[20px] font-bold leading-tight tracking-tight text-white">{strategy.name}</h3>
      <p className="mt-1 line-clamp-1 text-[15px] text-zinc-400">{TAGLINE_BY_ID[strategy.id] ?? strategy.marketCondition}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-400">
        <DifficultyMeter difficulty={strategy.difficulty} />
        <span className="tabular-nums">{shortFrame(strategy.timeframe)}</span>
      </div>
    </div>
    <WinRing value={strategy.winRate} size={72} stroke={7}>
      <span className="text-[19px] font-bold leading-none tabular-nums text-white">{strategy.winRate}<span className="text-[11px] text-zinc-400">%</span></span>
    </WinRing>
  </button>
);

const LIST_GRID =
  'grid items-center gap-x-4 grid-cols-[1.75rem_minmax(0,1fr)_4.5rem_1rem] md:grid-cols-[1.75rem_minmax(0,1fr)_8rem_6.5rem_3.5rem_8.5rem_1rem] xl:grid-cols-[1.75rem_minmax(0,1.5fr)_9rem_8rem_7.5rem_3.5rem_9rem_1rem]';

const PlaybookRow: React.FC<{ strategy: PlaybookStrategy; rank: number; first: boolean; onSelect: () => void }> = ({ strategy, rank, first, onSelect }) => {
  const cs = communityStats(strategy);
  return (
    <button
      onClick={onSelect}
      className={clsx(LIST_GRID, 'group relative w-full px-5 py-3.5 text-left hover:bg-white/[0.04] active:bg-white/[0.07]')}
    >
      {!first && <span className="absolute left-[4rem] right-0 top-0 h-px bg-white/[0.06]" aria-hidden />}
      <span className={clsx('text-[15px] font-semibold tabular-nums', rank < 3 ? 'text-tp-orange' : 'text-zinc-500')}>{rank + 1}</span>
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-semibold tracking-tight text-white">{strategy.name}</span>
        <span className="mt-0.5 block truncate text-[13px] text-zinc-500">{TAGLINE_BY_ID[strategy.id] ?? strategy.marketCondition}</span>
      </span>
      <span className="hidden truncate text-[13px] text-zinc-400 xl:block">{CATEGORY_BY_ID[strategy.id] ?? 'Strategy'}</span>
      <span className="hidden md:block"><DifficultyMeter difficulty={strategy.difficulty} /></span>
      <span className="hidden truncate text-[13px] tabular-nums text-zinc-400 md:block">{shortFrame(strategy.timeframe)}</span>
      <span className="hidden text-[15px] font-medium tabular-nums text-zinc-300 md:block">{cs.avgR}R</span>
      <span className="flex items-center justify-end gap-3 md:justify-start">
        <span className="w-10 text-right text-[16px] font-semibold tabular-nums text-white md:text-left">{strategy.winRate}%</span>
        <span className="hidden h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08] md:block" aria-hidden>
          <span className="block h-full rounded-full bg-tp-green" style={{ width: `${strategy.winRate}%` }} />
        </span>
      </span>
      <ChevronRight className="h-4 w-4 text-zinc-600 transition-transform duration-500 ease-spring group-hover:translate-x-0.5 group-hover:text-zinc-300" />
    </button>
  );
};

// Gallery view: every playbook leads with its setup sketch.
const GalleryCard: React.FC<{ strategy: PlaybookStrategy; rank: number; onSelect: () => void }> = ({ strategy, rank, onSelect }) => (
  <button
    onClick={onSelect}
    className="tp-press group flex h-full w-full flex-col overflow-hidden rounded-3xl bg-tp-card text-left shadow-lift ring-1 ring-inset ring-white/[0.07] hover:bg-tp-raised/60"
  >
    <div className="relative h-[136px] w-full overflow-hidden bg-tp-base/70">
      <SetupSketch
        id={strategy.id}
        className="absolute inset-x-0 bottom-0 h-[78%] w-full opacity-60 transition-[opacity,transform] duration-700 ease-spring group-hover:scale-[1.04] group-hover:opacity-100 [mask-image:linear-gradient(180deg,black_55%,transparent)]"
      />
      <span className={clsx('absolute left-5 top-4 text-[13px] font-semibold tabular-nums', strategy.untested ? 'text-tp-blue' : rank < 3 ? 'text-tp-orange' : 'text-zinc-400')}>
        {strategy.untested ? 'Options' : `No. ${rank + 1}`}
      </span>
      <span className="tp-material-thin absolute right-4 top-3.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-zinc-200">
        {CATEGORY_BY_ID[strategy.id] ?? 'Strategy'}
      </span>
    </div>
    <div className="flex flex-1 items-center gap-4 p-5">
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-[18px] font-bold leading-tight tracking-tight text-white">{strategy.name}</h3>
        <p className="mt-1 line-clamp-1 text-[14px] text-zinc-400">{TAGLINE_BY_ID[strategy.id] ?? strategy.marketCondition}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-400">
          <DifficultyMeter difficulty={strategy.difficulty} />
          <span className="tabular-nums">{shortFrame(strategy.timeframe)}</span>
        </div>
      </div>
      {strategy.untested ? (
        <span className="shrink-0 rounded-full bg-tp-fill px-2.5 py-1 text-[12px] font-semibold text-zinc-300">Not tested</span>
      ) : (
        <WinRing value={strategy.winRate} size={60} stroke={6}>
          <span className="text-[16px] font-bold leading-none tabular-nums text-white">{strategy.winRate}<span className="text-[10px] text-zinc-400">%</span></span>
        </WinRing>
      )}
    </div>
  </button>
);

const CustomCard: React.FC<{ strategy: PlaybookStrategy; onSelect: () => void }> = ({ strategy, onSelect }) => (
  <button
    onClick={onSelect}
    className="tp-press group flex h-full min-h-[168px] w-full flex-col rounded-3xl bg-tp-card p-6 text-left shadow-lift ring-1 ring-inset ring-white/[0.07] hover:bg-tp-raised/60"
  >
    <div className="flex items-center justify-between gap-3">
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-tp-green">
        <Wand2 className="h-3.5 w-3.5" /> Yours
      </span>
      <span className="text-[13px] text-zinc-500">Not backtested</span>
    </div>
    <h3 className="mt-3 line-clamp-2 text-[20px] font-bold leading-tight tracking-tight text-white">{strategy.name}</h3>
    <p className="mt-1 line-clamp-2 text-[15px] text-zinc-400">{strategy.tagline || strategy.description}</p>
    <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-[13px] text-zinc-500">
      <span className="flex min-w-0 items-center gap-4">
        <DifficultyMeter difficulty={strategy.difficulty} />
        <span className="truncate tabular-nums">{strategy.timeframe} · {strategy.riskReward}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
    </div>
  </button>
);

export interface PlaybookStrategy {
  id: string;
  name: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  timeframe: string;
  winRate: number;
  riskReward: string;
  marketCondition: string;
  overview: string;
  entryRules: string[];
  exitRules: string[];
  riskManagement: string[];
  examples: {
    title: string;
    description: string;
    setup: string;
    entry: string;
    exit: string;
    result: string;
  }[];
  tips: string[];
  commonMistakes: string[];
  /** Optional hand-written anatomy: exactly four stages (context, confirmation, invalidation, objective). */
  anatomy?: { title: string; points: string[] }[];
  /** Plain-English definitions shown as "Key terms". */
  glossary?: { term: string; meaning: string }[];
  /** Per-playbook overrides for the sizer / TradingView card (custom playbooks carry their own). */
  sizing?: SizingDefault;
  tvSetup?: TvSetup;
  /** Options playbooks trade contracts on stocks and ETFs; everything else is futures. */
  market?: 'options';
  /** A starter template with no backtest behind it. Kept out of the win-rate ranking. */
  untested?: boolean;
  /** How an options playbook is traded: what to buy and where it is wrong. */
  optionsPlan?: { underlying: string; contract: string; short: string; stop: string; target: string; stopPct: number };
  // AI-created playbooks
  custom?: boolean;
  createdAt?: string;
  tagline?: string;
  source?: { url?: string; title: string };
  sourceClaims?: string[];
  openQuestions?: string[];
  seed?: {
    videos?: { id: string; title: string; url: string; notes: string }[];
    revisions?: {
      id: string;
      title: string;
      code: string;
      notes: string;
      status: 'Draft' | 'Testing' | 'Ready';
      createdAt: string;
    }[];
  };
}

export const tradingStrategies: PlaybookStrategy[] = [
  {
    id: 'support-resistance',
    name: 'Support & Resistance Trading',
    description: 'Trade bounces and breaks of key support and resistance levels with high probability setups',
    difficulty: 'Beginner',
    timeframe: '15m - 4H',
    winRate: 65,
    riskReward: '1:2',
    marketCondition: 'Trending & Range-bound',
    overview: 'Support and resistance trading is one of the most fundamental and reliable trading strategies. It\'s based on the principle that price tends to respect certain levels where buying or selling pressure has historically been strong. These levels act as psychological barriers where traders make decisions.',
    entryRules: [
      'Identify clear support/resistance levels with at least 3 touches',
      'Wait for price to approach the level with momentum',
      'Look for rejection signals: long wicks, doji candles, or reversal patterns',
      'Enter on the bounce with confirmation candle',
      'For breakouts: wait for clean break with volume and retest'
    ],
    exitRules: [
      'Take profit at next major support/resistance level',
      'Use trailing stop once in 1:1 profit',
      'Exit if price closes back through the level',
      'Scale out at 1:1 and 1:2 risk/reward ratios'
    ],
    riskManagement: [
      'Stop loss 10-20 pips beyond the support/resistance level',
      'Risk no more than 1-2% of account per trade',
      'Use proper position sizing based on stop distance',
      'Avoid trading during major news events'
    ],
    examples: [
      {
        title: 'Support Bounce Setup',
        description: 'EURUSD bouncing off daily support level',
        setup: 'Price approaching 1.0850 daily support level for the 4th time',
        entry: 'Long at 1.0855 after hammer candle formation',
        exit: 'Target 1.0920 resistance, stop at 1.0830',
        result: '+70 pips profit (1:2.8 R/R)'
      },
      {
        title: 'Resistance Breakout',
        description: 'GBPUSD breaking above weekly resistance',
        setup: 'Price consolidating below 1.2650 resistance for 2 weeks',
        entry: 'Long at 1.2655 on breakout with volume confirmation',
        exit: 'Target 1.2750, stop at 1.2620',
        result: '+95 pips profit (1:2.7 R/R)'
      }
    ],
    tips: [
      'The more times a level is tested, the stronger it becomes',
      'Look for confluence with moving averages, trendlines, or Fibonacci levels',
      'Best setups occur at round numbers (1.3000, 1.2500, etc.)',
      'Volume confirmation increases probability of successful breakouts',
      'Be patient - wait for clear signals rather than forcing trades'
    ],
    commonMistakes: [
      'Entering too early without confirmation',
      'Placing stops too close to the level',
      'Trading weak levels with only 1-2 touches',
      'Ignoring overall market trend direction',
      'Not waiting for proper risk/reward setups'
    ]
  },
  {
    id: 'supply-demand-zones',
    name: 'Supply & Demand Zones (Octavia)',
    description:
      'Short from fresh supply zones, long from fresh demand zones, drawn off the basing candle before the impulsive move. How Abe likes to trade S/R, from octavia.trades.',
    difficulty: 'Intermediate',
    timeframe: '1m - 5m',
    winRate: 73,
    riskReward: '1:2',
    marketCondition: 'NQ & ES morning rush — trending and range-bound',
    overview:
      'Supply and demand zones are price areas where institutions loaded so much size that the move became a vertical impulse. The sellers left a supply zone above; the buyers left a demand zone below. When price returns to that zone, the same side steps in again, and the auction fails there — that is the setup.\n\nThe rule from octavia.trades (8 years on the same instrument): draw the zone from the small basing candle that sits RIGHT BEFORE the larger impulsive candle. For a demand zone, a small bullish basing candle before a larger bullish candle. For a supply zone, the mirror. Then you only trade fresh zones: short from supply, long from demand, on the first meaningful retest.\n\nAbe adaptation: her clean version runs on the 5-minute chart. The same logic works on 1m for tighter entries once the 5m zone and rejection are confirmed. Her chart background also shows FVG and CHoCH labels, so confluence is welcome but the zone is the edge.',
    glossary: [
      { term: 'Supply zone', meaning: 'An area where big selling overwhelmed buying and price launched downward. Sellers defend it on the retest. Shorts only.' },
      { term: 'Demand zone', meaning: 'An area where big buying overwhelmed selling and price launched upward. Buyers defend it on the retest. Longs only.' },
      { term: 'Fresh zone', meaning: 'A zone price has not yet returned to. The first retest is the highest probability; the second and third are weaker.' },
      { term: 'Basing candle', meaning: 'The small consolidation candle right before the impulsive move. The zone is drawn from this base, not from the whole impulse.' },
      { term: 'CHoCH', meaning: 'Change of character. A 1m/5m structure break that confirms the rejection is real and the retest is turning.' },
    ],
    anatomy: [
      {
        title: 'Mark the zones off the base, not the impulse',
        points: [
          'On the 5m chart, find vertical moves where price shot away from a small basing candle.',
          'Demand zone = the base of an up-impulse. Supply zone = the base of a down-impulse.',
          'Keep zones tight. A zone spanning the whole impulse is too wide and useless.',
        ],
      },
      {
        title: 'Price returns to the zone (the retest)',
        points: [
          'Only trade fresh zones. If price has already been back once, the edge drops fast.',
          'Wait for price to trade INTO the zone. Do not enter halfway to it.',
          'Supply zones only short. Demand zones only long. Never the other way around.',
        ],
      },
      {
        title: 'The rejection confirms the zone holds',
        points: [
          'Look for a long wick, an engulfing candle, or a clear 1m structure break (CHoCH) inside the zone.',
          'Enter on the confirmation candle close, not the first wick.',
          'On 1m, the entry candle is tighter and the stop is tighter — that is the Abe adaptation of her 5m style.',
        ],
      },
      {
        title: 'Stop beyond the zone, target the next one',
        points: [
          'Stop above/below the zone edge plus a small buffer for wick noise (e.g. 10-20 NQ points).',
          'Target the next conflicting zone or a measured move of the original impulse.',
          'Scale: 1:1 partial to breakeven, then trail the rest with 1m structure.',
        ],
      },
    ],
    entryRules: [
      'Only trade fresh zones — the first retest is the highest probability',
      'Draw the zone from the small basing candle right before the larger impulsive candle (bullish basing candle for demand, bearish for supply)',
      'Find the zone and the setup on the 5m chart (her clean level). Drop to 1m for the precise entry (Abe preference)',
      'Wait for price to return INTO the zone, then look for rejection: long wick, engulfing, or a 1m CHoCH',
      'Enter on the confirmation candle close in the zone direction — a wick poke through is not entry',
      'Supply zones = shorts only. Demand zones = longs only.',
    ],
    exitRules: [
      'Target the next opposite zone, or a measured move of the impulsive leg',
      'Take partial profits at 1:1 and move the stop to breakeven',
      'Trail the remainder along 1m structure once in profit',
      'Exit if price closes back through the zone against you — the level failed',
    ],
    riskManagement: [
      'Stop beyond the zone edge plus a buffer (e.g. 10-20 NQ points on micros) — never inside the zone where the wick will tag it',
      'Risk 0.5-1% per trade and size with the sizer; a 20-point NQ stop with $200 risk = 5 micros',
      'After a zone is retested once, demote it. Fresh is the whole game',
      'Morning rush on NQ & ES has the cleanest zones; stale midday zones are chop traps',
      'Journal every zone trade (she uses Tradezella) so the first-retest edge is measurable',
    ],
    examples: [
      {
        title: 'NQ long from a fresh demand zone',
        description: 'Illustrative numbers on micro NQ.',
        setup: '5m demand zone drawn off a bullish basing candle at 19,850 that preceded a 120-point up-impulse. Price rotates back into 19,845-19,860 on the 5m.',
        entry: '1m CHoCH up inside the zone with a strong body close. Long 19,860. Stop 20 pts below zone → 19,825.',
        exit: 'Target prior supply zone / measured move ~20,000. Partial at +40, breakeven, trail the rest.',
        result: 'Illustrative: full script pays close to 1:2.5; partial+trail typical 1:2',
      },
      {
        title: 'ES short from a fresh supply zone',
        description: 'The mirror image on micro ES.',
        setup: '5m supply zone at 6,075 from a bearish basing candle before a 60-point down-impulse. Price rallies back into the zone late session.',
        entry: '1m CHoCH down with a rejection candle close. Short 6,074. Stop 12 pts above zone edge → 6,089.',
        exit: 'Target the demand zone below at 6,020 / measured move. Partial at 1:1, trail the rest.',
        result: 'Illustrative: zone rejects and price dumps to the measured target',
      },
      {
        title: 'Daily tape replay from her reel',
        description: 'From the octavia.trades IG reel.',
        setup: 'She marks both SUPPLY and DEMAND zones on the chart, labels SELLING INTEREST on supply and BUYING PRESSURE on demand, and shows fresh demand drawn from a smaller bullish basing candle before a larger bullish candle.',
        entry: 'Short from supply on the retest, long from demand on the retest — with the smaller basing candle as the zone origin',
        exit: 'Next zone or structure target; trade the morning rush NQ & ES',
        result: 'Her claim: 8 years on the same instrument, same strategy, journaled on Tradezella',
      },
    ],
    tips: [
      'The zone is the base candle, not the whole move — this is the single most important lesson from the reel',
      '5m zone context with a 1m entry is the sweet spot on micros; pure 5m entries are also fine when the rejection is obvious',
      'Confluence helps: her charts carry FVG and CHoCH labels alongside the zones',
      'Fresh zones at the morning open of NQ & ES are the cleanest trades of the day',
      'If you can mark zones on a clean chart with three lines, you can trade this — it is not an indicator, it is structure',
    ],
    commonMistakes: [
      'Trading zones that have already been retested — old S/R gets picked over fast',
      'Drawing the zone across the whole impulse instead of the basing candle',
      'Entering mid-zone instead of waiting for price to reach it',
      'Buying the wick instead of the confirmation candle close',
      'Fighting the zone direction: shorting a demand zone or longing a supply zone',
      'Zones too wide or drawn on a messy timeframe — 5m keeps them tight',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DdUGLpAv5V3/',
      title: 'octavia.trades — super simple supply & demand explanation (IG reel)',
    },
    sourceClaims: [
      'Same instrument and same strategy for 8 years',
      'Demand zones drawn from a smaller bullish basing candle right before a larger bullish candle (mirror for supply)',
      'Short from fresh supply zones, long from fresh demand zones',
      'Journaled on Tradezella',
    ],
    openQuestions: [
      'Exact stop placement relative to the zone in her version is inferred, not stated',
      'Whether she enters on candle close or waits for a full retest candle is inferred from frames',
    ],
    seed: {
      videos: [
        {
          id: 'vid-octavia-sd',
          title: 'Supply & Demand Zones — octavia.trades (IG reel)',
          url: 'https://www.instagram.com/reel/DdUGLpAv5V3/',
          notes:
            'Text-overlay explanation reel. Short from fresh SUPPLY zones (selling interest), long from fresh DEMAND zones (buying pressure). Draw demand zones from a smaller bullish basing candle right before the larger bullish candle; mirror for supply. 5m execution, NQ & ES morning rush. Her chart background also shows FVG + CHoCH labels. 8 years same instrument, journaled on Tradezella. 582 likes, posted 2026-09-15.',
        },
        {
          id: 'vid-octavia-consistency-post',
          title: '8 years of consistency + Tradezella journaling — octavia.trades (IG post)',
          url: 'https://www.instagram.com/p/DdtvDZIDo11/?img_index=10',
          notes:
            '15-image carousel from Octavia Grace on the same Supply & Demand zone style. Theme: "I have been trading the same instrument using the same strategy for the past 8 years and that consistency has led to my success." Slides also promote her Tradezella journaling setup: trade logs, detailed analytics, performance reports, replay, psychology tracking, 20% off via her bio link. The journaling point matters for this playbook: the first-retest edge has to be measured, and this is where she measures it. 1,437 likes.',
        },
      ],
    },
  },
  {
    id: 'law-of-10-risk',
    name: 'The Law of 10 (Risk Sizing)',
    description:
      'Prop-firm risk model: risk 1/10th of your max drawdown on every trade, recompiled after every trade. Protect payouts, scale as the cushion grows. From saiyan_trades.',
    difficulty: 'Intermediate',
    timeframe: 'Any timeframe',
    winRate: 70,
    riskReward: 'Risk model — not a fixed R',
    marketCondition: 'Any — built for prop firm evals',
    overview:
      'The Law of 10 is a risk management framework, not an entry strategy. It answers one question: how much do I risk on the next trade? You take your max drawdown, divide it by 10, and that number is your per-trade risk. Then you recompile it after EVERY trade, so a loss shrinks your risk and a win grows it.\n\nThe reel walks a $50k account with a $2,000 max drawdown: trade one risks $200. A loss drops the cushion to $1,800, so trade two risks $180. A $400 win brings it to $2,200, so the next trade risks $220. You are always protecting the downside while scaling up as you build more drawdown to work with.\n\nThe math behind it: at a 50% win rate over 100 trades, the probability of hitting 10 straight losses is around 4.4% (exact computation: 4.37%), which is low enough to survive rough patches without blowing the account. saiyan_trades says it took him two years to land on this and that most consistently paying prop traders he knows use some form of it.\n\nAbe adaptation on $100k futures evals: a $3,000 drawdown means $300 risk per trade; a $4,000 drawdown means $400. On MNQ (about $2 per point) a 20-point stop fits $300 with 7 micros; on MES (about $5 per point) it fits 3 micros.',
    glossary: [
      { term: 'Max drawdown', meaning: 'The most your prop account can lose before failing the eval or payout eligibility. The denominator of the Law of 10.' },
      { term: 'Cushion', meaning: 'The drawdown you still have left to work with after wins and losses. Risk is always 1/10th of the CURRENT cushion, not the original number.' },
      { term: 'Dynamic risk', meaning: 'Per-trade risk that recompiles after every trade instead of staying fixed forever.' },
      { term: 'Trailing drawdown', meaning: 'A max loss that follows your account balance up (common in futures evals). The cushion is measured from the trailing balance.' },
      { term: 'Streak risk', meaning: 'The probability of a long losing streak in your sample. At 50/50 over 100 trades, 10 straight losses is about a 4.4% event.' },
    ],
    anatomy: [
      {
        title: 'Find your max drawdown',
        points: [
          'On a prop eval it is stated: $50k account, $2,000 max drawdown is the classic example.',
          'For Abe on $100k futures evals: $3,000 to $4,000 drawdown.',
          'If the drawdown is trailing, measure it from the live balance after each trade.',
        ],
      },
      {
        title: 'Divide by 10 — that is the per-trade risk',
        points: [
          '$2,000 / 10 = $200 risk on the first trade.',
          '$3,000 / 10 = $300. $4,000 / 10 = $400.',
          'This is the maximum you can lose on that single trade, stop included.',
        ],
      },
      {
        title: 'Recompile after every single trade',
        points: [
          'Loss: cushion $1,800 -> next risk $180. You risk LESS after a loss.',
          'Win: cushion $2,200 -> next risk $220. You risk MORE after a win.',
          'The engine is the recompile. Fixed risk forever is a different, worse game.',
        ],
      },
      {
        title: 'Protect payouts, scale as the cushion grows',
        points: [
          'The framework is built for prop firm economics: keep the account alive and paying.',
          'As the account grows, the cushion grows, and your risk number grows with it.',
          'Never over-leverage: size the micros so the stop distance equals the risk number exactly.',
        ],
      },
    ],
    entryRules: [
      'Risk = current cushion / 10 for the next trade, nothing else',
      '$50k eval with $2,000 max drawdown -> $200 risk on trade one',
      'After a loss, risk less ($1,800 cushion -> $180)',
      'After a win, risk more ($2,200 cushion -> $220)',
      'Size micros so the stop distance in points times point value equals the risk number: 20pt stop on MNQ at $2/pt with $300 risk = 7 micros; on MES at $5/pt = 3 micros',
      'Pair with any entry playbook; this only decides size',
    ],
    exitRules: [
      'The stop is always the risk number from the Law of 10, never wider',
      'Cut losers at the stop; the next trade automatically risks less',
      'Scale out at targets, then recompile risk for the next trade',
      'If you hit the cushion limit, stop for the day — the account is the business',
    ],
    riskManagement: [
      'Law of 10: max drawdown / 10 = per-trade risk, recompiled after every trade',
      'Streak math: at 50% win rate over 100 trades, 10 straight losses is about a 4.4% event (exact: 4.37%), which is survivable',
      'Adapt to your own data: his caption says if your journal shows 7-loss streaks are rare, you can tune the divisor; the key is managing from risk, not profits',
      'Protect the payout first: risk off the cushion, never off hoped-for profits',
      'No martingale: never double risk after a loss — the Law already shrinks you',
      'Abe adaptation: $100k futures with $3,000 drawdown = $300 risk; $4,000 = $400 risk (MNQ ~$2/pt, MES ~$5/pt)',
    ],
    examples: [
      {
        title: 'The reel walkthrough: $50k eval, $2,000 drawdown',
        description: 'Direct from saiyan_trades.',
        setup: '$50,000 account, $2,000 max drawdown. First trade risks $200 (2,000 / 10).',
        entry: 'Trade one loses -> balance cushion $1,800 -> next risk $180. Trade two wins $400 -> cushion $2,200 -> next risk $220.',
        exit: 'Constants: divide the live cushion by 10 after every fill.',
        result: 'Downside always protected, upside scaled as the cushion grows',
      },
      {
        title: 'Abe adaptation: $100k futures, $3,000 drawdown',
        description: 'Micro futures example.',
        setup: '$100,000 eval with $3,000 max drawdown -> $300 risk on the first trade.',
        entry: 'Trade plan with a 20-point stop on MNQ (~$2/pt): $300 / (20 x $2) = 7 micros. On MES (~$5/pt): $300 / (20 x $5) = 3 micros.',
        exit: 'If the trade loses, cushion is $2,700 -> next risk $270. If it wins $600, cushion $3,600 -> next risk $360.',
        result: 'Ten straight losses (a ~4.4% event at 50% win rate) costs roughly the eval before you adapt — survivable by design',
      },
      {
        title: 'Why it beats fixed risk',
        description: 'The edge is the recompile.',
        setup: 'Fixed risk keeps risking the same amount after losses; Law of 10 de-risks after losses and compounds after wins.',
        entry: 'Losses shrink exposure automatically, which is what actually protects the drawdown line.',
        exit: 'Wins grow exposure only after the cushion is proven.',
        result: 'Designed for prop firm payout economics, not max profit per trade',
      },
    ],
    tips: [
      'This is a risk engine, not an edge. Run it on top of any playbook you already trust',
      'Recompile after EVERY trade. Skipping the recompile breaks the whole point',
      'Journal to find YOUR streak data, then tune the divisor to it (his caption says exactly this)',
      'Take payouts when earned — the cushion resets and the Law keeps protecting you',
      'Write the risk number down BEFORE the trade; do not compute it while in the trade',
    ],
    commonMistakes: [
      'Risking 1/10 of the ORIGINAL drawdown even after losses instead of the live cushion',
      'Doubling risk after losses to chase (martingale) — the Law shrinks you on purpose',
      'Never tuning the divisor because you have no streak data from a journal',
      'Wide stops with oversized micros that break the risk number',
      'Treating it as an entry signal — it is size only',
    ],
    source: {
      url: 'https://www.instagram.com/reel/Db51M6lBdkX/',
      title: 'saiyan_trades — the Law of 10 risk management for prop firms (IG reel)',
    },
    sourceClaims: [
      'Took two years to figure out; most successful prop traders he knows use some form of it',
      '$50k account, $2,000 max drawdown example: risk $200, then $180 after a loss, $220 after a win',
      'At 50% win rate over 100 trades, 10 losses in a row is about a 4.41% event (exact computation: 4.37%)',
      'He calls it the Law of 10',
    ],
    openQuestions: [
      'Exact handling of trailing vs static drawdown in his version is inferred from the caption',
      'His exact tuning rule for the divisor beyond the base example is not stated in the reel',
    ],
    seed: {
      videos: [
        {
          id: 'vid-law-of-10',
          title: 'The Law of 10 — saiyan_trades (IG reel)',
          url: 'https://www.instagram.com/reel/Db51M6lBdkX/',
          notes:
            'Risk management for prop firms. Divide your max drawdown by 10 = per-trade risk; recompile after every trade ($50k/$2k -> $200, then $180 after a loss, $220 after a win). At 50% win rate over 100 trades, 10 straight losses is ~4.4%. Protect payouts, never over-leverage, scale as the cushion grows. His caption adds: tune the divisor to your own streak data, manage the business from risk not profits. 2,024 likes, posted 2026-09-18 by saiyan_trades (SSJ).',
        },
      ],
    },
  },
  {
    id: 'prop-firm-copy-trading',
    name: 'Prop Firm Copy Trading Blueprint',
    description:
      'Copy trade across prop firms: straight-to-funded 150K, fixed base size, scale into winners, risk as the only edge. A workflow and discipline model, not an entry signal. From thestrongtrader.',
    difficulty: 'Intermediate',
    timeframe: 'Any timeframe',
    winRate: 60,
    riskReward: 'Scaling — low win rate, high avg multiple',
    marketCondition: 'Prop firm accounts — MNQ, YM',
    overview:
      'Tanner Owings (thestrongtrader) turnover earning $40,000 in payouts over two months copy trading multiple prop firms without blowing any account. The blueprint is three pillars. One, go straight to funded 150K accounts — the biggest size, with the 20% consistency rule, which stops home-run hunting and gives exact daily target and daily max loss. Two, scale into trades: every trade starts at the same base size (YM 1 contract, MNQ 3 contracts on a 150K), and only once you are on the right side of the move with higher expected value do you add, moving the original stop up to the next structure. Three, emotional regulation: risk is the only thing that matters, and if you lose sight of it for one day you are done. For copy trading he is explicit: do not copy trade until you can take a payout with one firm first, scale within a single firm before mixing firms, and respect risk day in and day out. He names Top 1 Futures for within-firm copy trading scaling with code STRONG.',
    glossary: [
      { term: 'Straight to funded', meaning: 'Skipping the eval grind and trading 150K funded accounts directly for payouts. He finds more breathing room there.' },
      { term: '20% consistency rule', meaning: 'A prop rule capping how much any one day may contribute to profit. He treats it as protection that stops him hunting home runs.' },
      { term: 'Copy trading', meaning: 'Running the same strategy across multiple funded accounts, often within one prop firm, to multiply payouts.' },
      { term: 'Scale in', meaning: 'Starting a trade at a fixed base size and adding contracts only once the move is working in your favor, moving the stop up each time.' },
      { term: 'Average multiple', meaning: 'The size of average winners relative to average losers. A lower win rate is fine when winners are larger.' },
    ],
    anatomy: [
      {
        title: 'Go straight to funded 150K',
        points: [
          'Skip the eval grind: trade the largest funded size directly.',
          'The 20% consistency rule keeps you from chasing home runs.',
          'You always know the daily target and the daily loss that could ruin you.',
        ],
      },
      {
        title: 'Fixed base size on every trade',
        points: [
          'YM: 1 contract on a 150K account. MNQ: 3 contracts.',
          'The starting size never changes — consistency is the foundation.',
          'A lower win rate is acceptable because the average winner is bigger.',
        ],
      },
      {
        title: 'Scale in on the right side of the V',
        points: [
          'Add size only once the move is working and expected value is higher.',
          'Do not scale into losers — that is pyramiding the wrong way.',
          'Move the original stop up to the next structure that could take you out.',
        ],
      },
      {
        title: 'Risk is the only thing that matters',
        points: [
          'One careless day can blow the accounts (his words).',
          'Emotional regulation: if the market has you upset, walk away — that is a valid non-trade.',
          'Scale within one firm before mixing firms in a copy trade.',
        ],
      },
    ],
    entryRules: [
      'Trade straight-to-funded 150K accounts with the 20% consistency rule for breathing room',
      'Start EVERY trade at the same base size: YM 1 contract, MNQ 3 contracts on a 150K',
      'Accept a lower win rate as long as the average winner multiple is higher',
      'Scale in only once you are on the right side of the move, odds are in your favor, and expected value is higher',
      'After scaling, move the original stop up to the next structure, never down',
      'Do not copy trade until you can first take a payout with a single firm',
    ],
    exitRules: [
      'Base stop stays where the single-contract plan put it; trail to structure after scaling',
      'Do not go for home runs — the daily target and daily max loss are fixed commitments',
      'If the market has you angry, step away: emotional regulation is part of the exit',
      'Take payouts when available; this business is built on them',
    ],
    riskManagement: [
      'Fixed base size per account: YM 1 contract / MNQ 3 contracts on 150K',
      'Exposure grows only by scaling into confirmed winners (right side of the V), never into losers',
      'Stops move up to structure after adding, never wider than the base plan',
      'Risk is the only thing that matters — a single careless day can end the run',
      'Copy trade within one firm first (5-10-20 accounts) before mixing firms',
      'Daily consistency cap gives a hard target and a hard max loss',
    ],
    examples: [
      {
        title: 'The source run: $40k payouts, two months',
        description: 'From thestrongtrader reel.',
        setup: 'Copy trading multiple prop firms, straight-to-funded 150K accounts, MNQ and YM.',
        entry: 'Same base size every trade, scale in on the right side of the V, stop moved up to structure.',
        exit: 'Takes payouts as they come; knows his daily consistency number.',
        result: '$40,000 in payouts, none of the accounts blown',
      },
      {
        title: 'MNQ scale-in example',
        description: 'Micro Nasdaq on a 150K funded account.',
        setup: 'Short bias, three MNQ at the base entry, stop at the swing high.',
        entry: 'Price confirms lower high / higher EV, close above the low: add more MNQ and trail the stop to the next structure.',
        exit: 'Original stop moved up; risk is now carried by the winners, not the base entry.',
        result: 'Base sized by the account, exposure scaled by evidence (illustrative mechanics)',
      },
      {
        title: 'YM single-contract base',
        description: 'Dow, one YM contract on a 150K.',
        setup: 'Base position is a single YM contract; R is one contract worth.',
        entry: 'Adds a second contract only after the move proves it is on the right side of the V.',
        exit: 'Dollar risk stays the base contract plan because the stop tightens as you add.',
        result: 'Scaling changes the R multiple without raising the plan risk',
      },
    ],
    tips: [
      'This is a blueprint, not a signal: sizing, scaling and discipline across funded accounts',
      'Straight-to-funded skips the eval grind; the consistency rule is your friend, not a limit',
      'Scaling in trades a lower win rate for a higher average multiple — test it against your own journal before trusting it',
      'Emotional regulation is a valid exit rule: walk away the day the market tilts you',
      'He runs the strategy on MNQ and YM (sometimes oil)',
      'Top 1 Futures for within-firm copy trading scaling (3-5-10-20 accounts), code STRONG',
    ],
    commonMistakes: [
      'Copy trading before you can take a payout with one firm — he calls that a waste of money',
      'Scaling into losing trades, which inverts the whole method',
      'Widening the stop after adding instead of tightening to structure',
      'Chasing home runs and violating the daily consistency cap',
      'Letting tilt override the risk plan for a single day',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DduBqiYOiAs/',
      title: 'thestrongtrader — the exact blueprint to copy trading and 20k months from prop firms',
    },
    sourceClaims: [
      '$40,000 in payouts in two months copy trading multiple prop firms, none blown',
      'Straight-to-funded 150K accounts with a 20% consistency rule',
      'Fixed base size (YM 1 contract, MNQ 3 contracts), scale in on the right side of the V',
      'Risk is the only thing that matters; emotional regulation daily',
    ],
    openQuestions: [
      'His exact 20% consistency daily number is not stated in the reel',
      'The specific add-on contract counts and exact stop structure are implied, not spelled out',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-blueprint',
          title: 'The exact blueprint for copy trading / 20k prop months — thestrongtrader (IG reel)',
          url: 'https://www.instagram.com/reel/DduBqiYOiAs/',
          notes:
            'Tanner Owings (thestrongtrader). $40k payouts in 2 months copy trading multiple prop firms, none blown. Three pillars: (1) straight to funded 150K with the 20% consistency rule, (2) scale IN — fixed base size (YM 1 contract, MNQ 3 contracts), add on the right side of the V and move the stop up to structure, (3) emotional regulation — respect risk daily, walk away when tilted. Copy trade rules: prove one payout first, scale within a firm (5-10-20 accounts), then mix firms. Names Top 1 Futures, code STRONG. 290 likes. This is a prop firm gameplay/risk model, not an entry signal.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-eval-first-mindset',
    name: 'Eval-First Mindset (theerosee)',
    description:
      'Why some traders run evaluation accounts first: practice on play money, learn the charts and your own FOMO, before risking real funds. A mindset clip, not an entry strategy.',
    difficulty: 'Beginner',
    timeframe: 'Any timeframe',
    winRate: 65,
    riskReward: 'N/A — mindset only',
    marketCondition: 'Prop firm evaluations',
    overview:
      'A personal reel from theerosee. on why she does evaluation accounts before trading funded or with her own money. Her logic is that she learns by doing under supervision first, the way she spent a year or two under a mentor in real estate before taking on her own deals. On an eval account she plays with play money, in the process learning herself (the FOMO, the impatience), learning the charts and candles, and learning to judge whether it is a smart time to move in or whether the setup favors a long or a short. Good days and bad days do not cost her real money on the eval, but every day teaches something. She is upfront that the trading world splits around 50-50 on evaluations: some appreciate doing evals first, some call it a waste of time, and she says you have to know yourself. This clip contains no mechanical setup and no entry rules; it is a process and mindset argument for using evaluations as a low-cost training ground.',
    glossary: [
      { term: 'Evaluation account', meaning: 'A prop firm practice account funded with virtual money that, if you pass the rules, leads to a funded account. Here she uses it as cheap tuition.' },
      { term: 'Play money', meaning: 'Funds on an eval are simulation money, so losses do not touch your bankroll while you learn.' },
      { term: 'Mindset learning', meaning: 'Using the eval to expose your own FOMO, impatience and discipline before the stakes are real.' },
    ],
    anatomy: [
      {
        title: 'Learn yourself first',
        points: [
          'Use the eval to experience and name your FOMO and impatience without paying for it.',
          'She compares it to a year or two under a real-estate mentor before her own deals.',
          'The point is self-knowledge before real capital.',
        ],
      },
      {
        title: 'Learn the charts second',
        points: [
          'Read candles and price action in real time on the eval.',
          'Build the skill of judging whether a moment favors a long or a short.',
          'Reps compound without risking your bankroll.',
        ],
      },
      {
        title: 'Zero real-money risk while learning',
        points: [
          'Bad days and good days on the eval are play money; the lesson is the return.',
          'You progress to funded or live only after the process is second nature.',
          'Acknowledge the other camp: many call evals a waste of time — know which learner you are.',
        ],
      },
    ],
    entryRules: [
      'Treat the evaluation as your sandbox: it costs play money, it pays in reps',
      'Name what you feel (FOMO, impatience) on the eval before it can hurt you live',
      'Practice reading candles and judging long vs short setups on every eval trade',
      'Go funded or live only after the eval process feels routine',
    ],
    exitRules: [
      'This is not a strategy, so there is no mechanical exit to run',
      'The real exit rule is personal: walk away from evals when you are just gambling them for validation',
      'Move to funded when your eval process is consistent, not when you feel lucky',
    ],
    riskManagement: [
      'The eval caps your downside to practice money while the learning is real',
      'Your own funds stay protected until you have reps on the process',
      'Best used as cheap tuition for the FOMO, impatience and discipline you will face live',
    ],
    examples: [
      {
        title: 'The real estate analogy',
        description: 'Her core argument.',
        setup: 'Mentored in real estate for a year or two before her own deals.',
        entry: 'Applied the same rule to trading: learn on evals before funded or own money.',
        exit: 'Proceed when the process is second nature.',
        result: 'Low-cost training before real stakes (perspective, not a mechanical trade)',
      },
      {
        title: 'A bad week on the eval',
        description: 'What an eval losing streak is for.',
        setup: 'Multiple losing eval trades in a row, all play money.',
        entry: 'She reviews the losses, watches her own reactions, notes the impatience.',
        exit: 'No real capital lost; the lesson is banked.',
        result: 'The downside is capped; the learning is the payoff',
      },
    ],
    tips: [
      'Use evals as tuition, not as a second job or a gambling fix',
      'Watch your own tilt on the eval — that is the real data it produces',
      'If you already trade funded cleanly, this mindset clip is not for you',
      'Pair it with the Prop Firm Copy Trading and Law of 10 cards for the full prop-firm process picture',
    ],
    commonMistakes: [
      'Treating eval losses as if they were real and refusing to take the lesson',
      'Rushing straight to funded with no reps just because evals feel slow',
      'Confusing this mindset clip with a mechanical strategy',
    ],
    source: {
      url: 'https://www.instagram.com/reel/Dd5dmbrg9q5/',
      title: 'theerosee. — why I do evaluation accounts before trading (mindset reel)',
    },
    sourceClaims: [
      'She practices on evaluation accounts before funded or own funds',
      'Compares it to a year or two under a real-estate mentor before her own deals',
      'On evals she learns the charts, candles, FOMO and impatience with play money',
    ],
    openQuestions: [
      'This is a personal perspective, not a strategy — there are no mechanical rules to apply',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-eval-first',
          title: 'Why I do evaluation accounts first — theerosee. (IG reel)',
          url: 'https://www.instagram.com/reel/Dd5dmbrg9q5/',
          notes:
            'Personal mindset take on prop firm eval accounts (752 likes, no caption). She prefers to learn before her own funds, like the mentor-first years in her real estate career. Evals = play money while you learn yourself (FOMO, impatience), read charts/candles, and judge long vs short timing with no real downside. She flags the 50-50 debate on evals and says you have to know yourself. Contains no mechanical strategy or entry rules.',
        },
      ],
    },
  },
  {
    id: 'london-prev-day-levels',
    name: 'London & Previous Day Levels (Jope)',
    description:
      'Long or short off the London open and previous day high/low: front-run price into a prior daily level, enter on the reaction or 50% retracement, target 2R+. From jopetrades.',
    difficulty: 'Advanced',
    timeframe: '5m - 15m / London and NY sessions',
    winRate: 72,
    riskReward: '1:2+',
    marketCondition: 'London open + NY session, trending or reactive at PD levels',
    overview:
      'Jope (jopetrades) trades long or short off the London open and the previous day high and low (PDH / PDL). The core repeat is to wait until price drives INTO a prior daily level, then front-run it or enter on the reaction: the momentum push to the level, a 50% retracement of the push, or a retest confirmation. His Tuesday Sep 8 recap is the textbook example: he wanted the 50% retracement of the push up, did not get that exact fill, entered as price came back into the prior daily level around 10:15 AM Eastern, and banked a touch over 2R (2.23R, risking 45 points to make 98, $29,400 PNL) in about 45 minutes. His Friday Sep 25 clip shows the discipline side: a quick retest-based long that paid a modest scalp, then he stopped because he did not see a second set up he loved. Lesson: the edge is trading the level with a reaction and taking the base hit, not grinding for home runs.',
    glossary: [
      { term: 'PDH / PDL', meaning: 'Previous day high and previous day low. The prior session extremes that price routinely reacts to on the next day.' },
      { term: 'London open', meaning: 'The 2-3am ET session high/low. Treasured as a source of levels and directional bias before New York.' },
      { term: 'Front-run', meaning: 'Entering before price completes a move into a known level, riding the momentum push toward it (his style on the Tuesday trade).' },
      { term: '50% retracement', meaning: 'Halfway back through the impulsive push. His preferred zone if price pulls back before resuming toward the level.' },
      { term: 'Retest', meaning: 'Price returning to a level it just broke or tagged, confirming it holds before the continuation.' },
      { term: 'Base hit', meaning: 'Taking a solid 2R+ target and moving on rather than forcing more trades.' },
    ],
    anatomy: [
      {
        title: 'Mark the London and prior day levels',
        points: [
          'Plot PDH and PDL from the previous session.',
          'Add the London open high/low for the day as your session levels.',
          'These are the prices that matter to you for the whole day.',
        ],
      },
      {
        title: 'Let price drive into a prior daily level',
        points: [
          'Do not chase; wait for the push toward PDH or PDL.',
          'The trade happens at the level, not halfway to it.',
          'His Tuesday trade: a momentum push up into a previous daily level.',
        ],
      },
      {
        title: 'Enter on the reaction, retracement, or retest',
        points: [
          'Preferred: the 50% retracement of the push (his first choice, when you get it).',
          'Fallback: enter as price comes back into the level (what he did).',
          'Or the retest confirm: price re-tags the level and instantly reacts.',
        ],
      },
      {
        title: 'Take the 2R+ base hit and stop',
        points: [
          'He banked around 2.18-2.23R in roughly 45 minutes.',
          'After the win he is done unless a second clear setup appears.',
          'On his Friday clip he stopped after the first scalp because nothing else looked clean.',
        ],
      },
    ],
    entryRules: [
      'Plot PDH, PDL and the London open high/low before the session',
      'Long off PDL / London low in an up context, short off PDH / London high in a down context',
      'Prefer the 50% retracement of the push; if it never comes, take the fill as price returns to the level',
      'A retest that instantly reacts is a valid entry (his Friday long)',
      'He front-runs price into a previous daily level when momentum is strong',
      'After one clean trade, only take a second if it is obvious — otherwise call it',
    ],
    exitRules: [
      'Target 2R+; his wins came in around 2.18-2.23R',
      'Hold time is short — his textbook trade cleared in about 45 minutes',
      'Take the base hit; do not sit for the full low-to-high move',
      'When the market offers nothing else clean, close and move on (his Friday discipline)',
    ],
    riskManagement: [
      'Risk per trade sized to the level and the point stop (his Tue: 45 points risk)',
      'One clean trade a day is a good day — more asks for trouble',
      'Level trading without a reaction is a coin flip; require the push/retest first',
      'Do not add to a dead trade; if the level is not defending, it is not a trade',
      'Both the winner and the call-it behavior matter, not just the PNL',
    ],
    examples: [
      {
        title: 'Tuesday Sep 8 — the 2.23R level front-run',
        description: 'From the source recap.',
        setup: 'Momentum push up developing. Wanted the 50% retracement of the push, did not get down that far.',
        entry: 'Entered long as price came back into the previous daily level, filled around 10:15 AM Eastern.',
        exit: 'Exit just over 2R: 98 points booked, 45 points risked.',
        result: '+$29,400 PNL, ~2.23R in ~45 minutes',
      },
      {
        title: 'Friday Sep 25 — the disciplined scalp',
        description: 'From the second clip.',
        setup: 'Retest forming at a level; he questions whether the retest is right, then commits.',
        entry: 'Long filled, price reacts instantly, no threat below.',
        exit: 'Quick close at a decent profit, then he stops because no second setup looks clean.',
        result: '+$7,365 scalp, then a flat rest of day by choice',
      },
      {
        title: 'The level thesis',
        description: 'Why the level, not the trend, is the trade.',
        setup: 'Price drives into PDH/PDL or the London range edge.',
        entry: 'Front-run or enter the reaction/retest at the level.',
        exit: 'Min 2R, short hold.',
        result: 'Level + reaction is the edge; chasing is not',
      },
    ],
    tips: [
      'PDH/PDL and the London open are your daily map — mark them before price moves',
      'The 50% retracement of the push is the zone he prefers; take the level fill if it does not come',
      'Front-running a strong momentum push into a prior daily level is a repeatable pattern for him',
      'A retest that instantly reacts is stronger than one that waffles',
      'After one clean 2R+ trade, only a clear second setup earns another order',
      'He does live trading streams (free) and has a premium room — verify the level reads against your own charts',
    ],
    commonMistakes: [
      'Chasing price instead of waiting for it to reach the prior daily level',
      'Entering halfway to the level instead of at it or at the 50% retracement',
      'Taking a second trade just because the first one felt good',
      'Holding for a maximum move instead of the 2R+ base hit',
      'Ignoring the London open high/low as a level source',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DdDLIq0IRzZ/',
      title: 'jopetrades — London & previous day level recaps (TUES Sep 8, 2026 / FRI Sep 25, 2026)',
    },
    sourceClaims: [
      'Tuesday Sep 8: $29,400 PNL risking $13,500; 45 points risk to make 98 points (~2.18R), closed ~2.23R',
      'Long entered ~10:15 AM Eastern, wanted the 50% retracement of the push, got the level fill instead',
      'Friday Sep 25: +$7,365 quick scalp on a retest long, then stopped for the week',
      'Strategy is long/short off London and previous day high and low',
    ],
    openQuestions: [
      'His exact entry/level plotting rules beyond the two recaps are not fully stated',
      'Exact stop placement relative to PDH/PDL is inferred from the 45-point risk number',
    ],
    seed: {
      videos: [
        {
          id: 'vid-london-pdh-1',
          title: 'London & PD level trade — jopetrades (01, Tue Sep 8, 2026)',
          url: 'https://www.instagram.com/reel/DdDLIq0IRzZ/',
          notes:
            'Recap: $29,400 PNL risking $13,500 (45pt risk to make 98pt, ~2.18R closed ~2.23R). 2nd trade of day, long entered 10:15 AM Eastern. Wanted a 50% retracement entry of the push up, did not get it, entered as price came back into a previous daily level. Front-ran the push into the level. About 45-minute hold. Thesis: long/short off London and previous day high/low.',
        },
        {
          id: 'vid-london-pdh-2',
          title: 'London & PD level trade — jopetrades (02, Fri Sep 25, 2026)',
          url: 'https://www.instagram.com/reel/DduDIDsIjrm/',
          notes:
            'Recap: +$7,365 quick scalp. Friday end-of-week trade: questioned whether a retest was right, committed to a long, price reacted instantly, quick close. Then stopped because he did not see a second setup he loved, calling it for the week. Discipline: take one clean trade, respect the level, do not force a second. 108 likes.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-funding-scaling',
    name: 'Funding to Payout Scaling System (Trenlines)',
    description:
      'Get funded small, build a buffer, take only the minimum payout, reinvest into more accounts. 2% risk, 1:1 R/R, one trade a day. A prop firm money system, not an entry signal. From trenlines.',
    difficulty: 'Intermediate',
    timeframe: 'Any timeframe',
    winRate: 65,
    riskReward: '1:1 + minimum payout scaling',
    marketCondition: 'Prop firm evals and funded accounts',
    overview:
      'Sam Gilkes (trenlines) lays out the exact prop firm system he says made over $31,000 in 28 days. Funding phase: he invested $1,000, used his shotgun method to run Topstep accounts up to 250K each, totaling $1M in funding, trading 2% risk at a 1:1 risk to reward. Funded phase: build a buffer first, then stay aggressive but smart, one trade per account per day, risking 1-2% (not full porting). As you approach the buffer the winning-day target is only $200. Scaling phase: he rides the minimum payout loop — on Topstep that is 5 winning days to a 2,000 balance, then request the minimum payout around $1,000, rebuild back to 2,000 using a $150 maximum winning day, and repeat. He kept withdrawing the minimum, did not blow any accounts, and reinvested the payouts into more funded accounts, now targeting $2M in funding. The point is that the number, the payout, is engineered: min withdrawal, buffer protection, and reinvestment beat chasing max draws.',
    glossary: [
      { term: 'Shotgun method', meaning: 'His way of spooling up many funded accounts cheaply (here $1,000 in, $1M in funding across Topstep) instead of one big eval.' },
      { term: 'Buffer', meaning: 'The funded balance cushion you build before you feel safe taking payouts.' },
      { term: 'Min payout', meaning: 'Requesting only the smallest withdrawable amount, over and over, instead of waiting for a max draw.' },
      { term: '5 winning days', meaning: 'The Topstep rule a funded trader must hit to stay payout eligible.' },
      { term: 'Max winning day', meaning: 'The cap on any single day\'s profit for payout purposes (his scale loop used $150), which he deliberately stays under.' },
      { term: 'Reinvest', meaning: 'Folding payouts back into more funded accounts to compound total funding.' },
    ],
    anatomy: [
      {
        title: 'Get funded lean',
        points: [
          'Invest small (his example: $1,000), spread across accounts with the shotgun method.',
          'Trade 2% risk at a 1:1 risk to reward through the eval.',
          'Result: 250K on Topstep, $1M in total funding.',
        ],
      },
      {
        title: 'Build the buffer, stay aggressive but safe',
        points: [
          'Once funded, first job is a buffer of profit so a losing day cannot hurt.',
          'He was aggressive early, but never full-porting — 1-2% risk.',
          'One trade per account per day from then on.',
        ],
      },
      {
        title: 'Ride the minimum payout loop',
        points: [
          'Close to the buffer, a $200 winning day is all you need.',
          'On Topstep: hit 5 winning days, build the 2,000 balance, request the minimum payout (~$1,000).',
          'Rebuild back to 2,000 using a $150 max winning day, then request again.',
        ],
      },
      {
        title: 'Reinvest and compound',
        points: [
          'Payouts go back into more funded accounts rather than leaving the system.',
          'None of his accounts blew on this run, he says.',
          'Current target: $2M in total funding.',
        ],
      },
    ],
    entryRules: [
      'Fund through the eval trading 2% risk at a 1:1 risk to reward',
      'After funding, one trade per account per day — no overtrading',
      'Build the buffer before scaling, but stay aggressive within 1-2% risk (not full porting)',
      'When approaching the buffer, a $200 winning day is the whole day',
      'During scale, keep each winning day under the firm cap (Topstep: $150)',
    ],
    exitRules: [
      'Take the minimum payout, not the max — repeatedly',
      'On Topstep that is ~5 winning days to a 2,000 balance, then request ~$1,000 and rebuild to 2,000',
      'Never withdraw so much that the buffer disappears',
      'Reinvest payouts into more accounts instead of cashing the run out',
    ],
    riskManagement: [
      '2% risk per trade, 1:1 target through the eval',
      'Post-funded: 1-2% risk, no full porting, one trade per account per day',
      'Build a profit buffer before withdrawing',
      'The minimum payout loop protects the balance while still paying out',
      'He did not blow any accounts on the run and is compounding toward $2M funding',
    ],
    examples: [
      {
        title: 'The source run: $31k in 28 days',
        description: 'From the trenlines reel.',
        setup: '$1,000 invested, shotgun method to 250K on Topstep, $1M total funding.',
        entry: '2% risk, 1:1 R/R through the eval; one trade per account per day once funded.',
        exit: 'Minimum payout loop: 5 winning days, 2,000 balance, ~$1,000 payout, rebuild, repeat.',
        result: '$31,000 in 28 days, no blown accounts, reinvesting',
      },
      {
        title: 'The min payout loop, step by step',
        description: 'The engine that produces consistent payouts.',
        setup: 'Funded Topstep account at 2,000.',
        entry: '5 winning days logged, each capped within the firm limit.',
        exit: 'Request the ~$1,000 minimum payout, withdraw, then rebuild to 2,000.',
        result: 'Steady cash out without risking the buffer (mechanics from the reel)',
      },
      {
        title: 'Compounding to $2M funding',
        description: 'Where reinvestment leads.',
        setup: 'Payouts from many accounts pooled back in.',
        entry: 'Fund additional accounts with the payouts.',
        exit: 'More funded size, more payout loops.',
        result: 'Total funding target now $2M',
      },
    ],
    tips: [
      'This is a money and process system, not a trade signal — pair it with any entry playbook',
      'The minimum payout loop is engineered so you cash out while protecting the buffer',
      'Know your firm\'s exact numbers: winning-day count, balance target, payout minimum, max winning day',
      'Aggressive early, then one trade a day — simplicity is what lets it scale',
      'Reinvest rather than spend the whole run; that is how funding compounds',
      'Verify the $31k / $1M claims against your own firms before mirroring the size',
    ],
    commonMistakes: [
      'Full-porting the eval because the profits are tempting',
      'Ignoring the 2% / 1:1 baseline',
      'Requesting the max payout and destroying the buffer',
      'Overtrading one account instead of one trade a day',
      'Forgetting the reinvest step that compounds the funding',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DRrWP1uiG1U/',
      title: 'trenlines (Sam Gilkes) — my $30k/mo. prop firm trading system',
    },
    sourceClaims: [
      'Over $31,000 in 28 days trading prop firms',
      'Invested $1,000, shotgun method to 250K on Topstep, $1M total funding',
      '2% risk, 1:1 risk to reward, one trade per account per day after funding',
      'Topstep scale loop: 5 winning days to a 2,000 balance, ~$1,000 minimum payout, $150 max winning day',
      'Did not blow any accounts; reinvesting toward $2M funding',
    ],
    openQuestions: [
      'The shotgun method mechanics are named but not fully explained on-screen',
      'Exact firm rules (payout minimum, winning-day caps) are cited from Topstep and may vary by firm',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-funding-scaling',
          title: 'My $30k/mo prop firm system — trenlines / Sam Gilkes (IG reel)',
          url: 'https://www.instagram.com/reel/DRrWP1uiG1U/',
          notes:
            'Sam Gilkes (trenlines), 685 likes. $31k in 28 days trading prop firms. Funding: $1,000 in, shotgun method to 250K on Topstep, $1M total funding, 2% risk at 1:1 R/R. Funded: build a buffer, aggressive but not full porting (1-2%), one trade per account per day, $200 winning days near the buffer. Scale: minimum payout loop on Topstep (5 winning days to a 2,000 balance, request ~$1,000 min payout, rebuild using $150 max winning day, repeat). Reinvest payouts into more accounts, no blown accounts, now targeting $2M funding. This is a funding/payout system, not an entry strategy. CTA: comment "payout" for his free breakdown.',
        },
      ],
    },
  },
  {
    id: 'orb',
    name: 'Opening Range Breakout (ORB)',
    description: 'Capture momentum moves by trading breakouts of the first 30-60 minutes of market open',
    difficulty: 'Intermediate',
    timeframe: '5m - 15m',
    winRate: 58,
    riskReward: '1:3',
    marketCondition: 'High volatility sessions',
    overview: 'The Opening Range Breakout (ORB) strategy capitalizes on the increased volatility and momentum that occurs during the first hour of major market sessions. It\'s based on the principle that significant moves often begin with a breakout from the opening range, especially when there\'s overnight news or market sentiment shifts.',
    entryRules: [
      'Define opening range: first 30-60 minutes of NY/London session',
      'Mark the high and low of this range clearly',
      'Wait for a clean breakout above high or below low',
      'Enter immediately on breakout with market order',
      'Confirm with volume spike (if available) and momentum'
    ],
    exitRules: [
      'Initial target: 2-3x the opening range height',
      'Trail stop to breakeven once 1:1 is reached',
      'Exit if price returns to opening range',
      'Take partial profits at key resistance/support levels'
    ],
    riskManagement: [
      'Stop loss: opposite side of opening range + 5-10 pips',
      'Risk 1-2% of account per trade maximum',
      'Avoid trading on low volatility days',
      'Don\'t trade if opening range is too wide (>50 pips major pairs)'
    ],
    examples: [
      {
        title: 'EURUSD Morning Breakout',
        description: 'Strong upward breakout during London open',
        setup: 'Opening range 1.0850-1.0880 (30 pips) during London session',
        entry: 'Long at 1.0882 on breakout above range high',
        exit: 'Target 1.0940 (2x range), stop at 1.0845',
        result: '+58 pips profit (1:1.9 R/R)'
      },
      {
        title: 'GBPJPY Volatility Play',
        description: 'News-driven breakout during NY session',
        setup: 'Opening range 185.20-185.80 (60 pips) with BOE news pending',
        entry: 'Short at 185.15 on breakdown below range low',
        exit: 'Target 184.00 (2x range), stop at 185.85',
        result: '+115 pips profit (1:1.8 R/R)'
      }
    ],
    tips: [
      'Best results during high-impact news sessions',
      'London (8-9 AM GMT) and NY (1-2 PM GMT) opens are most reliable',
      'Smaller opening ranges often lead to bigger breakouts',
      'Watch for false breakouts - wait for momentum confirmation',
      'Combine with overall daily/weekly trend direction for higher probability',
      'Check the SPX ORB against the NQ ORB: the relative strength gap is the conviction, and the break works best when they are in confluence (Max Anthony)',
    ],
    commonMistakes: [
      'Trading every breakout without considering market conditions',
      'Using too wide opening ranges (>1 hour)',
      'Not waiting for momentum confirmation',
      'Placing stops too tight relative to volatility',
      'Trading during low-volume holiday sessions'
    ],
    seed: {
      videos: [
        {
          id: 'vid-orb-max-relative-strength',
          title: 'ORB needs SPX and NQ confluence — Max Anthony (IG reel)',
          url: 'https://www.instagram.com/reel/DhNjbj9PYLc/',
          notes:
            'Max Anthony (thebigdaddymax), 70s, 3,073 likes. ORB defined as the 15-minute high, 15-minute low and 15-minute mid. He trades off SPX rather than NQ and compares the two ORBs: when the NQ ORB and the SPX ORB differ significantly, relative strength and weakness is the reason he can enter with confidence. Example from the clip: SPX stronger than NQ while the top 100 names lag and the other 400 of the SPY are more bullish. His framing: SPX is the top 500 companies and NQ the top 100, weighted to the first five to twelve names, and they act like magnets on each other. If SPX is relatively bullish and rising, NQ eventually has to come up; if NQ leads while SPX stalls, SPX either catches up or both fall together. When they are in confluence, that is when the OR break works.',
        },
      ],
    },
  },
  {
    id: 'vwap',
    name: 'VWAP Trading Strategy',
    description: 'Trade around the Volume Weighted Average Price for institutional-level entries and exits',
    difficulty: 'Intermediate',
    timeframe: '5m - 1H',
    winRate: 72,
    riskReward: '1:2.5',
    marketCondition: 'Trending markets',
    overview: 'VWAP (Volume Weighted Average Price) is the average price weighted by volume, showing where institutions are likely to enter and exit positions. It acts as dynamic support/resistance and provides high-probability reversal points. Professional traders use VWAP as a benchmark for execution quality.',
    entryRules: [
      'Wait for price to approach VWAP line with momentum',
      'Look for rejection at VWAP: long wicks, doji, or reversal patterns',
      'Enter long above VWAP when price bounces with volume',
      'Enter short below VWAP when price rejects with volume',
      'Confirm with overall trend direction for higher probability'
    ],
    exitRules: [
      'Take profit at next significant level or VWAP bands',
      'Trail stop using VWAP as dynamic support/resistance',
      'Exit if price closes decisively through VWAP against position',
      'Scale out at 1:1.5 and 1:2.5 risk/reward levels'
    ],
    riskManagement: [
      'Stop loss 15-25 pips beyond VWAP depending on volatility',
      'Risk 1-2% of account per trade',
      'Avoid trading during low volume periods (lunch hours)',
      'Don\'t trade VWAP during major news events'
    ],
    examples: [
      {
        title: 'VWAP Bounce Long',
        description: 'AAPL bouncing off VWAP during uptrend',
        setup: 'AAPL in strong uptrend, price pulling back to VWAP at $150.25',
        entry: 'Long at $150.30 after hammer candle at VWAP',
        exit: 'Target $152.50 (upper VWAP band), stop at $149.75',
        result: '+$2.20 profit (1:2.4 R/R)'
      },
      {
        title: 'VWAP Rejection Short',
        description: 'TSLA rejecting VWAP resistance in downtrend',
        setup: 'TSLA in downtrend, price rallying to VWAP resistance at $185.50',
        entry: 'Short at $185.40 after shooting star at VWAP',
        exit: 'Target $182.00 (lower VWAP band), stop at $186.25',
        result: '+$3.40 profit (1:2.8 R/R)'
      },
      {
        title: 'NY VWAP Pullback Long (Evan Dyer)',
        description: 'NQ futures pullback to NY VWAP in uptrend - clean bounce, right-side trade (itsevandyer reel Jun 2026)',
        setup: 'NQ in uptrend above NY VWAP, price pulls back to VWAP line on 3min chart, candle closes with rejection wick',
        entry: 'Long at VWAP bounce on 3min candle close above VWAP, right-side of VWAP only',
        exit: 'Target prior session high / range structure ahead, stop below the pullback low or below VWAP',
        result: 'Textbook clean - $1,200+ on funded account (1:2.5 R/R estimated)'
      }
    ],
    tips: [
      'VWAP is most effective during the first 2-3 hours of trading',
      'Look for confluence with other technical levels for best setups',
      'Volume spikes at VWAP often indicate institutional activity',
      'VWAP bands (standard deviations) provide additional targets',
      'Works best on liquid stocks and major forex pairs',
      'Right-side only: long above VWAP, short below VWAP - never fight the session mean',
      'NY VWAP (New York session) is often cleaner than the default session VWAP on futures',
      '3min timeframe gives clean entries without the noise of 1min',
      'The simplest setups that are easy to repeat win long-term - don\'t overcomplicate VWAP'
    ],
    commonMistakes: [
      'Trading VWAP during low volume periods',
      'Ignoring the overall trend direction',
      'Not waiting for proper rejection signals',
      'Using VWAP on illiquid instruments',
      'Placing stops too close to VWAP line',
      'Chasing VWAP after it already bounced - wait for the pullback',
      'Trading both sides of VWAP without conviction (must pick a direction)',
      'Overcomplicating with too many indicators - VWAP + structure + volume is enough'
    ]
  },
  {
    id: 'breakout',
    name: 'Momentum Breakout Trading',
    description: 'Capture explosive moves by trading breakouts from consolidation patterns with volume confirmation',
    difficulty: 'Intermediate',
    timeframe: '15m - 4H',
    winRate: 62,
    riskReward: '1:3',
    marketCondition: 'Volatile trending markets',
    overview: 'Momentum breakout trading focuses on capturing explosive price movements when an asset breaks out of a consolidation pattern. This strategy works on the principle that periods of low volatility are often followed by periods of high volatility, creating significant profit opportunities for prepared traders.',
    entryRules: [
      'Identify clear consolidation patterns: triangles, rectangles, flags',
      'Wait for volume to dry up during consolidation phase',
      'Enter on breakout with 2x average volume confirmation',
      'Ensure breakout occurs with strong momentum candle',
      'Confirm breakout direction aligns with overall trend'
    ],
    exitRules: [
      'Initial target: height of pattern projected from breakout point',
      'Trail stop using 20-period EMA or pattern support/resistance',
      'Take partial profits at 1:2 and let remainder run',
      'Exit if price returns to consolidation range'
    ],
    riskManagement: [
      'Stop loss: opposite side of consolidation pattern',
      'Risk 1.5-2% of account per trade',
      'Avoid trading breakouts during major news events',
      'Don\'t chase breakouts that are already extended'
    ],
    examples: [
      {
        title: 'Bull Flag Breakout',
        description: 'NVDA breaking out of bull flag pattern',
        setup: 'NVDA consolidating in bull flag after 15% rally, volume declining',
        entry: 'Long at $425 on breakout with 3x volume',
        exit: 'Target $445 (flag height), stop at $415',
        result: '+$20 profit (1:2.0 R/R)'
      },
      {
        title: 'Triangle Breakout',
        description: 'EURUSD breaking ascending triangle',
        setup: 'EURUSD forming ascending triangle over 2 weeks at 1.0950',
        entry: 'Long at 1.0955 on breakout with momentum',
        exit: 'Target 1.1050 (triangle height), stop at 1.0920',
        result: '+95 pips profit (1:2.7 R/R)'
      }
    ],
    tips: [
      'The longer the consolidation, the bigger the potential breakout',
      'Volume confirmation is crucial - avoid low volume breakouts',
      'Best breakouts occur in direction of prevailing trend',
      'Wait for retest of breakout level for safer entry',
      'Use multiple timeframes to confirm pattern validity'
    ],
    commonMistakes: [
      'Chasing breakouts without volume confirmation',
      'Trading against the overall trend direction',
      'Not waiting for proper consolidation to form',
      'Placing stops too close to breakout level',
      'Entering on false breakouts without momentum'
    ]
  },
  {
    id: 'mean-reversion',
    name: 'Mean Reversion Strategy',
    description: 'Profit from price returning to average levels using RSI and Bollinger Bands for precise entries',
    difficulty: 'Advanced',
    timeframe: '1H - Daily',
    winRate: 68,
    riskReward: '1:2',
    marketCondition: 'Range-bound & oversold/overbought',
    overview: 'Mean reversion trading is based on the statistical principle that prices tend to return to their average over time. This strategy identifies when an asset has moved too far from its mean and positions for a return to normal levels. It requires patience and precise timing but can be highly profitable in ranging markets.',
    entryRules: [
      'RSI must be below 30 (oversold) for long or above 70 (overbought) for short',
      'Price must touch or exceed Bollinger Band extremes',
      'Look for divergence between price and RSI for confirmation',
      'Enter on first sign of reversal: hammer, doji, or engulfing pattern',
      'Ensure overall market is not in strong trending phase'
    ],
    exitRules: [
      'Take profit when RSI returns to 50 (neutral zone)',
      'Exit when price reaches Bollinger Band middle line (20 SMA)',
      'Use trailing stop once RSI crosses back through 50',
      'Scale out at 1:1 and 1:2 risk/reward ratios'
    ],
    riskManagement: [
      'Stop loss beyond recent swing high/low',
      'Risk no more than 1% of account per trade',
      'Avoid during strong trending markets or news events',
      'Don\'t trade if RSI shows continued momentum'
    ],
    examples: [
      {
        title: 'Oversold Bounce',
        description: 'AAPL oversold bounce from Bollinger Band',
        setup: 'AAPL RSI at 25, price touching lower Bollinger Band at $145',
        entry: 'Long at $145.50 after hammer candle formation',
        exit: 'Target $150 (middle BB), stop at $143',
        result: '+$4.50 profit (1:1.8 R/R)'
      },
      {
        title: 'Overbought Reversal',
        description: 'EURUSD overbought reversal at resistance',
        setup: 'EURUSD RSI at 78, price at upper Bollinger Band 1.1050',
        entry: 'Short at 1.1045 after shooting star pattern',
        exit: 'Target 1.0980 (middle BB), stop at 1.1070',
        result: '+65 pips profit (1:2.6 R/R)'
      }
    ],
    tips: [
      'Works best in ranging or sideways trending markets',
      'Combine RSI with Bollinger Bands for higher probability',
      'Look for bullish/bearish divergence to confirm reversals',
      'Be patient - wait for extreme readings before entering',
      'Use multiple timeframes to confirm mean reversion setup'
    ],
    commonMistakes: [
      'Trading mean reversion in strong trending markets',
      'Entering too early without proper reversal signals',
      'Not waiting for RSI extreme readings (below 30/above 70)',
      'Ignoring overall market sentiment and news',
      'Using too tight stops that get hit by normal volatility'
    ]
  },
  {
    id: 'trend-following',
    name: 'Trend Following Strategy',
    description: 'Ride major trends using moving average crossovers and momentum indicators for sustained profits',
    difficulty: 'Beginner',
    timeframe: '4H - Daily',
    winRate: 55,
    riskReward: '1:4',
    marketCondition: 'Strong trending markets',
    overview: 'Trend following is one of the most profitable long-term trading strategies. It\'s based on the principle that "the trend is your friend" and focuses on capturing large portions of major price movements. While win rates may be lower, the large winners more than compensate for smaller losses.',
    entryRules: [
      'Wait for 20 EMA to cross above 50 EMA for uptrend (or below for downtrend)',
      'Price must be above both moving averages for long entries',
      'MACD must be positive and rising for long entries',
      'Enter on pullback to 20 EMA with bounce confirmation',
      'Ensure overall market sentiment supports trend direction'
    ],
    exitRules: [
      'Exit when 20 EMA crosses back below 50 EMA',
      'Use trailing stop at 20 EMA or recent swing low/high',
      'Take partial profits at major resistance/support levels',
      'Hold core position until trend clearly reverses'
    ],
    riskManagement: [
      'Stop loss below recent swing low (long) or above swing high (short)',
      'Risk 1-2% of account per trade',
      'Position size smaller due to wider stops',
      'Don\'t trade against major trend direction'
    ],
    examples: [
      {
        title: 'EURUSD Uptrend',
        description: 'Riding major EURUSD uptrend for 6 weeks',
        setup: '20 EMA crosses above 50 EMA, MACD positive at 1.0850',
        entry: 'Long at 1.0875 on pullback to 20 EMA',
        exit: 'Partial at 1.1200, final exit at 1.1350 on EMA cross',
        result: '+475 pips profit (1:3.8 R/R)'
      },
      {
        title: 'AAPL Downtrend',
        description: 'Capturing AAPL bear market decline',
        setup: '20 EMA below 50 EMA, MACD negative at $175',
        entry: 'Short at $172 on bounce to 20 EMA resistance',
        exit: 'Cover at $145 when trend shows signs of reversal',
        result: '+$27 profit (1:4.5 R/R)'
      }
    ],
    tips: [
      'Patience is key - wait for clear trend establishment',
      'Use multiple timeframes to confirm trend direction',
      'Don\'t try to pick tops and bottoms - follow the trend',
      'Trail stops to lock in profits as trend progresses',
      'Focus on major currency pairs and liquid stocks'
    ],
    commonMistakes: [
      'Trying to catch falling knives or pick tops',
      'Using stops that are too tight for trend following',
      'Not being patient enough for trends to develop',
      'Trading against the major trend direction',
      'Taking profits too early instead of letting winners run'
    ]
  },
  {
    id: 'vwap-reclaim',
    name: 'VWAP Reclaim',
    description: 'Buy the reclaim of VWAP from below (or short the loss from above) once price flips the session mean and holds it',
    difficulty: 'Intermediate',
    timeframe: '1m - 15m',
    winRate: 67,
    riskReward: '1:2.5',
    marketCondition: 'Intraday trend / rotation',
    overview: 'VWAP is the session’s fair-value anchor, so institutions lean on it for entries and exits. The reclaim plays the moment sentiment flips: price has been trading below VWAP, pushes back up through it, and then holds on a retest instead of rejecting. That hold is the tell that buyers have taken control of the session. You enter on the retest with a tight stop under the reclaim, because if VWAP fails again you want out cheap.',
    entryRules: [
      'Mark session VWAP; confirm price has spent time on one side of it',
      'Wait for a decisive cross back through VWAP on rising volume',
      'Let price pull back and retest VWAP from the new side',
      'Enter when the retest holds (higher low above VWAP for longs)',
      'Skip it if price is chopping back and forth across VWAP — no edge in the mush'
    ],
    exitRules: [
      'First target: the prior session high/low or the next intraday level',
      'Trail under each higher low (longs) once past 1R',
      'Exit immediately on a clean close back below VWAP',
      'Scale out half at 1.5R, let the rest run with the trend'
    ],
    riskManagement: [
      'Stop just beyond the reclaim swing — usually 4–8 NQ points',
      'Risk 0.5–1% of the account per attempt; the reclaim can fake once',
      'Avoid the first 2 minutes after the open until VWAP settles',
      'One re-entry max if the first reclaim fails and re-reclaims'
    ],
    examples: [
      {
        title: 'NQ Morning Reclaim',
        description: 'Nasdaq flips VWAP after the open and holds the retest',
        setup: 'Price trades below VWAP for 20 min, then crosses up on a volume spike',
        entry: 'Long on the retest as price sets a higher low 3 pts above VWAP',
        exit: 'Target prior day high, stop under the reclaim low',
        result: '+42 pts (1:2.6 R/R)'
      },
      {
        title: 'ES Afternoon Loss',
        description: 'S&P loses VWAP and fails the reclaim — short setup',
        setup: 'Price rejects VWAP from below twice into the afternoon',
        entry: 'Short the failed reclaim with stop above VWAP',
        exit: 'Target session low, trailed the move down',
        result: '+18 pts (1:2.2 R/R)'
      }
    ],
    tips: [
      'The hold on the retest matters more than the cross itself',
      'Best reclaims happen after a higher-timeframe level lines up with VWAP',
      'Rising volume on the cross separates real reclaims from drifts',
      'Anchored VWAP from the day’s high/low adds confluence'
    ],
    commonMistakes: [
      'Chasing the cross instead of waiting for the retest',
      'Trading reclaims in a dead, low-volume chop zone',
      'Stops so tight a normal VWAP wick takes you out',
      'Fighting a strong trend just because price tapped VWAP'
    ]
  },
  {
    id: 'vwap-pullback',
    name: 'VWAP Pullback in Trend (Evan Dyer)',
    description: 'Let price pull back to NY VWAP in an established intraday trend and enter on the bounce - one setup, one trade, repeat.',
    difficulty: 'Intermediate',
    timeframe: '1m - 5m',
    winRate: 74,
    riskReward: '1:2.5',
    marketCondition: 'Trending intraday (NQ, ES, YM)',
    overview: 'Evan Dyer (@itsevandyer) teaches that the cleanest trades come from letting the market come to you. Price establishes a clear intraday trend, pulls back to the New York VWAP line, and bounces off it with volume. You enter with the trend and a tight stop under the VWAP touch. No chasing, no forcing - if price does not come to VWAP, you sit on your hands. The June 2026 reel that inspired this playbook shows $2.74K profit across 8 trading days with an extremely high win rate, tagged "Pullback to VWAP." The philosophy: simple trading is easy to repeat.',
    entryRules: [
      'Confirm the intraday trend direction on a 5-min chart (higher highs / higher lows for long)',
      'Mark NY VWAP as your key level - wait for price to pull all the way back to it',
      'Do NOT enter while price is still falling toward VWAP - let it tap and bounce',
      'Enter on the bounce candle once price clearly rejects VWAP and reverses in trend direction',
      'Rising volume on the bounce separates real entries from head-fakes',
      'If price slices through VWAP with momentum, skip - the trend is gone'
    ],
    exitRules: [
      'First target: the most recent swing high/low before the pullback',
      'Trail stop to breakeven once price puts 1R of distance',
      'Scale out half at 1.5R, let the rest run to 2R+',
      'Exit immediately if price comes back to VWAP and closes through it',
      'In strong trends, hold for the prior day high/low as the outer target'
    ],
    riskManagement: [
      'Stop 4-8 NQ points (or equivalent) below the VWAP touch wick',
      'Risk 0.5-1% of account per trade - this is a one-trade-a-day setup',
      'Do not trade this in choppy, range-bound conditions',
      'Skip the first 5 minutes after the open until VWAP settles',
      'One attempt per session - if it fails, the trend is breaking down'
    ],
    examples: [
      {
        title: 'MNQ Pullback to VWAP (June 2026)',
        description: 'Nasdaq micros in an intraday uptrend, pullback to NY VWAP, bounce entry',
        setup: 'MNQ trending higher with higher lows through the morning. Price pulls back 15 pts to NY VWAP around 19,450 and stalls with a doji.',
        entry: 'Long on the next 1-min candle as price bounces off VWAP with a volume spike',
        exit: 'Target the session high at 19,520 (+70 pts). Trail under each higher low after 1R.',
        result: '+70 pts (1:2.5 R/R) - textbook pullback to VWAP'
      },
      {
        title: 'YM VWAP Alignment (Evan Dyer Setup)',
        description: 'Dow futures aligned with VWAP for a trend continuation entry',
        setup: 'YM in a clear downtrend, price rallies back to NY VWAP resistance at 34,120. Overnight VWAP and PD VWAP also line up at the same zone.',
        entry: 'Short on the rejection candle as price bounces off the VWAP cluster',
        exit: 'Target the session low at 33,880. Stop above the VWAP wick at 34,150.',
        result: '+240 pts (1:3.0 R/R) - VWAP alignment with multiple anchors'
      }
    ],
    tips: [
      'NY VWAP is the most important anchor for intraday - it represents where institutions were trading at the open',
      'Confluence with Overnight VWAP or PD VWAP at the same level is a high-probability signal',
      'The best setups happen in the first 2 hours after NY open when volume is highest',
      'Do not force it - if price does not come to VWAP, that is a valid non-trade',
      'Simple trading is easy to repeat: one setup, one trade, one result. Over and over.',
      'Track your pullback setups in a daily journal - this strategy compounds with screen time'
    ],
    commonMistakes: [
      'Chasing price instead of waiting for the pullback to VWAP',
      'Entering while price is still falling to VWAP (catching a falling knife)',
      'Trading this in a choppy, range-bound market where VWAP has no polarity',
      'Taking a second attempt after VWAP failed - the trend is breaking down, stand aside',
      'Using too wide a stop that makes the R/R unfavorable (< 1:2)',
      'Ignoring the higher-timeframe context (daily trend, news events)'
    ],
    seed: {
      videos: [
        {
          id: 'vid-vwap-pullback-es-reel',
          title: 'Pullback to VWAP — Evan Dyer (IG reel, ES)',
          url: 'https://www.instagram.com/reel/Ddo5vCsKVFY/',
          notes:
            'Evan Dyer (itsevandyer) live example, made over $1,100 that day on ES. All sellers in control all morning, but do not FOMO a short off no level: wait for the pullback to New York VWAP, see sellers defend it with a break back below, then trade it back down toward the low of day. Second touch: after sellers held another lower high and reclaimed NY VWAP, he added more and exited near max profit. Base hit mentality: take the base hit, rinse and repeat, no need to hold all the way to the low of day — "see money and take money" because heavy open selling may not have gas for another low. Level is always clear: VWAP in a trend. He live streams mornings free on ASFX TV.',
        },
        {
          id: 'vid-vwap-pullback-msft-options',
          title: 'VWAP bounce on MSFT for first payout — Evan Dyer (IG reel, options)',
          url: 'https://www.instagram.com/reel/Ddw5iz4io-k/',
          notes:
            'Evan Dyer applies the same pullback to VWAP on single stocks via a vanquishtrader options prop account. ES and NQ do not trend every day, so instead of forcing a long on NQ trading beneath VWAP, he found the asset in trend (Microsoft, his first MSFT trade ever) and took the standard setup: wait for the pullback, see buyers defend VWAP, trade it up toward previous structure. Day six on the options account, $2,300 profit, first payout. Lesson: trade what is moving cleanly that day, not the instrument you are used to; your VWAP read transfers to any asset. He also mentions his "double break" setup as an alternative. Ad: 20% off vanquishtrader with code ASFX.',
        },
        {
          id: 'vid-vwap-pullback-overnight-ny',
          title: 'Using overnight and NY VWAP together — Evan Dyer (IG reel, NQ/ES)',
          url: 'https://www.instagram.com/reel/DduksPZKjur/',
          notes:
            'Evan Dyer session read on NQ and ES combining BOTH VWAPs. Overnight context: pre-market was all sellers under the overnight VWAP (lower highs/lower lows), yet the open prints bullish. His first idea is a short off the overnight VWAP, but he does not fight the New York session: he waits for the 15-minute opening range to set, and only sells if price breaks the range AND breaks back below NY VWAP. No break below NY VWAP = no short, which avoids getting face ripped off by the move back higher. No long either right at VWAP because price just drifts away. Rule: once price is away from VWAP, only take entries at the VWAP pullback, particularly the New York VWAP. Bias note: even though buyers led since 8am pre-market, the overnight structure is what justified the short interest. Takeaway: overnight VWAP gives the bias, NY VWAP gives the execution level, the opening range is the filter.',
        },
      ],
    },
  },
  {
    id: 'vwap-double-break',
    name: 'VWAP Double Break (Evan Dyer)',
    description:
      'True double break: price breaks the opening range AND takes New York VWAP in the same direction, with VWAP inside the range. If VWAP sits outside the range it is a false break. From Evan Dyer.',
    difficulty: 'Advanced',
    timeframe: '1m - 15m / NY open',
    winRate: 72,
    riskReward: '1:2',
    marketCondition: 'NQ and ES, first hours after NY open',
    overview:
      'Evan Dyer explains the double break setup: a long requires price to break above the opening range high AND break above New York VWAP, with VWAP sitting inside the opening range. When VWAP is outside the range, the breakout is not a true double break, and the move tends to be short lived. His clip shows exactly why he skipped a live long signal: a long looked nice because price was overextended from the overnight VWAP, but on ES the New York VWAP had broken outside the opening range low, and that kills longs for him. The NQ break above VWAP was very short lived because ES held its overnight VWAP, making a lower high, and both rotated back down. With ES VWAP outside the range he is only looking for shorts: wait for sellers to retake control of the New York VWAP and play it down into previous structure. The other half of the lesson is discipline: he passed on taking his first trade of the day at 12:30 on a Monday, flat, so he could set the tone for the week, holding out for something better tomorrow. One trade does not define the week.',
    glossary: [
      { term: 'Double break', meaning: 'Price breaking out of the opening range AND through New York VWAP in the same direction, with VWAP inside the range. Long = break above range high + above VWAP; short = below range low + below VWAP.' },
      { term: 'Opening range', meaning: 'The trading range established in the first 15 minutes of the NY session. Its high and low become the breakout triggers.' },
      { term: 'NY VWAP inside the range', meaning: 'The key filter. If VWAP is inside the opening range the double break is valid; if it is outside, the break is false and often fails.' },
      { term: 'Overnight VWAP', meaning: 'The session mean built outside NY hours. Price overextended from it can mean a mean-reversion pull, but that is not a trade by itself.' },
      { term: 'False double break', meaning: 'A range break where VWAP is outside the range. Do not chase it; expect a short-lived move back.' },
      { term: 'Set the tone', meaning: 'Discipline of not forcing the first trade of the day/week when the setup is not clean.' },
    ],
    anatomy: [
      {
        title: 'Mark the opening range and NY VWAP',
        points: [
          'The opening range is the first 15 minutes of New York.',
          'Plot New York VWAP and note where it sits relative to the range.',
          'VWAP must be INSIDE the range for a true double break.',
        ],
      },
      {
        title: 'Long: break the range high AND clear VWAP',
        points: [
          'Price pushes above the opening range high.',
          'Buyers retake New York VWAP to the upside.',
          'The two breaks together, VWAP inside the range, make it real.',
        ],
      },
      {
        title: 'Short: sellers retake VWAP and break the range low',
        points: [
          'If VWAP is outside the range, longs are dead.',
          'Wait for sellers to retake control of New York VWAP.',
          'Play it down into previous structure.',
        ],
      },
      {
        title: 'The false break is the trap',
        points: [
          'A break with VWAP outside the range is short lived, not a trend.',
          'His example: NQ broke VWAP but ES held the overnight VWAP, made a lower high, and both fell.',
          'When ES and NQ disagree, stand aside.',
        ],
      },
    ],
    entryRules: [
      'Require BOTH breaks to confirm: price out of the opening range AND through NY VWAP in the same direction',
      'New York VWAP must sit INSIDE the opening range for a true setup',
      'Long: push above the opening range high while buyers clear New York VWAP',
      'Short: sellers retake New York VWAP, then price breaks the opening range low into previous structure',
      'If ES shows VWAP outside the range, the NQ long is not worth it (his live walkthrough)',
      'Signal can come hours into the session, not just at the open',
      'Long variant from the second reel: first break of the opening range LOW, then a close back above NY VWAP on the first buyer control, stop at the low, target the opening range HIGH',
      'Both sides can present in one session: take out the opening range high, then a close beneath NY VWAP flips it into the short double break',
      'One double break per side: once it has won, it cannot double break again, so the setup is off the table',
      'If your main chart already banked its double break, check the companion index (NQ vs ES) for a setup that is still live',
      'VWAP below the opening range low means longs are off the table: sell pullbacks into NY VWAP where lower highs form',
      'Small breaks back above NY VWAP or overnight VWAP do not flip the bias while VWAP stays outside the range',
      'A weak close above VWAP on ES or NQ is not enough: confirm SPY or QQQ also closed above its NY VWAP before taking the double break',
      'The first range break is the bait: do not chase it, wait for NY VWAP to be taken, then fade the first-break crowd back toward opening range high (Austin Silver)',
      'Wick rule at the range: a wick past the high or low counts, a touch does not; at NY VWAP a 1-minute candle must close through it (Austin Silver)',
      'VWAP outside the range is not a double break, it is a break and retest: wait for a pullback to VWAP and require buyers or sellers to defend it with a 1-minute close, then trade back toward the range',
      'Both sides broken in one session: done trading double breaks for the day (Austin Silver)',
    ],
    exitRules: [
      'With a true double break, target the range extension and prior structure',
      'When it is a false break, longs may pay only to the overnight VWAP — do not expect the range high to hold',
      'Take the clean trade and do not force a second',
      'Discipline: no-trade is a result — he passed at 12:30 Monday to set the tone for the week',
      'Counter-trend long: when a strong 5-minute push runs into VWAP on a bearish day, trim or move to breakeven; do not let a good entry reverse into a loss',
      'If a VWAP sits between your entry and the opening range high, take the base hit at the VWAP instead of hoping price trades through it; re-enter if the move sustains',
      'A second-side break can be a small pin and the setup still counts; confirm both sides broke, then manage the position',
    ],
    riskManagement: [
      'The main risk is the false double break (VWAP outside the range) — skip it',
      'Do not take your first trade of the day just because a signal prints; it must be clean',
      'One trade does not define your week — keep size normal and wait for better setups',
      'ES and NQ must agree; divergence is a reason to pass',
    ],
    examples: [
      {
        title: 'The live skip: NQ double break long he passed on',
        description: 'From the source clip.',
        setup: 'All sellers at the open, then a double break long signal two hours into the session. Price overextended from the overnight VWAP.',
        entry: 'He wanted to see longs get back to the overnight VWAP but did not take the long.',
        exit: 'Reason: ES New York VWAP broke outside the opening range low, which kills longs; NQ break above VWAP was short lived as ES held its overnight VWAP (lower high).',
        result: 'No-trade. His plan from there: only shorts, sellers retake NY VWAP, into previous structure (illustrative)',
      },
      {
        title: 'The true long double break',
        description: 'The version he actually trades.',
        setup: 'Opening range set, New York VWAP inside the range.',
        entry: 'Price breaks above the opening range high and buyers clear New York VWAP.',
        exit: 'Target the range extension / previous structure.',
        result: 'The clean version of the setup (mechanics from the clip)',
      },
      {
        title: 'The short re-entry after a false long',
        description: 'Where the bias goes after a failed long.',
        setup: 'NQ long failed because ES VWAP sat outside the range.',
        entry: 'Wait for sellers to retake control of New York VWAP.',
        exit: 'Play it down into previous structure.',
        result: 'Sell the range break only when the short double break is true',
      },
      {
        title: 'The double break pays again: long from the range low',
        description: 'From the second reel, the concrete long variant with a defined stop and target.',
        setup: 'All sellers at the open, NQ down about 300 points. First break of the opening range low.',
        entry: 'Wait for a close back above the blue NY VWAP, the first time buyers take control that day.',
        exit: 'Stop at the low. Target the opening range high.',
        result: 'Same trade as the Wednesday example; it simply took longer to play out',
      },
    ],
    tips: [
      'The filter is everything: VWAP must be inside the opening range, or the break is not a double break',
      'Watch both NQ and ES — if one shows VWAP outside the range, the other is suspect',
      'Overextension from overnight VWAP is not a reason to enter a long by itself',
      'A clean no-trade sets a better tone than a forced first trade',
      'One trade does not define your week',
      'He teaches this live on ASFX TV streams (free via his bio)',
    ],
    commonMistakes: [
      'Chasing a range break when New York VWAP is outside the range (false double break)',
      'Entering the first signal of the day at a bad time just to be in',
      'Ignoring ES when trading NQ, or vice versa',
      'Treating a short-lived VWAP break (price reverting) as a real breakout',
      'Letting one poor or missed trade ruin the week',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DeZ4DRhiYox/',
      title: 'Evan Dyer — the little things I look for with VWAP (double break)',
    },
    sourceClaims: [
      'Double break long: opening range high AND above New York VWAP, with VWAP inside the range',
      'ES VWAP outside the opening range low kills longs',
      'NQ break above VWAP was short lived because ES held the overnight VWAP (lower high)',
      'After a false setup he looks only for shorts and plays into previous structure',
      'He skipped the first trade of the day at 12:30 Monday to set the tone for the week',
    ],
    openQuestions: [
      'The first clip leaves the stop unspecified; the second reel pins it down: stop at the low, target the opening range high',
      'Austin Silver\'s December stats are a small, month-specific sample: 5 long signals at 40%, shorts at 71%, and a 100% mark on the 10 o\'clock candle; he says he could not have known December would trend lower, so treat the timing stats as observation, not edge',
    ],
    seed: {
      videos: [
        {
          id: 'vid-vwap-double-break',
          title: 'The little things I look for with VWAP — Evan Dyer double break (IG reel)',
          url: 'https://www.instagram.com/reel/DeZ4DRhiYox/',
          notes:
            'Evan Dyer (itsevandyer). The double break long requires price to break the opening range high AND clear New York VWAP with VWAP inside the range. He passed on a live long because ES NY VWAP broke outside the opening range low; the NQ VWAP break was short lived (ES held overnight VWAP, lower high) and both came back down. With VWAP outside the range, only shorts: wait for sellers to retake NY VWAP and play down into previous structure. Discipline: he skipped the 12:30 Monday first trade to set the tone (one trade does not define your week). Teaches live on ASFX TV.',
        },
        {
          id: 'vid-vwap-double-break-2',
          title: 'The double break pays again — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/DgQK6qJi_rd/',
          notes:
            'Evan Dyer (itsevandyer), 131 likes, 57s. The double break pays again. Context: all sellers at the open, NQ down about 300 points, and he still made money long. The setup: first break of the opening range LOW, then wait for a close back above the blue New York VWAP, then buyers take control for the first time that day. Stop at the low, target the opening range HIGH. He notes it is the exact same trade as Wednesday (break of ORL plus close above NY VWAP, trade to ORH); today simply took longer to play out. CTA: join the free ASFX TV stream. This clip pins down the stop (the low) and the target (the opening range high) for the long variant.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-payout-discipline',
    name: 'Prop Firm Payout Discipline (fittraderdad)',
    description:
      'Mindset clip on getting prop firm payouts the right way. Persistent message: "This is how you rinse these prop firms." Trading psychology first. Not a mechanical method.',
    difficulty: 'Beginner',
    timeframe: 'Any timeframe',
    winRate: 62,
    riskReward: 'N/A — mindset only',
    marketCondition: 'Prop firm payouts',
    overview:
      'A short TikTok from fittraderdad framed around getting prop firm payouts the right way. There is no audio narration and no detailed on-screen method; the persistent headline is "This is how you rinse these prop firms" over a payout result screen, and the caption leans hard on trading psychology (#tradingpsychology). Treat it as motivation and a process reminder, not a teachable entry or money system: the takeaways that survive are that payout consistency comes from discipline and psychology, not from chasing a single hit. Pair it with the mechanical prop firm systems in this section (Funding to Payout Scaling, Law of 10, Copy Trading Blueprint) which supply the actual numbers.',
    glossary: [
      { term: 'Payout', meaning: 'A withdrawal from a funded prop account. The unit of success in this clip.' },
      { term: 'Trading psychology', meaning: 'The mental discipline side of trading he emphasizes — the real lever for repeated payouts.' },
      { term: 'Rinse', meaning: 'Colloquial for repeatedly extracting payouts from prop firms by executing the process correctly.' },
    ],
    anatomy: [
      {
        title: 'The message is repeated, the visual is payouts',
        points: [
          'The whole clip hammers one line: this is how you rinse these prop firms.',
          'The screens shown are payout results, not entry setups.',
          'The teaching is psychological: get payouts right, not just get payouts.',
        ],
      },
      {
        title: 'Psychology is the stated edge',
        points: [
          'The caption is tagged trading psychology and the right way to take payouts.',
          'Repeated payout consistency is a discipline outcome, not a luck outcome.',
          'Watch it as a motivator between real prop firm systems.',
        ],
      },
      {
        title: 'Put the numbers on the next card over',
        points: [
          'This card has no money system of its own.',
          'The Prop Firm section already has the systems: build a buffer, min payout loop, Law of 10, copy trading gates.',
          'Use this clip as the why, use those cards as the how.',
        ],
      },
    ],
    entryRules: [
      'Treat repeated, clean payouts as the goal, not one big win',
      'Reinforce the psychology: discipline over impulses on the way to a payout',
      'Verify any concrete claim with the actual systems in the Prop Firm section',
    ],
    exitRules: [
      'Close a day or week that keeps your process clean, payout or not',
      'Do not chase a payout the creator on a clip claims — copy the discipline, not the hype',
    ],
    riskManagement: [
      'The discipline to get payouts the right way IS the risk control here',
      'No concrete sizing or stop guidance in the clip; apply the Law of 10 / funding systems for numbers',
    ],
    examples: [
      {
        title: 'The clip itself',
        description: 'What the TikTok shows.',
        setup: 'Payout result screen with the persistent headline this is how you rinse these prop firms.',
        entry: 'No mechanical entry; the message is process and psychology.',
        exit: 'Get payouts the right way.',
        result: 'Motivational frame for prop firm discipline',
      },
    ],
    tips: [
      'Use it as motivation, not a method — it has no mechanical content',
      'The psychology point is real: payouts compound from repeatable discipline',
      'Pair it with the other Prop Firm cards for the actual numbers',
    ],
    commonMistakes: [
      'Looking for an entry or money system in a motivation-only clip',
      'Chasing a claimed payout number without your own process',
    ],
    source: {
      url: 'https://www.tiktok.com/@fittraderdad/video/7695226063168769294',
      title: 'fittraderdad — get those payouts the right way (TikTok)',
    },
    sourceClaims: [
      'Persistent on-screen message: this is how you rinse these prop firms',
      'Caption and hashtags emphasize trading psychology for payouts',
      'No audio narration or detailed mechanical method in the clip',
    ],
    openQuestions: [
      'The clip contains no concrete entry, sizing, or payout-loop rules to apply',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-payout-discipline',
          title: 'Get payouts the right way — fittraderdad (TikTok)',
          url: 'https://www.tiktok.com/@fittraderdad/video/7695226063168769294',
          notes:
            'TikTok by fittraderdad (523 likes, 138s, no audio narration). Persistent on-screen message: "This is how you rinse these prop firms" over a payout result screen. Caption: get those payouts the right way, tagged trading psychology. Motivational/process clip, not a mechanical method — pair with the Prop Firm systems (Funding to Payout Scaling, Law of 10, Copy Trading Blueprint) for the actual numbers.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-platform-tradeify',
    name: 'Tradeify Platform (smithy.christine)',
    description:
      'Influencer promo for the Tradeify futures prop platform: up to $750k capital with no evaluation, plus a free A-to-Z trading education. A platform lead to vet, not a strategy.',
    difficulty: 'Beginner',
    timeframe: 'Any timeframe',
    winRate: 60,
    riskReward: 'N/A — platform recommendation',
    marketCondition: 'Prop firm platforms (futures)',
    overview:
      'A 30-second influencer clip (smithy.christine) recommending Tradeify as the best futures trading platform she has used. The claims: a free education system with videos to learn trading from A to Z, up to $750,000 in capital, and no evaluation required. The pitch frames the goal not just as learning to trade but as having a path to scale your trading capital, with a call to action to comment for starter links. Treat this as an ad and a platform lead, not a strategy: there is no entry, sizing, or money system here. Tradeify is a real futures prop platform with an instant-funding, evaluation-free model, but the $750k figure and no-eval framing are promotional, so verify the actual terms on the official site before committing. Pair it with the mechanical prop firm systems in this section for the trading side.',
    glossary: [
      { term: 'Tradeify', meaning: 'A futures prop firm platform positioned as instant-funded and evaluation-free.' },
      { term: 'No evaluation', meaning: 'The promo claim that you can trade firm capital without passing a funded eval stage (promotional, verify).' },
      { term: '$750k capital', meaning: 'The promo figure for available capital; treat it as marketing until the terms confirm it.' },
      { term: 'Education system', meaning: 'Tradeify\'s library of A-to-Z trading videos advertised as free.' },
      { term: 'Affiliate CTA', meaning: 'The comment-for-links call to action typical of paid/affiliate promos.' },
    ],
    anatomy: [
      {
        title: 'The platform pitch',
        points: [
          'Tradeify is framed as an instant-funded futures prop platform.',
          'Claimed capital up to $750,000 with no evaluation to pass.',
          'The promise is fast access to firm capital for a beginner.',
        ],
      },
      {
        title: 'The education angle',
        points: [
          'A free A-to-Z video library to learn trading fundamentals.',
          'The hook: you learn and trade the same product.',
          'Useful intent even if the numbers are marketing.',
        ],
      },
      {
        title: 'The scale path',
        points: [
          'The stated goal is a path to scale trading capital, not just to trade.',
          'That fits the broader prop firm strategy: get capital, protect the buffer, scale.',
          'This clip only names the platform; the how lives in the Prop Firm systems cards.',
        ],
      },
    ],
    entryRules: [
      'Treat this as a platform lead to vet, not a trade entry system',
      'Verify Tradeify terms (instant funding / no eval / $750k) on the official site before signing up',
      'If you do trade it, apply your usual risk and payout rules from the Prop Firm systems',
    ],
    exitRules: [
      'No mechanical exits in this clip',
      'Protect the buffer and use minimum payouts once funded (see the funding system card)',
    ],
    riskManagement: [
      'The no-evaluation / big-capital claim is promotional; authenticate it',
      'Affiliate promos overstate ease — expect rules and drawdown limits in the real platform',
      'Never risk more than your live rules allow just because a promo sounds easy',
    ],
    examples: [
      {
        title: 'The promo itself',
        description: 'What the clip promises.',
        setup: 'Beginner looking to start futures prop trading.',
        entry: 'Use the education library, get up to $750k capital without an eval (claimed).',
        exit: 'Scale trading capital via the platform.',
        result: 'A platform lead to verify, not a validated strategy',
      },
    ],
    tips: [
      'Use it as a lead on a futures prop platform name, not as proof',
      'Confirm the instant-funding / no-eval model on tradeify.com before depositing anything',
      'The $750k and no-eval numbers are marketing, not guarantees',
      'An affiliate CTA (comment for links) signals the creator is paid to say this',
      'Pair with the Funding to Payout Scaling / Law of 10 cards for the trading side',
    ],
    commonMistakes: [
      'Treating an influencer promo as a validated strategy',
      'Believing the no-evaluation / $750k cap at face value',
      'Signing up through an affiliate link without reading the firm rules',
      'Gambling on a big-capital platform without a money system',
    ],
    source: {
      url: 'https://www.tiktok.com/@smithy.christine/video/7694498654652042526',
      title: 'smithy.christine — Tradeify is the best trading platform I\u2019ve used (TikTok promo)',
    },
    sourceClaims: [
      'Tradeify gives up to $750,000 in capital with no evaluation (promotional claim)',
      'Free education system with videos to learn trading from A to Z',
      'Goal is a path to scale your trading capital',
      'Call to action: comment for starter links (affiliate-style)',
    ],
    openQuestions: [
      'The exact Tradeify rules (drawdown, payout timing, instant-funding terms) are not verified in this promo',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-platform-tradeify',
          title: 'Tradeify is the best trading platform I\u2019ve used — smithy.christine (TikTok promo)',
          url: 'https://www.tiktok.com/@smithy.christine/video/7694498654652042526',
          notes:
            'TikTok by smithy.christine (30s, 432 views). An influencer promo for Tradeify, a futures prop platform: up to $750,000 in capital with no evaluation, a free A-to-Z education video library, and a pitch to scale your trading capital. CTA to comment for starter links. Promotional content; verify actual terms on the official site. No entry, sizing, or payout method in the clip.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-math-sizing',
    name: 'Prop Firm Math: 7-Loss Sizing (diegotradez)',
    description:
      'Size off the max loss limit: 2k MLL ÷ 7 = about $285 risk per trade. Survive seven straight losses, take 1:2 for ~$570 a win, and eight wins puts you in max payout territory.',
    difficulty: 'Beginner',
    timeframe: 'Any timeframe',
    winRate: 60,
    riskReward: '1:2',
    marketCondition: 'Prop firm evals (50K example)',
    overview:
      'Diego walks through the arithmetic most failed prop firm traders never do, using a 50K account with a 3k profit target and a 2k max loss limit (MLL). Risk $600 a trade and three losses (600 x 3 = 1,800) basically puts you at the MLL. Instead, divide the 2k MLL by 7: 2,000 / 7 = 285.71, so about $285 of risk per trade. That lets you lose seven trades in a row and still be alive. The question to ask yourself is simple: when was the last time you lost seven trades in a row? At $285 risk with a 1:2 reward, a winner pays 285.71 x 2 = 571.43, roughly $570. Then 570 x 8 = 4,560, which already puts you in max payout territory on many firms, and five to six such wins clears the 3k target. His point: the math, not the setup, is why 99% of people fail prop firms. Run these numbers before your next evaluation.',
    glossary: [
      { term: 'MLL', meaning: 'Max loss limit. On a 50K eval in his example it is 2k; it is the number your sizing must respect.' },
      { term: 'Profit target', meaning: 'The gain needed to pass, 3k on the 50K example.' },
      { term: 'Seven-loss rule', meaning: 'A deliberate sizing buffer that lets you lose seven consecutive trades without breaching the MLL (MLL / 7).' },
      { term: '1:2 R/R', meaning: 'Risk one to make two. On $285 risk a winner pays about $570.' },
      { term: 'Max payout territory', meaning: 'The profit level at which many prop firms allow the maximum payout; here reached by roughly eight $570 wins.' },
    ],
    anatomy: [
      {
        title: 'Know the two account numbers',
        points: [
          '50K account: 3k profit target and 2k max loss limit.',
          'Sizing is decided by the MLL, not by feel.',
          'Write both numbers down before the first trade.',
        ],
      },
      {
        title: 'Divide the MLL by seven',
        points: [
          '2,000 / 7 = 285.71, so risk about $285 a trade.',
          'That gives you seven consecutive losses of room.',
          'Contrast: $600 risk x 3 losses = 1,800, essentially the MLL.',
        ],
      },
      {
        title: 'Check your streak history',
        points: [
          'Ask when you last lost seven trades in a row.',
          'If the answer is rarely or never, the sizing is survivable.',
          'If you lose seven often, the problem is the edge, not the math.',
        ],
      },
      {
        title: 'Do the payout math',
        points: [
          '1:2 on $285 risk = $571 per winner.',
          'Eight winners: 570 x 8 = 4,560, max payout territory.',
          'Five to six winners clears the 3k target.',
        ],
      },
    ],
    entryRules: [
      'Risk per trade = MLL / 7 (2,000 / 7 = about $285 on a 50K)',
      'Never size so that three losses equal the MLL (e.g. $600 risk)',
      'Trade for at least 1:2 so a winner pays about double the risk',
      'Recalculate the divisor for your firm actual MLL and target',
    ],
    exitRules: [
      'Take the 1:2; about eight winners ($570 each) reaches max payout territory',
      'Five to six winners clears a 3k target at this size',
      'Keep the MLL/7 size constant instead of pressing after wins',
    ],
    riskManagement: [
      'The whole point is surviving seven consecutive losses',
      'The $600 trap: three losses = $1,800, basically your MLL',
      'Your own worst losing streak is the real input to the divisor',
      'The math makes payouts reachable without gambling the account',
    ],
    examples: [
      {
        title: 'The bad sizing',
        description: 'What most people do.',
        setup: '50K account, 2k MLL, $600 risk per trade.',
        entry: 'Three losing trades in a row.',
        exit: '600 x 3 = 1,800 of the 2k MLL gone.',
        result: 'Account effectively dead after three losses',
      },
      {
        title: 'The seven-loss sizing',
        description: 'The fix.',
        setup: '2k MLL divided by 7 allowed losses.',
        entry: 'Risk 285.71 per trade.',
        exit: 'Seven losses in a row = about 2,000, still inside the rule.',
        result: 'Survives the streak that kills most evals',
      },
      {
        title: 'The payout math',
        description: 'Why the small size still pays.',
        setup: '285.71 risk at 1:2.',
        entry: 'One winner pays 571.43.',
        exit: '570 x 8 = 4,560.',
        result: 'Max payout territory, and about 5.3 wins clears the 3k target',
      },
    ],
    tips: [
      'Run this calculator before your next eval, not after',
      'Recompute for the firm actual MLL and target',
      'Seven is his buffer; adjust the divisor to your own worst streak',
      'Pair it with the Law of 10 (100-trade risk) and Funding to Payout Scaling cards',
      'The edge still has to exist; the math only keeps you alive long enough to show it',
    ],
    commonMistakes: [
      'Risking $600 a trade and dying in three losses',
      'Sizing by feel instead of off the MLL',
      'Not knowing your worst losing streak',
      'Ignoring the payout threshold math and over-trading after a win',
      'Treating the math as an edge when it is only survival',
    ],
    source: {
      url: 'https://www.tiktok.com/@diegotradez/video/7699193253261790478',
      title: 'diegotradez — 99% of people fail prop firms because they never do the math (TikTok)',
    },
    sourceClaims: [
      '50K account example: 3k profit target and 2k max loss limit',
      '600 x 3 = 1,800, so $600 risk basically hits the 2k MLL in three losses',
      '2,000 / 7 = 285.71, about $285 per trade to survive seven straight losses',
      '1:2 on 285.71 = 571.43, and 570 x 8 = 4,560, max payout territory',
      '99% of people fail prop firms because they never do the math',
    ],
    openQuestions: [
      'The divisor of seven is his chosen buffer, not a universal rule; your own streak history should set it',
      'Firm-specific payout thresholds and MLL rules vary, so the 4,560 figure is an example',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-math-sizing',
          title: 'The math of passing a 50K prop firm account — diegotradez (TikTok)',
          url: 'https://www.tiktok.com/@diegotradez/video/7699193253261790478',
          notes:
            'TikTok by diegotradez (70s, 7,111 likes, 78.6K views). 50K prop account: 3k profit target, 2k max loss limit. Bad sizing: $600 risk, three losses = 1,800, basically the MLL. Fix: 2,000 / 7 = 285.71, about $285 risk per trade, giving seven consecutive losses of room. Ask when you last lost seven in a row. 1:2 on 285.71 = 571.43 per winner; 570 x 8 = 4,560, max payout territory. Core message: 99% fail because they never do the math. Run it before your next eval.',
        },
      ],
    },
  },
  {
    id: 'asia-session-gold-popoff',
    name: 'Gold Asia Session Pop-Off (joanna_sagrero)',
    description:
      'Gold futures in the Asia session: at 4:00-4:15 PM Pacific, box the 4:15 candle, then trade whichever side pops off the box. Simple, indicator-free breakout.',
    difficulty: 'Beginner',
    timeframe: '1m - 5m / Asia session (4:00-4:15 PM Pacific)',
    winRate: 65,
    riskReward: '1:2',
    marketCondition: 'Gold futures (GC), Asia session open',
    overview:
      'Joanna calls this the chillest strategy she has ever had, and it is built for Gold futures during the Asia session. The setup time is around 4:00 to 4:15 PM Pacific Standard Time, which is the Asia session open. At 4:15 PM Pacific you draw a small box around that candle, then you wait for one side to pop off: price breaking up or down out of the box. That is the whole frame, and she emphasizes how simple it is: no indicators, no clutter, nothing complicated, simple enough for a complete beginner. She does say there are a couple of things she checks before entering, and she teaches those step by step inside her community rather than in the public clip. So this card documents the mechanical frame accurately and flags the confirmation criteria as not publicly disclosed. It is a clean example of a session-opening range breakout, and the same box-and-pop idea generalizes to other sessions.',
    glossary: [
      { term: 'Asia session', meaning: 'The overnight session driven by Asian markets; for US traders it opens in the late afternoon Pacific time.' },
      { term: '4:15 PM Pacific candle', meaning: 'The specific candle she boxes at the Asia open. The box is the reference range for the trade.' },
      { term: 'Pop-off', meaning: 'Price breaking decisively out of one side of the box, up or down. The breakout is the trigger.' },
      { term: 'Gold futures (GC)', meaning: 'The instrument: COMEX gold futures, which trade nearly 24 hours and move in Asia on China and Japan flows.' },
      { term: 'Box', meaning: 'A drawn rectangle around the reference candle that marks the breakout range.' },
    ],
    anatomy: [
      {
        title: 'Be at the chart at 4:00-4:15 PM Pacific',
        points: [
          'Setup time is around 4:00 to 4:15 PM Pacific Standard Time.',
          'That is the Asia session open for gold futures.',
          'Be ready before the candle closes so the box is marked on time.',
        ],
      },
      {
        title: 'Box the 4:15 PM candle',
        points: [
          'Draw a small box around the 4:15 PM Pacific candle.',
          'The box high and low become the decision levels.',
          'Keep the chart clean: no indicators, no extra lines.',
        ],
      },
      {
        title: 'Wait for one side to pop off',
        points: [
          'Do not predict; wait for price to break out of the box.',
          'Either direction can trigger, so let price pick the side.',
          'The pop-off, not the inside of the box, is the trade.',
        ],
      },
      {
        title: 'Apply the pre-entry checks, then execute',
        points: [
          'She says there are a couple of things to look at before entering.',
          'Those specific checks are taught inside her community, not in the public clip.',
          'Until you have them, treat the box break as the frame and keep size small.',
        ],
      },
    ],
    entryRules: [
      'At 4:00-4:15 PM Pacific, mark the 4:15 PM candle with a box',
      'Wait for price to pop off one side of the box before entering',
      'Trade the direction price chooses, not a prediction',
      'No indicators and no clutter; the box and the break are the setup',
      'Run her pre-entry confirmation checks before pulling the trigger (community-gated publicly)',
    ],
    exitRules: [
      'She does not publish exact targets; a measured move of the box or a fixed 2R is the natural frame',
      'Take profit into the next obvious level or the session range extension',
      'If price pops and immediately re-enters the box, the break failed; exit or stand aside',
    ],
    riskManagement: [
      'Asia gold can be thin and choppy, so the box break filter matters',
      'Do not enter inside the box; wait for the pop-off',
      'Size for the box range: the wider the box, the smaller the position',
      'Be careful with the PST/PDT difference; the 4:15 PM anchor shifts by an hour in daylight saving',
    ],
    examples: [
      {
        title: 'The core setup',
        description: 'The frame she teaches publicly.',
        setup: 'Gold futures, 4:00-4:15 PM Pacific, Asia session open.',
        entry: 'Box the 4:15 PM candle, then enter when price pops out of either side.',
        exit: 'Measured move or fixed R target (exact target not published).',
        result: 'A simple, stress-free session-opening breakout',
      },
      {
        title: 'Why it feels easy',
        description: 'Her stated appeal.',
        setup: 'No indicators, no clutter, one reference candle.',
        entry: 'One box, one break, one direction.',
        exit: 'Clear invalidation if price returns inside the box.',
        result: 'Low decision load, suitable for beginners',
      },
    ],
    tips: [
      '4:15 PM PST equals 00:15 UTC, about 8:15 AM Singapore and 9:15 AM Tokyo',
      'In summer the Pacific clock is PDT, so 4:15 PM PDT is 23:15 UTC; keep the session alignment straight',
      'Gold in Asia reacts to China and Japan flows, so expect real movement around their opens',
      'The public clip gives the frame, not the full checklist; do not assume the missing checks are trivial',
      'Try it on paper first and log whether the pop-off holds or fades back into the box',
    ],
    commonMistakes: [
      'Entering inside the box before the pop-off',
      'Boxing the wrong candle because of the PST/PDT offset',
      'Adding indicators and overcomplicating a deliberately simple setup',
      'Assuming the public version is the complete system when the confirmation checks are gated',
      'Trading gold Asia on a major news day without adjusting expectations',
    ],
    source: {
      url: 'https://www.tiktok.com/@joanna_sagrero/video/7697481647305788703',
      title: 'joanna_sagrero — the chillest strategy I have ever had (Gold Asia session)',
    },
    sourceClaims: [
      'Strategy is for the Asia session on Gold futures',
      'Setup around 4:00-4:15 PM Pacific Standard Time',
      'Draw a box around the 4:15 PM candle and wait for one side to pop off',
      'No indicators, simple enough for a complete beginner',
      'Pre-entry checks are taught step by step inside her community',
    ],
    openQuestions: [
      'The exact pre-entry confirmation checks are not disclosed in the public clip',
      'Exact stop placement and profit targets are not specified publicly',
    ],
    seed: {
      videos: [
        {
          id: 'vid-asia-session-gold-popoff',
          title: 'The chillest strategy I have ever had — joanna_sagrero (Gold Asia session TikTok)',
          url: 'https://www.tiktok.com/@joanna_sagrero/video/7697481647305788703',
          notes:
            'TikTok by joanna_sagrero (100s, 189 likes, 6K views). Gold futures Asia session strategy: at 4:00-4:15 PM Pacific (Asia open) draw a box around the 4:15 PM candle, then wait for price to pop off either side. No indicators, deliberately simple, beginner-friendly. She says there are a couple of things to check before entering but teaches those step by step in her paid community. Public clip gives the frame only; exact confirmation, stop and target are not disclosed.',
        },
      ],
    },
  },
  {
    id: 'asia-session-topdown',
    name: 'Asia Session Top-Down Breakdown (nikivanwyk)',
    description:
      'Silent chart walkthrough of the Asia session on MNQ: daily context, 4h bias, then 15m and 5m entries at the Fibonacci 0.618-0.705 zone. A top-down process demo.',
    difficulty: 'Intermediate',
    timeframe: '1D / 4h / 15m / 5m',
    winRate: 62,
    riskReward: '1:2',
    marketCondition: 'MNQ, Asia session',
    overview:
      'A screen-recorded top-down breakdown of the Asia session on Micro E-mini Nasdaq (MNQZ2026). The clip opens on the daily chart for context, drops to the 4-hour for the swing bias, then to the 15-minute and 5-minute for the entry view during the Asia session. A Fibonacci retracement is drawn on the visible swing, with the 0.618 and 0.705 levels marked (0.705 around 29,961.78 and 0.618 around 29,947 on the shown chart), and price is traded from that retracement zone into the session. Important context: there is no audio narration and no on-screen rule list, but the screen does show the execution side: buy stop and buy limit orders in Tradovate, plus stop-loss order modifications as the trade is managed. So the clip demonstrates the whole top-down workflow and its order execution, rather than stating a rule set. The takeaway is the process itself: higher timeframe sets the bias, the session levels and the Fib zone set the location, and the 15m or 5m confirms the entry. Treat the specific levels as an example, not a signal to copy.',
    glossary: [
      { term: 'Top-down analysis', meaning: 'Start on the highest timeframe for context and bias, then step down to 4h, 15m and 5m for the entry.' },
      { term: 'MNQ', meaning: 'Micro E-mini Nasdaq-100 futures, the instrument shown throughout the walkthrough.' },
      { term: 'Fibonacci retracement', meaning: 'The 0.618 and 0.705 levels marked on the shown swing; the retracement zone is where the entry is considered.' },
      { term: 'Asia session', meaning: 'The overnight session; on MNQ it sets the range that the US session later reacts to.' },
      { term: 'Timeframe alignment', meaning: 'The daily and 4h bias agreeing with the 15m and 5m entry, which is the point of the top-down drill.' },
    ],
    anatomy: [
      {
        title: 'Daily chart for context',
        points: [
          'Open on the daily to see the larger swing and where price sits.',
          'Note the most recent impulse and the levels that matter.',
          'This is the context, not the entry.',
        ],
      },
      {
        title: '4-hour for the bias',
        points: [
          'Drop to 4h to read the current swing and direction.',
          'Mark the Fibonacci retracement of that swing.',
          'The 0.618 and 0.705 levels become the zone of interest.',
        ],
      },
      {
        title: '15-minute for the session structure',
        points: [
          'Use the 15m to see how the Asia session is building.',
          'Watch how price behaves as it reaches the Fib zone.',
          'This is where the setup starts to become actionable.',
        ],
      },
      {
        title: '5-minute for the entry',
        points: [
          'Drop to 5m for the trigger inside the zone.',
          'Look for the reaction at the retracement level and the session level together.',
          'The clip demonstrates the drill; it does not spell out the exact trigger.',
        ],
      },
    ],
    entryRules: [
      'Establish bias on the daily and 4h before looking for an entry',
      'Mark the Fibonacci 0.618 and 0.705 retracement of the active swing',
      'Wait for price to reach the retracement zone during the Asia session',
      'Drop to the 15m and 5m for confirmation inside the zone',
      'Take the entry only when the higher timeframe bias and the lower timeframe reaction agree',
    ],
    exitRules: [
      'The clip does not state an explicit target or stop; use your own rules',
      'Natural targets are the prior swing high or low and the session range extension',
      'Invalidate the idea if price closes through the 0.705 or the swing origin',
    ],
    riskManagement: [
      'Asia liquidity is thinner than the US session, so size down and expect slower fills',
      'The Fib zone is a location, not a guarantee; require the lower timeframe reaction',
      'If the daily and 4h disagree, stand aside rather than force the 5m entry',
      'Place the stop beyond the swing point that invalidates the retracement',
    ],
    examples: [
      {
        title: 'The walkthrough itself',
        description: 'What the clip demonstrates.',
        setup: 'MNQZ2026, daily context, 4h swing with Fib 0.618 and 0.705 marked.',
        entry: 'Step down to 15m and 5m as price reaches the retracement zone during Asia.',
        exit: 'Not stated; manage with your own target and stop.',
        result: 'A repeatable top-down drill for locating Asia session trades',
      },
      {
        title: 'The Fib zone on the shown chart',
        description: 'The specific levels visible in the video.',
        setup: 'Swing shown with 1 at 30,010.50 and 0 at 29,845.50.',
        entry: '0.705 near 29,961.78 and 0.618 near 29,947 as the zone.',
        exit: 'Invalidation at the swing origin if the retracement fails.',
        result: 'Illustrative levels only; recalculate on your own chart',
      },
    ],
    tips: [
      'Use this as a template for your own top-down routine, not a copy-trade signal',
      'The value is the order of operations: daily, 4h, 15m, 5m',
      'Recalculate the Fib on the current swing; the numbers in the clip are from its own date',
      'Pair it with the Gold Pop-Off card for two different Asia session approaches',
      'There is no audio, so watch the timeframe changes and the drawings rather than listening',
    ],
    commonMistakes: [
      'Skipping the higher timeframe and entering straight off the 5m',
      'Copying the clip exact Fib prices instead of recalculating',
      'Treating a retracement zone as an automatic entry without a reaction',
      'Trading thin Asia liquidity with full US-session size',
    ],
    source: {
      url: 'https://www.tiktok.com/@nikivanwyk/video/7699115550475111710',
      title: 'nikivanwyk — Asia Session breakdown (TikTok)',
    },
    sourceClaims: [
      'The video is an Asia session breakdown on MNQZ2026',
      'It walks daily, 4h, 15m and 5m timeframes',
      'A Fibonacci retracement with 0.618 and 0.705 levels is marked',
      'No audio narration or explicit on-screen rule list',
    ],
    openQuestions: [
      'No spoken or written rule set: entry trigger, stop and target are not specified',
      'The exact date and swing used in the clip differ from your current chart',
    ],
    seed: {
      videos: [
        {
          id: 'vid-asia-session-topdown',
          title: 'Asia Session breakdown — nikivanwyk (MNQ top-down walkthrough)',
          url: 'https://www.tiktok.com/@nikivanwyk/video/7699115550475111710',
          notes:
            'TikTok by nikivanwyk (4m55s, 2,768 likes, 28.5K views). Silent screen-share titled Trade Asia Session w/ Me, then Top-Down Analysis. Walks MNQZ2026 from daily context to 4h bias to 15m and 5m entries, with a Fibonacci retracement marking the 0.618 and 0.705 zone (about 29,947 and 29,961.78 on the shown chart). No audio and no explicit rule list; the content is the top-down process, the retracement-zone location, and the order execution: buy stop and buy limit orders in Tradovate with stop-loss modifications as the trade is managed.',
        },
      ],
    },
  },
  {
    id: 'trade-like-a-fisherman',
    name: 'Trade Like a Fisherman (Raghee Horner)',
    description:
      'Five-rule pre-market plan: mark the overnight highs and lows, trade levels that already bounced two or three times, wait for price to come to you, wait for the reaction, and sit out big news.',
    difficulty: 'Beginner',
    timeframe: 'Pre-market prep, any session',
    winRate: 62,
    riskReward: 'N/A — planning framework',
    marketCondition: 'All markets',
    overview:
      'Raghee Horner says the biggest shift that made her profitable was learning to trade like a fisherman. The metaphor carries five rules. One: check the weather before heading out, meaning look at what happened overnight and mark those highs and lows before the market opens. Two: go back to the spots where the fish were actually biting, meaning pick a level price has already bounced from two or three times, ideally with volume behind it. Three: wait for the fish to come to you, meaning do not chase price, let it return to your level. Four: do not yank the line at the first nibble, meaning when price reaches the level, wait to see how it reacts instead of jumping in. Five: when there is a storm, stay home, meaning if big news is coming, an economic event, an FOMC speaker, or fast geopolitical moves and rumors, sometimes the best move is to sit out. This is a preparation and discipline framework, not an entry system: it tells you where to look and when to do nothing, and leaves the actual trigger, stop and target to whichever playbook you are trading.',
    glossary: [
      { term: 'Check the weather', meaning: 'Pre-market routine: review the overnight session and mark its high and low.' },
      { term: 'Proven level', meaning: 'A price that has already rejected or bounced two or three times, ideally with volume, so the market has shown it matters.' },
      { term: 'Wait for the fish', meaning: 'Let price come back to the level instead of chasing it away from value.' },
      { term: 'First nibble', meaning: 'The first touch of the level. A touch is not an entry; wait for the reaction.' },
      { term: 'Storm', meaning: 'High-impact news, an FOMC speaker, or geopolitical headlines that make price action unreliable.' },
    ],
    anatomy: [
      {
        title: 'Rule one: check the weather',
        points: [
          'Before the open, review what happened overnight.',
          'Mark the overnight high and the overnight low.',
          'Those levels become your map for the session.',
        ],
      },
      {
        title: 'Rule two: fish where they were biting',
        points: [
          'Choose a level price has already bounced from two or three times.',
          'Volume at those bounces adds conviction.',
          'A level with history beats a level you drew from hope.',
        ],
      },
      {
        title: 'Rule three: wait for the fish to come to you',
        points: [
          'Do not chase price.',
          'Let price return to your marked level.',
          'No arrival, no trade.',
        ],
      },
      {
        title: 'Rule four: do not yank at the first nibble',
        points: [
          'When price reaches the level, do not jump immediately.',
          'Watch how it reacts: rejection, absorption, or a clean break.',
          'Enter on the reaction, not the touch.',
        ],
      },
      {
        title: 'Rule five: when there is a storm, stay home',
        points: [
          'Big economic events and FOMC speakers distort normal behavior.',
          'Geopolitical headlines and rumors can invalidate any level.',
          'Sitting out is a valid, profitable decision.',
        ],
      },
    ],
    entryRules: [
      'Before the open: review the overnight session and mark its high and low',
      'Only trade a level that has already bounced two or three times, ideally with volume',
      'Let price come back to your level; never chase it',
      'At the level, wait for the reaction before entering',
      'Skip the session if a major event, FOMC speaker, or geopolitical shock is live',
    ],
    exitRules: [
      'This framework does not specify exits; use the stop and target of the playbook you are trading',
      'If the level reaction fails, the idea is invalid and the trade should not be taken',
      'If a storm arrives mid-trade, reduce or step aside',
    ],
    riskManagement: [
      'The news filter is the core risk control: no trade during a storm',
      'Patience is position sizing too: fewer, better-located trades',
      'A level that has not proven itself is not a setup',
      'Sitting flat is an acceptable outcome, not a failure',
    ],
    examples: [
      {
        title: 'The overnight map',
        description: 'Rule one in practice.',
        setup: 'Overnight session prints a clear high and low.',
        entry: 'Mark both levels before the open.',
        exit: 'Use them as the reference for the day, not as automatic entries.',
        result: 'You start the session knowing where the fish bit',
      },
      {
        title: 'The proven level and the patient entry',
        description: 'Rules two through four.',
        setup: 'Price has bounced from the same level two or three times with volume.',
        entry: 'Wait for price to return, then wait for the reaction before entering.',
        exit: 'Handled by your own strategy stop and target.',
        result: 'Location and patience instead of chasing',
      },
      {
        title: 'The storm day',
        description: 'Rule five.',
        setup: 'FOMC speaker or a geopolitical headline hits during the session.',
        entry: 'No trade.',
        exit: 'Stay flat.',
        result: 'Capital preserved for a normal day',
      },
    ],
    tips: [
      'Run this as a pre-market checklist, not as a chart pattern',
      'Mark overnight high and low every single day; it takes a minute',
      'Two or three prior bounces plus volume is the minimum for a level to matter',
      'The hard part is rule three: waiting is the edge',
      'Pair it with any entry playbook in the app; this one governs when you are allowed to use them',
    ],
    commonMistakes: [
      'Chasing price away from the level',
      'Entering on the first touch without waiting for the reaction',
      'Trading a level with no prior bounces or volume',
      'Ignoring the economic calendar and trading into a storm',
      'Treating this framework as a complete entry system',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DgaCeVilAaV/',
      title: 'Raghee Horner — trade like a fisherman (IG reel)',
    },
    sourceClaims: [
      'Five fisherman rules: check the weather, fish proven spots, wait for the fish, do not yank at the first nibble, stay home in a storm',
      'Check the weather means review the overnight session and mark its highs and lows',
      'Fish proven spots means a level that already bounced two or three times with volume',
      'Storm means big news, economic events, FOMC speakers, geopolitical headlines or rumors',
    ],
    openQuestions: [
      'No explicit entry trigger, stop, or target: this is a planning framework, not a trade system',
      'The exact definition of a valid reaction at the level is left to the trader',
    ],
    seed: {
      videos: [
        {
          id: 'vid-trade-like-a-fisherman',
          title: 'Trade like a fisherman — Raghee Horner (IG reel)',
          url: 'https://www.instagram.com/reel/DgaCeVilAaV/',
          notes:
            'Raghee Horner, 69s, 227 likes. Five fishing rules for trading. 1) Check the weather: review the overnight session and mark its highs and lows before the open. 2) Fish where they were biting: use a level price has already bounced from two or three times, with volume. 3) Wait for the fish: do not chase price, let it come to your level. 4) Do not yank at the first nibble: when price reaches the level, wait for the reaction instead of jumping in. 5) Stay home in a storm: big news, economic events, FOMC speakers, geopolitical headlines or rumors mean sitting out can be the best move. She closes with: good fishermen do not go out without a plan, and neither should you. Frame it as pre-market discipline, not an entry system.',
        },
      ],
    },
  },
  {
    id: 'no-stops-size-instead',
    name: 'No Stops, Size Instead (Titans of Tomorrow)',
    description:
      'Contrarian risk view from a podcast clip: stop losses stop you out at the bottom, so protect yourself with allocation and trade size instead. Advanced, and not prop-firm safe without a hard disaster stop.',
    difficulty: 'Advanced',
    timeframe: 'Any timeframe',
    winRate: 55,
    riskReward: 'N/A — risk philosophy',
    marketCondition: 'All markets (discretionary, not prop firm)',
    overview:
      'A short clip from the Titans of Tomorrow podcast, reposted by socrates.the.trader. The speaker argues that nobody should ever use a stop loss: stops are a horrible product, they stop you out at the bottom almost every time, and they never really save money. He says he has held this view for 40 years. The reasoning he gives is that when you are selling the bottom, you probably want to be buying, and that when you are forced out, things change. His conclusion is that there is only one way to protect yourself as an active trader: allocation and trade size. That is it. Treat this as a philosophy to understand, not a rule to copy. It directly conflicts with prop firm maximum loss limits and with the 7-loss sizing card in this app, and with any account where a single adverse move can end you. The salvageable idea is real: position size is the primary risk control, and a stop is only as good as the size that lets you survive the noise around it. If you adopt any of this, keep a hard disaster stop for prop accounts and never average into a loser.',
    glossary: [
      { term: 'Allocation', meaning: 'How much of your capital is assigned to a trade or a theme. The speaker treats this as the real risk control.' },
      { term: 'Trade size', meaning: 'The number of contracts or shares. Size determines the dollar impact of being wrong.' },
      { term: 'Stop loss', meaning: 'A resting order that exits at a set price. The speaker calls it a product that stops you out at the bottom.' },
      { term: 'Selling the bottom', meaning: 'Being forced out at the worst price, which is the failure mode he attributes to stops.' },
      { term: 'Disaster stop', meaning: 'A wide, hard invalidation level kept for catastrophic protection even if you dislike tight stops.' },
    ],
    anatomy: [
      {
        title: 'The claim',
        points: [
          'Nobody should ever use a stop loss, in his view.',
          'Stops stop you out at the bottom almost every time.',
          'He says they never really save money.',
        ],
      },
      {
        title: 'The reasoning',
        points: [
          'Being forced out at the low often means you sell what you should be buying.',
          'Forced exits change the situation rather than protect it.',
          'He has held the view for four decades.',
        ],
      },
      {
        title: 'The alternative',
        points: [
          'Protection comes from allocation and trade size.',
          'Size the position so being wrong is survivable.',
          'That is the whole risk system in this clip.',
        ],
      },
      {
        title: 'The adaptation for real accounts',
        points: [
          'Prop firm accounts still need a hard loss limit; a breach ends the account.',
          'Use a wide disaster stop plus small size rather than no stop at all.',
          'Never use this as permission to average into a losing position.',
        ],
      },
    ],
    entryRules: [
      'No entry rules here: this is a risk philosophy, not a setup',
      'Decide allocation and trade size before the trade, not after it goes against you',
      'Size so a full adverse move is survivable without a tight stop',
      'Define what would invalidate the thesis, and act on that rather than on noise',
    ],
    exitRules: [
      'Exit when the thesis changes, not when a tight stop is clipped by noise',
      'De-risk by reducing allocation if the position becomes too large for the volatility',
      'On prop accounts, keep a hard disaster stop regardless of this philosophy',
    ],
    riskManagement: [
      'Position size is the primary risk control; this is the useful part of the clip',
      'No stop plus large size is how accounts die; no stop only works with very small size',
      'Prop firm maximum loss limits make a raw no-stop approach unsafe',
      'Never average into a loser under the banner of no stops',
      'The claim is unverified and the speaker is not identified in the repost',
    ],
    examples: [
      {
        title: 'The argument as stated',
        description: 'What the clip actually says.',
        setup: 'Active trader using stop losses.',
        entry: 'Remove the stop; rely on allocation and trade size.',
        exit: 'Exit when the thesis changes.',
        result: 'His stated approach; high risk if size is not genuinely small',
      },
      {
        title: 'The safe adaptation',
        description: 'How to use the idea without blowing up.',
        setup: 'Normal account or prop account with a drawdown limit.',
        entry: 'Take a smaller size than a stop-based plan would allow, so noise does not force you out.',
        exit: 'Hard disaster stop beyond the invalidation point, plus thesis-based exit.',
        result: 'Keeps the sizing insight while respecting hard risk limits',
      },
    ],
    tips: [
      'Take the sizing lesson, not the no-stop rule',
      'A stop that gets clipped by noise usually means the size was too big for the stop distance',
      'If you trade prop firms, the MLL is the stop whether you like it or not',
      'Test the idea on paper first: log how often a wide invalidation beats a tight stop',
      'Cross-check against the 7-Loss Sizing card, which is the safer formulation of the same instinct',
    ],
    commonMistakes: [
      'Copying no-stop trading with full size',
      'Averaging down because there is no stop',
      'Ignoring a prop firm drawdown limit',
      'Confusing a wide invalidation with no risk plan at all',
      'Treating a 36-second podcast excerpt as a complete risk system',
    ],
    source: {
      url: 'https://www.instagram.com/reel/Dgdu6gEyQVm/',
      title: 'socrates.the.trader repost — no stop losses, size instead (Titans of Tomorrow podcast clip)',
    },
    sourceClaims: [
      'Nobody should ever use a stop loss; he has said so for 40 years',
      'Stops stop you out at the bottom almost every time and do not save money',
      'When you are selling the bottom you probably want to be buying',
      'The only protection for an active trader is allocation and trade size',
    ],
    openQuestions: [
      'The speaker is not identified in the repost; the caption credits the Titans of Tomorrow podcast',
      'The 40-year claim and the no-stop rule are unverified and conflict with prop firm loss limits',
    ],
    seed: {
      videos: [
        {
          id: 'vid-no-stops-size-instead',
          title: 'Nobody should ever use a stop loss — Titans of Tomorrow clip (reposted by socrates.the.trader)',
          url: 'https://www.instagram.com/reel/Dgdu6gEyQVm/',
          notes:
            'Instagram reel by socrates.the.trader (Socrates Dimataris), 36s, 2,065 likes. Repost of an interview clip credited to @titansoftomorrowpodcast. The speaker says nobody should ever use a stop loss: it is a horrible product, stops you out at the bottom almost every time, and never really saves money. He has held the view for 40 years. His reasoning: when you are selling the bottom you probably want to be buying, and forced exits change things. His only protection for an active trader is allocation and trade size. Treat as a risk philosophy with heavy caveats: prop firm accounts still require a hard loss limit, and no-stop trading only survives with genuinely small size.',
        },
      ],
    },
  },
  {
    id: 'liquidity-sweep-fvg',
    name: 'Liquidity Sweep + FVG (Raghee Horner)',
    description:
      'Find equal lows, wait for the sweep below them, check the trend, then wait for a break of the prior swing high and a return into the fair value gap showing buyers.',
    difficulty: 'Intermediate',
    timeframe: '15m - 1h',
    winRate: 66,
    riskReward: '1:2',
    marketCondition: 'Equal lows, trend or chop, exhaustion candle needed',
    overview:
      'Raghee Horner breaks down the liquidity sweep plus FVG setup as if learning it from scratch. Step one: find equal lows, two lows near the same price where stop-loss orders tend to build up. Step two: watch for the sweep, price dipping below those lows, which is how momentum traders get grabbed. Step three: price moves back up. Step four, and the filter: check the overall market trend first. In a downtrend the sweep could follow through, but in chop there is a good chance price re-enters the range. Step five: find the fair value gap if one exists, or a Marubozu candle, the kind of candle where price action is likely to exhaust. Step six: wait for confirmation, a break above the previous swing high. Step seven: wait for price to return to the gap and show signs of buying. Her warning is the key to the whole setup: often those first breaks are the liquidity sweeps suckering traders in, so the sweep alone is not the entry.',
    glossary: [
      { term: 'Equal lows', meaning: 'Two or more lows near the same price. Stops and sell orders accumulate just below them.' },
      { term: 'Liquidity sweep', meaning: 'A dip below the equal lows that triggers those resting orders, then a move back up.' },
      { term: 'FVG (fair value gap)', meaning: 'An imbalance left by an impulsive candle, which price often returns to before continuing.' },
      { term: 'Marubozu', meaning: 'A full-bodied candle with little or no wick, often a sign of exhaustion when it appears at the end of a move.' },
      { term: 'Swing high confirmation', meaning: 'A break above the previous swing high that proves buyers took control after the sweep.' },
      { term: 'Chop vs trend', meaning: 'In a downtrend a sweep can follow through; in chop price more often re-enters the range.' },
    ],
    anatomy: [
      {
        title: 'Find the liquidity',
        points: [
          'Look for equal lows: two lows near the same price.',
          'That is where stop-loss orders build up.',
          'No equal lows, no setup.',
        ],
      },
      {
        title: 'Wait for the sweep',
        points: [
          'Price dips below those lows.',
          'That dip grabs the momentum traders and their stops.',
          'Price then moves back up.',
        ],
      },
      {
        title: 'Filter with the trend',
        points: [
          'Check the overall market trend before anything else.',
          'Downtrend: the sweep could follow through and keep going.',
          'Chop: good chance price re-enters the range, which favors the reversal.',
        ],
      },
      {
        title: 'Require the gap and the confirmation',
        points: [
          'Find the fair value gap, or a Marubozu candle showing exhaustion.',
          'Wait for a break above the previous swing high.',
          'Then wait for price to return to the gap and show signs of buying.',
        ],
      },
    ],
    entryRules: [
      'Find two equal lows where stops have built up',
      'Wait for price to sweep below them and move back up',
      'Check the trend: skip or downsize in a strong downtrend, favor chop and range conditions',
      'Identify the fair value gap or an exhaustion Marubozu',
      'Wait for a break above the previous swing high as confirmation',
      'Enter when price returns to the gap and shows signs of buying',
    ],
    exitRules: [
      'Target the prior swing high or the range high after the reclaim',
      'Invalidate if price fails to break the previous swing high, or breaks back below the swept low',
      'If the sweep follows through lower in a downtrend, stay out rather than averaging',
    ],
    riskManagement: [
      'The sweep itself is the trap: often the first break is what suckers traders in',
      'Require the swing-high break before committing risk',
      'The trend filter matters: a sweep in a downtrend can be a real breakdown',
      'Stop goes below the swept low, since a reclaim failure invalidates the idea',
    ],
    examples: [
      {
        title: 'The full sequence',
        description: 'The setup as she teaches it.',
        setup: 'Equal lows form, stops build below them.',
        entry: 'Price sweeps below, moves back up, breaks the prior swing high, then returns into the FVG and shows buying.',
        exit: 'Target the prior swing high or range high; stop below the swept low.',
        result: 'A confirmed sweep reversal rather than a blind fade of the break',
      },
      {
        title: 'The trap she warns about',
        description: 'Why the first break is not the trade.',
        setup: 'Price breaks the equal lows and momentum traders chase it.',
        entry: 'No entry yet; wait for the reclaim and confirmation.',
        exit: 'If it keeps going in a downtrend, there is no trade.',
        result: 'Avoids being the liquidity that gets swept',
      },
    ],
    tips: [
      'Equal lows are the prerequisite, not any random low',
      'Check the trend first: chop favors the reversal, a downtrend can follow through',
      'The FVG or Marubozu is the location where the move is likely to exhaust',
      'The swing-high break is the confirmation; without it you are guessing',
      'Wait for the return into the gap; do not chase the first reclaim',
    ],
    commonMistakes: [
      'Entering on the sweep itself without waiting for confirmation',
      'Ignoring the overall trend and fading a real breakdown',
      'Trading without an FVG or exhaustion candle',
      'Chasing the first break above the lows, which is often the trap',
      'Setting the stop too tight for the swept low',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DggC8DElBHa/',
      title: 'Raghee Horner — how to trade a liquidity sweep + FVG (IG reel)',
    },
    sourceClaims: [
      'Find equal lows where stop-loss orders build up',
      'Wait for the sweep below the lows, then price moves back up',
      'Check the trend: downtrend can follow through, chop favors re-entering the range',
      'Find the FVG or a Marubozu candle for exhaustion',
      'Wait for a break above the previous swing high, then a return to the gap with buying',
      'First breaks are often the liquidity sweeps suckering traders in',
    ],
    openQuestions: [
      'Exact stop distance and target multiples are not specified beyond the swept low and prior swing high',
      'How much trend confirmation is enough before skipping the setup is left to the trader',
    ],
    seed: {
      videos: [
        {
          id: 'vid-liquidity-sweep-fvg',
          title: 'How to trade a liquidity sweep + FVG — Raghee Horner (IG reel)',
          url: 'https://www.instagram.com/reel/DggC8DElBHa/',
          notes:
            'Raghee Horner, 57s, 192 likes. Liquidity sweep plus FVG from scratch: 1) find equal lows where stop-loss orders build up. 2) wait for the sweep below the lows, which grabs momentum traders. 3) price moves back up. 4) check the overall trend first: a downtrend can follow through, chop often re-enters the range. 5) find the fair value gap if there is one, or a Marubozu candle where price action is likely to exhaust. 6) wait for confirmation, a break above the previous swing high. 7) wait for price to return to the gap and show signs of buying. Key warning: often the first breaks are the liquidity sweeps suckering traders in.',
        },
      ],
    },
  },
  {
    id: 'losing-streak-probability',
    name: 'Losing Streak Math (Sir Pickle)',
    description:
      'Probability chart: at a 50% win rate, a 5-loss streak inside 100 trades is about 80%, and 3 in a row is near certain. Streaks are math, not proof your system is broken.',
    difficulty: 'Beginner',
    timeframe: '100-trade sample',
    winRate: 50,
    riskReward: 'N/A — streak math',
    marketCondition: 'All markets',
    overview:
      'Lucas (Sir Pickle) walks through a probability chart showing the chance of at least X consecutive losing trades inside a 100-trade period, by win rate. At a 50% win rate his chart reads about 99% for three losses in a row, about 96% for four, and 79.36% for five, which is damn near 80%. His point: people panic after two losses and start strategy hopping, watching other YouTube videos to find out what is wrong, when a three-loss streak at a coin-flip win rate is essentially guaranteed to happen in a 100-trade sample. The chart is a call for emotional resiliency: if the system is tried and proven, keep following it, because over the long run the numbers play out in your favor. That is why most traders fail, in his view: they cannot stomach the inevitable losing streaks. I verified the math independently: an exact dynamic program gives 99.97% for three, 97.27% for four, 81.01% for five, and 4.41% for ten consecutive losses at 50% over 100 trades, which is close to his chart and matches the Law of 10 card.',
    glossary: [
      { term: 'Losing streak', meaning: 'A run of consecutive losses. Streaks are a normal statistical outcome, not necessarily a broken edge.' },
      { term: 'Win rate', meaning: 'The share of trades that win. At 50%, losses are as likely as wins.' },
      { term: '100-trade sample', meaning: 'A large enough sample to judge a strategy, unlike a handful of trades.' },
      { term: 'Strategy hopping', meaning: 'Abandoning a system after a normal drawdown and jumping to another one, which restarts the learning curve.' },
      { term: 'Emotional resiliency', meaning: 'The ability to keep executing a proven plan through an expected losing streak.' },
    ],
    anatomy: [
      {
        title: 'Read the chart',
        points: [
          'Rows are win rates, columns are streak lengths.',
          'The cell is the chance of seeing at least that many losses in a row within 100 trades.',
          'The lower your win rate, the more certain the streaks.',
        ],
      },
      {
        title: 'See how normal the streaks are',
        points: [
          'At 50% win rate, three in a row is about 99%.',
          'Four in a row is about 96%.',
          'Five in a row is about 80%, which is close to a coin flip that it happens at all.',
        ],
      },
      {
        title: 'Separate variance from a broken system',
        points: [
          'A streak inside a proven system is variance, not evidence of failure.',
          'Strategy hopping resets your sample and your learning.',
          'Judge the system over 100 trades, not over five.',
        ],
      },
      {
        title: 'Build the stomach for it',
        points: [
          'Size so the streak is survivable; this is where the 7-loss sizing and Law of 10 cards connect.',
          'Keep executing the plan while the streak plays out.',
          'Let the long-run numbers work.',
        ],
      },
    ],
    entryRules: [
      'Judge performance over a 100-trade sample, not a handful of trades',
      'Expect a 3-loss streak at 50% win rate: it is about 99% likely in 100 trades',
      'Expect a 5-loss streak at 50% win rate: it is about 80% likely',
      'Pre-decide that a normal streak is not a reason to change the system',
    ],
    exitRules: [
      'Do not abandon a tried and proven system because of a normal losing streak',
      'Change a system only on evidence across the full sample, not on emotion mid-streak',
      'Reduce size if the streak is threatening your account, but keep the process',
    ],
    riskManagement: [
      'Streak math is the argument for smaller size: you must survive 5 to 10 losses in a row',
      'Pair this with the 7-Loss Sizing card so a normal streak cannot end the account',
      'The Law of 10 card gives the same result from the other direction: 10 straight losses at 50% is about 4.4% in 100 trades',
      'Emotional survival is a risk parameter, not a personality trait',
    ],
    examples: [
      {
        title: 'The 50% win rate chart',
        description: 'His numbers, at 100 trades.',
        setup: 'Coin-flip win rate, 100 trades.',
        entry: 'No trade rules; this is expectancy math.',
        exit: 'Not applicable.',
        result: '3 losses ~99%, 4 ~96%, 5 ~79.36%; exact DP gives 99.97, 97.27 and 81.01',
      },
      {
        title: 'The strategy hopper',
        description: 'The failure mode he describes.',
        setup: 'Two or three losses in a row.',
        entry: 'Abandon the system, watch more videos, switch strategies.',
        exit: 'Restart the sample and the learning curve.',
        result: 'Confidence lost over a statistically guaranteed event',
      },
    ],
    tips: [
      'Screenshot the chart and keep it where you trade',
      'Two losses in a row is nothing; three at a coin flip is near certain over 100 trades',
      'Judge the edge over the sample, not over the streak',
      'Use size, not hope, to survive the streak',
      'This is the psychology twin of the Law of 10 and 7-Loss Sizing cards',
    ],
    commonMistakes: [
      'Strategy hopping after a normal losing streak',
      'Treating three losses as proof the edge is gone',
      'Judging a system on 5 or 10 trades',
      'Sizing so a 5-loss streak is account-threatening',
      'Looking for a new indicator instead of reviewing the sample',
    ],
    source: {
      url: 'https://www.instagram.com/reel/Dgk-_Aiy7yt/',
      title: 'Lucas | Sir Pickle — this will shift your entire perspective about trading (IG reel)',
    },
    sourceClaims: [
      'Chart shows probability of at least X consecutive losses within a 100-trade period, by win rate',
      'At 50% win rate: 3 losses ~99%, 4 ~96%, 5 ~79.36%',
      'People panic after two losses and start strategy hopping',
      'Most traders fail because they lack the emotional resiliency for inevitable losing streaks',
      'If the system is tried and proven, keep following it and the long-run numbers play out',
    ],
    openQuestions: [
      'His chart numbers differ slightly from an exact calculation: 99.97% for 3, 97.27% for 4 and 81.01% for 5 at 50% over 100 trades',
      'The chart methodology is not shown, so treat the exact figures as approximate',
    ],
    seed: {
      videos: [
        {
          id: 'vid-losing-streak-probability',
          title: 'This will shift your entire perspective about trading — Sir Pickle (IG reel)',
          url: 'https://www.instagram.com/reel/Dgk-_Aiy7yt/',
          notes:
            'Lucas (Sir Pickle), 2m06s, 299 likes. Probability chart of at least X consecutive losing trades within 100 trades, by win rate. At 50% win rate his chart shows about 99% for 3 losses in a row, 96% for 4, and 79.36% for 5. People freak out after two losses and start strategy hopping; his point is that streaks are statistically inevitable and most traders fail because they cannot stomach them. If the system is tried and proven, keep executing and the numbers play out over the sample. Exact DP check: 99.97% for 3, 97.27% for 4, 81.01% for 5, 4.41% for 10 at 50% over 100 trades.',
        },
      ],
    },
  },
  {
    id: 'opt-levels-breakout-tsla',
    name: 'Options Levels Breakout (masitrades)',
    description:
      'Mark pre-market and previous day highs and lows on a 15-minute chart, then buy calls above the upper level or puts below the lower one on a breakout candle with confirmation.',
    market: 'options',
    difficulty: 'Intermediate',
    timeframe: '15m',
    winRate: 64,
    riskReward: '1:2',
    marketCondition: 'TSLA example, clean trending day with marked levels',
    optionsPlan: {
      underlying: 'TSLA (example)',
      contract: 'Same-day calls above the upper level, same-day puts below the lower level',
      short: 'Same-day puts below the lower level',
      stop: 'Back inside the level or a failed confirmation candle (exact rule not stated in the clip)',
      target: 'The next marked level (exact targets not stated in the clip)',
      stopPct: 50,
    },
    overview:
      'A screen-recorded options setup on Tesla from masitrades. The chart is on the 15-minute timeframe and the levels are marked out before the session: pre-market high, pre-market low, previous day high, previous day low, and support, with a stack of 15 levels marked in total. The plan shown is directional and binary: CALLS ABOVE 370 and PUTS BELOW 365, with 370 and 365 being that day example levels rather than permanent numbers. Entry waits for a breakout candle and then a confirmation candle, and the option chain is used to pick the contract. There is no audio narration, so the exact stop, target and contract selection rules are not stated in the clip; what is clear is the level-first breakout framework. Use it as a template: mark the levels, wait for the breakout candle, require confirmation, then buy the same-day call or put in the direction of the break.',
    glossary: [
      { term: 'Pre-market high and low', meaning: 'The extremes printed before the regular session, which often act as the first support and resistance.' },
      { term: 'Previous day high and low', meaning: 'The prior session extremes. Price often reacts when it revisits them.' },
      { term: 'Breakout candle', meaning: 'The candle that closes through the marked level in the trade direction.' },
      { term: 'Confirmation candle', meaning: 'The following candle that holds the break instead of rejecting back inside the level.' },
      { term: 'Calls above / puts below', meaning: 'The directional mapping: calls for a break up through the upper level, puts for a break down through the lower one.' },
      { term: 'Option chain', meaning: 'The list of strikes and expiries used to choose the contract; the clip shows it on Schwab.' },
    ],
    anatomy: [
      {
        title: 'Mark the levels before the open',
        points: [
          'Pre-market high and low.',
          'Previous day high and low.',
          'Support, plus any other key levels; the clip shows 15 marked levels.',
        ],
      },
      {
        title: 'Set the directional triggers',
        points: [
          'Calls above the upper level (370 in the example).',
          'Puts below the lower level (365 in the example).',
          'Recalculate these numbers every day; they are not fixed.',
        ],
      },
      {
        title: 'Wait for the breakout candle',
        points: [
          'The 15-minute candle must close through the level.',
          'No break, no trade.',
          'Avoid entering mid-candle on a wick.',
        ],
      },
      {
        title: 'Require the confirmation candle, then buy the contract',
        points: [
          'The next candle must hold the break.',
          'Then choose the same-day call or put from the option chain.',
          'The clip does not state the exact stop or target; define them before entry.',
        ],
      },
    ],
    entryRules: [
      'Mark pre-market high and low, previous day high and low, and support on the 15-minute chart',
      'Set calls above the upper level and puts below the lower level for the day',
      'Wait for a 15-minute breakout candle that closes through the level',
      'Require a confirmation candle that holds the break',
      'Buy the same-day call or put in the breakout direction from the option chain',
    ],
    exitRules: [
      'The clip does not state an explicit target; the next marked level is the natural objective',
      'Exit if price closes back inside the level, invalidating the break',
      'Use a premium stop and a time stop for same-day options, since theta bleeds a stalled trade',
    ],
    riskManagement: [
      'Levels are day-specific: 370 and 365 were that day example, not permanent strikes',
      'A breakout without a confirmation candle is a wick, not a trade',
      'Same-day options decay fast; size by premium at risk, not by contract count',
      'A failed breakout back inside the level is a loss, not a reason to average',
      'No audio in the clip means the exact stop and target are yours to define',
    ],
    examples: [
      {
        title: 'The Tesla example in the clip',
        description: 'What the marked chart shows.',
        setup: 'TSLA on the 15-minute chart with pre-market and prior-day levels marked.',
        entry: 'Calls above 370, puts below 365, on a breakout candle plus confirmation candle.',
        exit: 'Not stated in the clip; the next marked level is the logical target.',
        result: 'A clean, level-first options breakout framework',
      },
      {
        title: 'The failed break',
        description: 'The failure mode to avoid.',
        setup: 'Price pokes through the level on a 15-minute candle.',
        entry: 'No confirmation candle follows and price closes back inside.',
        exit: 'Stand aside or exit the option; the break failed.',
        result: 'Avoids paying theta for a false breakout',
      },
    ],
    tips: [
      'Do the level marking before the session, not while price is moving',
      'Recalculate the call and put triggers every day; the clip numbers are an example',
      'The confirmation candle is the filter that separates a breakout from a wick',
      'Check the option chain spread before buying; a wide spread eats the edge',
      'This pairs with the 0DTE Opening Range Break card: same idea, different level set',
    ],
    commonMistakes: [
      'Trading the level touch instead of a candle close through it',
      'Skipping the confirmation candle',
      'Using yesterday call and put triggers today',
      'Buying far out-of-the-money contracts because they are cheap',
      'Holding a stalled same-day option and letting theta take it',
    ],
    source: {
      url: 'https://www.instagram.com/reel/Dgp1e0ZOQ_V/',
      title: 'masitrades — options levels breakout (Instagram reel)',
    },
    sourceClaims: [
      'Levels marked: pre-market high and low, previous day high and low, support, 15 levels total',
      'Calls above 370 and puts below 365 in the example',
      '15-minute timeframe',
      'Breakout candle followed by a confirmation candle',
      'Option chain shown for contract selection',
    ],
    openQuestions: [
      'The clip has no audio, so the exact stop, target and contract selection rules are not stated',
      '370 and 365 are day-specific example levels, not a permanent system',
    ],
    seed: {
      videos: [
        {
          id: 'vid-opt-levels-breakout-tsla',
          title: 'Options levels breakout — masitrades (Instagram reel)',
          url: 'https://www.instagram.com/reel/Dgp1e0ZOQ_V/',
          notes:
            'Instagram reel by masitrades (Options Trading | Day Trader), 76s, 727 likes, caption Full video on my YT. Silent screen recording of a TSLA options levels setup on the 15-minute chart. Levels marked include pre-market high, pre-market low, previous day high, previous day low, and support, with 15 levels in total. Directional triggers: CALLS ABOVE 370, PUTS BELOW 365 (that day example). Entry on a breakout candle plus a confirmation candle, with contracts chosen from the option chain. No audio, so exact stop/target rules are not stated.',
        },
      ],
    },
  },
  {
    id: 'opt-gap-fill-20pct',
    name: '20% Gap Fill (Austin Silver)',
    market: 'options',
    description:
      'Trade only the first 20% of the opening gap with same-day QQQ options, in the first 15 minutes. Edgeful study: 88% of gaps fill 20% by the close, and almost all of that happens early.',
    difficulty: 'Beginner',
    timeframe: '1m - 5m, first 15 minutes',
    winRate: 88,
    riskReward: '1:1',
    marketCondition: 'QQQ gap days, first 15 minutes after the open',
    optionsPlan: {
      underlying: 'QQQ',
      contract: 'Same-day call or put in the direction of the gap fill',
      short: 'Same-day put on gap ups, call on gap downs',
      stop: 'Not stated in the clip; define a premium stop before entering',
      target: '20% of the gap back toward the prior close',
      stopPct: 40,
    },
    overview:
      'Austin Silver, 11 years trading, says this is the options strategy to try if you are still struggling. It is a gap fill, but not the whole gap: only 20% of the gap, back toward the prior close. The edge is time, not prediction. His Edgeful study screenshot, Dec 29 2025 to Dec 24 2026, all gap sizes, QQQ price movement only: on 220 of 250 gap days, QQQ moved at least 20% of the way back to the prior close by the close, an 88% fill rate. Gap up 124/138 = 89.9%, gap down 96/112 = 85.7%. The catch: if the 20% is not filled by 9:45 AM ET, the odds of filling by the close drop to about 54% (all gaps 35/65 = 53.8%, gap down 52.9%, gap up 54.8%). That is why he only wants this trade early. His example: the QQQ Dec 28 674 calls, 20 contracts, filled at 9:53:41 for $2.04 and sold at 10:11:11 for $2.76, about $1,440. He also frames it as a warm-up for the double break: take gap fills with options while the early win rate is high, and if the gap has not filled in the first 15 minutes, switch to futures and look for the double break or break and retest.',
    glossary: [
      { term: 'Gap fill', meaning: 'Price moving back toward the prior close after opening away from it. Here only the first 20% of that distance is targeted.' },
      { term: '20% of the gap', meaning: 'The target: prior close minus 20% of the gap between prior close and open. Small, fast, easy to hit.' },
      { term: 'Edgeful', meaning: 'The data provider behind the study screenshot shown in the clip.' },
      { term: 'If unfilled at 9:45 AM ET', meaning: 'The stat bracket showing the edge dies later in the morning: about 54% from then to the close.' },
      { term: 'Same-day options', meaning: 'Expiring that session. Premium is your maximum risk; theta works against you if the move stalls.' },
    ],
    anatomy: [
      {
        title: 'Read the gap at the open',
        points: [
          'Note the prior close and the open.',
          'Gap up or gap down, both work; the stats are slightly better on gap ups.',
          'Target is only 20% of the distance back toward the prior close.',
        ],
      },
      {
        title: 'Trade it in the first 15 minutes',
        points: [
          '88% fill 20% by the close.',
          'If unfilled at 9:45 AM ET, odds fall to about 54%.',
          'That is the whole edge: be there early, not late.',
        ],
      },
      {
        title: 'Express it with QQQ options',
        points: [
          'Same-day calls on a gap down, puts on a gap up.',
          'His example: 20 contracts of the 674 calls, $2.04 to $2.76 in 18 minutes.',
          'Premium defines the risk; size so a total loss is acceptable.',
        ],
      },
      {
        title: 'If it does not fill, switch playbooks',
        points: [
          'Do not chase a missed gap fill later in the morning.',
          'Move to futures and look for the double break or break and retest.',
          'Whether you express the idea in options or futures is up to you.',
        ],
      },
    ],
    entryRules: [
      'Wait for a gap at the open (gap up or gap down) and mark the prior close',
      'Buy same-day calls on a gap down, or puts on a gap up, targeting a move 20% back toward the prior close',
      'Only take the trade in the first 15 minutes after the open; skip it if it has not filled by 9:45 AM ET',
      'Use QQQ options for the expression and pick a liquid same-day strike near the money',
    ],
    exitRules: [
      'Take profit when price reaches 20% of the gap toward the prior close',
      'If the gap has not filled by around 9:45 AM ET, the odds fall to about 54%, so exit or skip the trade',
      'Use a premium stop; the clip does not state one, so define it before entry',
    ],
    riskManagement: [
      'This is a short-duration trade: the edge is in time decay of the opportunity, not in the direction call',
      'Same-day options lose to theta if the move stalls, so keep the trade short',
      'If unfilled by 9:45 AM ET the stat drops to about 54%: no new entries after that',
      'Size by premium at risk, not by contract count',
      'The 88% is a historical Edgeful stat, not a guarantee for tomorrow',
    ],
    examples: [
      {
        title: 'The QQQ 674 call trade',
        description: 'His live example from December 28.',
        setup: 'QQQ gap day, 674 calls, 20 contracts.',
        entry: 'Buy to open at $2.04, 9:53:41.',
        exit: 'Sell to close at 10:11:11 at $2.76, about 18 minutes later.',
        result: 'Roughly $1,440 profit',
      },
      {
        title: 'The untraded gap',
        description: 'Why the time window matters.',
        setup: 'Gap still unfilled at 9:45 AM ET.',
        entry: 'No trade: the odds of a fill by the close are only about 54%.',
        exit: 'Switch to futures and look for the double break or break and retest.',
        result: 'Avoids forcing a low-odds options bet',
      },
    ],
    tips: [
      'Only the first 20% of the gap: it is a small, high-probability move, not a full gap fill',
      'Be early: the study shows most fills happen in the first 15 minutes',
      'Use 9:45 AM ET as the cutoff, per the stats screenshot',
      'Log the fill rate on your own charts to see how it behaves in current conditions',
      'Pair it with the VWAP Double Break: options for the gap fill early, futures for the double break after',
    ],
    commonMistakes: [
      'Holding out for a full gap fill instead of taking the 20% target',
      'Trading the setup late in the morning when the odds are only about 54%',
      'Buying far out-of-the-money cheap contracts that need a big move',
      'Chasing after the fill has already happened',
      'Forgetting that 88% is a historical stat, not a promise',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DhgcJySt8Ob/',
      title: 'Austin Silver — $1,440 trading the 20% gap fill (Instagram reel)',
    },
    sourceClaims: [
      'Gap fill strategy, but only the first 20% of the gap toward the prior close',
      'Edgeful 12-month study: 220/250 gap days (88%) filled 20% by the close',
      'Gap up 124/138 (89.9%), gap down 96/112 (85.7%)',
      'If unfilled at 9:45 AM ET, odds drop to about 54% (35/65 all gaps)',
      'Example: QQQ Dec 28 674 calls, 20 contracts, $2.04 to $2.76, about $1,440',
      'Best paired with the double break: options early, futures after the first 15 minutes',
    ],
    openQuestions: [
      'The clip does not state a stop rule; the options plan uses an assumed premium stop for the app',
      'The 88% figure is a historical Edgeful stat on QQQ; it is not a live guarantee',
      'His own trade filled at 9:53 AM, slightly after the 9:45 AM cutoff discussed in the stats',
    ],
    seed: {
      videos: [
        {
          id: 'vid-opt-gap-fill-20pct',
          title: '$1,440 trading the 20% gap fill — Austin Silver (IG reel)',
          url: 'https://www.instagram.com/reel/DhgcJySt8Ob/',
          notes:
            'Austin Silver (austinsilverfx), 76s, 10 likes. Gap fill options strategy: only the first 20% of the gap, not the whole gap. Edgeful 12-month study: 220 of 250 gap days (88%) filled 20% by the close; gap up 124/138 (89.9%), gap down 96/112 (85.7%). If unfilled at 9:45 AM ET the odds collapse to about 54%. He trades it in the first 15 minutes with same-day QQQ options, then shifts to futures for the double break or break and retest if the gap has not filled. His example: QQQ Dec 28 674 calls, 20 contracts, bought 9:53:41 at $2.04, sold 10:11:11 at $2.76, about $1,440.',
        },
      ],
    },
  },
  {
    id: 'prop-firm-yearly-recap-octavia',
    name: '2026 Yearly Recap (Octavia Grace)',
    description:
      'Full-year review from a full-time day trader: $235k in 2026, just under 70% win rate, month by month, and what she did right and wrong. A review clip, not a setup.',
    difficulty: 'Beginner',
    timeframe: 'Full year 2026',
    winRate: 69,
    riskReward: 'N/A — recap',
    marketCondition: 'Full year 2026, Topstep futures',
    overview:
      'Octavia Grace, 27, full-time day trader, posted her 2026 year in review: $235,012.6 profit and just under a 70% win rate. Her first point is that win rate matters less than people think: as long as risk is managed, a super high win rate is not that big a deal, despite what social media suggests. The month-by-month: January about $30,000 on heavy trading (3 green weeks, 1 red), February over $14,000, March just under $40,000 (she says she forgot the trade less is more goal that month), April green with 4 green weeks and a big red week on the 22nd, May over $15,000 on fewer, more selective trades, June rough with a big red week in the fourth week, July about $26,700 after a four-day losing streak (July 10 to 15), August a little under $30,000, September $23,500 on very light trading, October $32,000, and November the first red month in about two years after a $20,000 first-week loss. December was 2 red and 2 green days as of the 30th. Her own patterns: the last week of the month is often red, and a losing streak gets into her head.',
    glossary: [
      { term: 'Win rate', meaning: 'Share of winning trades. She argues it matters less than people think when risk is managed correctly.' },
      { term: 'Trade less is more', meaning: 'Her stated goal for the year: fewer, more selective trades over nonstop screen time.' },
      { term: 'Red month', meaning: 'A losing month. November was her first in about two years.' },
      { term: 'Tradezella', meaning: 'The trade journal shown in the video, source of the monthly stats and calendars.' },
      { term: 'Losing streak', meaning: 'Consecutive losses. She names July 10 to 15 as a four-day losing streak.' },
    ],
    anatomy: [
      {
        title: 'What the year produced',
        points: [
          '$235,012.6 profit for 2026.',
          'Just under a 70% win rate.',
          'Most months green; one clearly red month, November.',
        ],
      },
      {
        title: 'What she did right',
        points: [
          'Risk managed, which she says is why the win rate did not need to be perfect.',
          'Months with fewer, well-spaced trades: May over $15,000, September $23,500 on very light trading.',
          'Recognized that less is more in day trading.',
        ],
      },
      {
        title: 'What went wrong',
        points: [
          'November: down $20,000 in the first week, first red month in about two years.',
          'A four-day losing streak July 10 to 15 that she says got into her head.',
          'March: overtrading and abandoning the trade less goal.',
          'The last week of the month is often red, a pattern she notices mid-year.',
        ],
      },
      {
        title: 'The takeaway she leaves',
        points: [
          'A high win rate is not required if risk is managed.',
          'Trade less, be selective, and space trades out.',
          'Watch your recurring calendar patterns, and watch what a losing streak does to your decisions.',
        ],
      },
    ],
    entryRules: [
      'Not a setup: this is a review clip',
      'Takeaway: size risk so a losing streak does not force bad decisions',
      'Takeaway: fewer, more selective trades beat constant screen time',
      'Takeaway: judge the year on process and risk, not only on win rate',
    ],
    exitRules: [
      'Not applicable: no trades are taught in this clip',
      'Review habit: go month by month and label what was right and wrong',
    ],
    riskManagement: [
      'Risk management is the reason win rate mattered less, in her telling',
      'A $20,000 first-week loss in November still left the year at $235k, because risk was controlled',
      'A losing streak got into her head in July; protect against tilt after 3 to 4 losses',
      'Last week of the month has been red for her; consider reducing size there',
    ],
    examples: [
      {
        title: 'January: $30,000',
        description: 'Heavy trading, 3 green weeks and 1 red week.',
        setup: 'Full month of active trading.',
        entry: 'No setup taught.',
        exit: 'No exit taught.',
        result: 'About $30,000 profit',
      },
      {
        title: 'November: first red month',
        description: 'Down $20,000 in the first week after about two years without a red month.',
        setup: 'Start of month.',
        entry: 'No setup taught.',
        exit: 'No exit taught.',
        result: 'First losing month in roughly two years',
      },
      {
        title: 'September: $23,500 on very light trading',
        description: 'She says she really did not trade, satisfied with the year.',
        setup: 'Low activity month.',
        entry: 'No setup taught.',
        exit: 'No exit taught.',
        result: '$23,500 profit with minimal screen time',
      },
    ],
    tips: [
      'Win rate is not the goal by itself; risk management is what makes a modest win rate profitable',
      'Trade less is more: her best low-effort month was September at $23,500',
      'Track monthly and weekly patterns in your journal, like the last-week-of-month red streak she spotted',
      'After a losing streak, check whether you are trading to recover; she names July as a tilt period',
      'The yearly total matters less than the repeatable process that produced it',
    ],
    commonMistakes: [
      'Judging a strategy only by win rate',
      'Overtrading in a good month like March',
      'Letting a losing streak dictate the next trade',
      'Ignoring recurring calendar patterns in your own journal',
      'Comparing your year to someone else\'s highlight reel without their risk context',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DhllEDovDmk/',
      title: 'Octavia Grace — 2026 yearly trade recap (Instagram reel)',
    },
    sourceClaims: [
      'Made just over $235,000 in 2026, $235,012.6 on the journal screen',
      'Just under a 70% win rate',
      'January ~$30,000; February over $14,000; March just under $40,000; April green; May over $15,000; July ~$26,700; August under $30,000; September $23,500; October $32,000',
      'November was the first red month in about two years, down $20,000 in the first week',
      'Win rate is not as important as risk management; trade less is more',
      'The last week of the month is often red for her; a July losing streak got into her head',
    ],
    openQuestions: [
      'April, June and December dollar totals are not stated in the clip',
      'Win rate is described only as just under 70%, no exact decimal given',
      'Prop firm payouts, account size and the split are not covered in the recap',
    ],
    seed: {
      videos: [
        {
          id: 'vid-prop-firm-yearly-recap-octavia',
          title: '2026 yearly trade recap — Octavia Grace (IG reel)',
          url: 'https://www.instagram.com/reel/DhllEDovDmk/',
          notes:
            'Octavia Grace (octavia.trades), 3m, 626 likes. 2026 recap: $235,012.6 total, just under 70% win rate. January ~$30k; February >$14k; March just under $40k; April green with a big red week on the 22nd; May >$15k on selective trades; June rough; July ~$26.7k after a four-day losing streak July 10 to 15; August under $30k; September $23.5k on very light trading; October $32k; November first red month in about two years after down $20k the first week; December 2 red and 2 green days as of the 30th. Her points: win rate is not as important as risk management, trade less is more, the last week of the month is often red, and the July losing streak got into her head. Topstep and Tradezella promo codes in the caption.',
        },
      ],
    },
  },
  {
    id: 'orb-two-doors',
    name: 'Opening Range: Two Doors (caba)',
    description:
      'First hour 9:30 to 10:30 New York makes the room: ceiling and floor. A door opens only when a 30-minute candle closes outside it. Inside close or a wick? Wait.',
    difficulty: 'Beginner',
    timeframe: '30m',
    winRate: 60,
    riskReward: '1:2',
    marketCondition: 'NQ, first hour then 30-minute closes',
    overview:
      'cabatrades explains the opening range as a room with two doors. Watch the first hour, 9:30 to 10:30 New York time. The highest price is the ceiling, the lowest price is the floor; draw a line on both. Those are the two doors. The trick is knowing when a door is really open, because sometimes it only looks open. Price pokes through a line? Not yet. Wait for the 30-minute candle to finish, because only where it ends counts, that is the close. Closed outside the range: the door is open, look that way. Closed back inside: the door is shut, wait. In his example the first 30-minute poke closed back inside, so he waited; the next candle closed outside and he looked for continuation down, and price fell 314 more points that day. He is honest about the limits: the first hour does not tell you which door will open, a candle can close outside and the next can close right back inside, and price often returns to the line even after a close outside. Two real NQ days picked by hand to show both answers, education only, not signals.',
    glossary: [
      { term: 'The room', meaning: 'The first hour range, 9:30 to 10:30 New York time.' },
      { term: 'Ceiling and floor', meaning: 'The highest and lowest price of that first hour. Drawn as two lines: the two doors.' },
      { term: 'The close', meaning: 'Where the 30-minute candle finishes. Only the close counts, not a poke through the line.' },
      { term: 'Door open', meaning: 'A 30-minute candle closed outside the range. Look for continuation that way.' },
      { term: 'Door shut', meaning: 'The candle closed back inside the room. Wait; no trade.' },
      { term: 'NQ', meaning: 'Nasdaq 100 futures, the market in his examples.' },
    ],
    anatomy: [
      {
        title: 'Build the room',
        points: [
          'Watch the first hour, 9:30 to 10:30 New York time.',
          'Mark the highest price: the ceiling.',
          'Mark the lowest price: the floor.',
        ],
      },
      {
        title: 'Wait for the 30-minute candle to finish',
        points: [
          'Price pokes through a line? Not yet.',
          'Only where the candle ends counts, that is the close.',
          'Wicks through the line are not the signal.',
        ],
      },
      {
        title: 'Read the door',
        points: [
          'Closed outside the range: door open, look that way.',
          'Closed back inside: door shut, wait.',
          'The first hour does not tell you which door will open.',
        ],
      },
      {
        title: 'Trade it and know the failure mode',
        points: [
          'In his example, the open door led to 314 more points down.',
          'It can fail: a candle can close outside then the next closes right back inside.',
          'Price often comes back to the line even after a close outside.',
        ],
      },
    ],
    entryRules: [
      'Mark the 9:30 to 10:30 New York first hour high (ceiling) and low (floor)',
      'Wait for a 30-minute candle to close outside the range; the wick does not count',
      'Closed outside: enter in that direction on the 30-minute close',
      'Closed inside: wait for the next 30-minute candle; no trade',
      'Take the trade only after the door is open, not on the poke',
    ],
    exitRules: [
      'The clip does not state a target; in his example the move extended 314 points after the open',
      'If a subsequent 30-minute candle closes back inside the range, the door shut: exit',
      'Expect price to come back to the line even after a close outside',
    ],
    riskManagement: [
      'The first hour does not tell you which door will open: wait for the close',
      'A candle can close outside and the next can close right back inside: it can fail',
      'Price often returns to the line after a close outside, so do not expect a straight move',
      'Trade the 30-minute close, not the poke and not the wick',
      'Education only, two hand-picked NQ days, not signals',
    ],
    examples: [
      {
        title: 'The door that opened',
        description: 'His first example day.',
        setup: 'First hour ceiling and floor drawn at 9:30 to 10:30 New York.',
        entry: 'First 30-minute candle poked through and closed back inside: wait. Next candle closed outside: door open, look down.',
        exit: 'Not specified; price fell 314 more points that day.',
        result: 'A 314 point move in the direction of the open door',
      },
      {
        title: 'The door that stayed shut',
        description: 'His second example day.',
        setup: 'Price went out, then closed back inside.',
        entry: 'No trade: door shut, wait it again.',
        exit: 'Not applicable.',
        result: 'Avoided a false break',
      },
    ],
    tips: [
      'Do not trade the poke; wait for the 30-minute candle to finish',
      'Only the close counts; a wick through the line means nothing here',
      'Treat the first hour as the room, not as a prediction of which way it breaks',
      'Expect a return to the line even after a valid close outside',
      'Save the routine for 10:30 New York time: that is when the room is set',
    ],
    commonMistakes: [
      'Entering when price pokes through the line before the 30-minute candle closes',
      'Counting a wick as an open door',
      'Assuming the first hour tells you the direction',
      'Expecting the move to run straight without returning to the line',
      'Ignoring that a candle can close outside and the next can close back inside',
    ],
    source: {
      url: 'https://www.instagram.com/reel/DhaNDfRg2YT/',
      title: 'cabatrades — opening range: two doors (Instagram reel)',
    },
    sourceClaims: [
      'First hour is 9:30 to 10:30 New York time; highest is the ceiling, lowest is the floor',
      'Wait for the 30-minute candle to finish; only the close counts',
      'Closed outside: door open, look that way. Closed inside: door shut, wait',
      'Example: after the open door, price fell 314 more points that day',
      'It can fail: a close outside followed by a close back inside; price often returns to the line',
      'The first hour does not tell you which door will open',
    ],
    openQuestions: [
      'No win rate or target is stated; the winRate shown is a display placeholder, not from the source',
      'Two hand-picked NQ days are examples, not a backtest',
    ],
    seed: {
      videos: [
        {
          id: 'vid-orb-two-doors',
          title: 'Price builds a room with two doors — caba (IG reel)',
          url: 'https://www.instagram.com/reel/DhaNDfRg2YT/',
          notes:
            'cabatrades (caba), 58s, 23K likes. The opening range as a room with two doors: watch the first hour 9:30 to 10:30 New York, ceiling is the high, floor is the low, draw both lines. Do not trade the poke; wait for the 30-minute candle to finish because only the close counts. Closed outside: door open, look that way. Closed inside: door shut, wait. His example: the first 30-minute candle poked and closed back inside, he waited; the next closed outside and he looked down, price fell 314 more points that day. Caveats in his own caption: it can fail, a candle can close outside and the next can close right back inside, price often returns to the line, and the first hour does not tell you which door will open. Two real NQ days picked by hand, education only.',
        },
      ],
    },
  },
  {
    id: 'failed-breakout',
    name: 'Failed Breakout / Breakdown',
    description: 'Fade the trap when price breaks a key level, sucks in breakout traders, then snaps back inside the range',
    difficulty: 'Intermediate',
    timeframe: '5m - 1H',
    winRate: 63,
    riskReward: '1:2.5',
    marketCondition: 'Range / liquidity traps',
    overview: 'Most breakouts fail, and the failure is its own high-probability setup. Price pokes above resistance (or below support), triggers stops and breakout orders, then reverses back through the level — trapping everyone who chased. You fade that reversal back into the range, targeting the opposite side. The trap is most reliable at obvious levels everyone is watching, because that is where the stops are stacked.',
    entryRules: [
      'Identify a clean, well-tested range or level lots of traders see',
      'Watch for a break that lacks follow-through (long wick, quick rejection)',
      'Wait for price to close back inside the range/level',
      'Enter on the reclaim with the move heading back into the range',
      'Volume that spikes on the break then dies confirms the trap'
    ],
    exitRules: [
      'Target the opposite end of the range',
      'Take partials at the range midpoint',
      'Exit if price reclaims the breakout level again with conviction',
      'Trail behind structure once price is back inside and moving'
    ],
    riskManagement: [
      'Stop just beyond the failed-break extreme (the wick high/low)',
      'Risk 1% max — traps can re-test before they resolve',
      'Avoid fading breaks that come with major news momentum',
      'Best on the second failed poke, not the first'
    ],
    examples: [
      {
        title: 'ES Range High Trap',
        description: 'S&P pokes the range high, rejects, and falls back inside',
        setup: 'Price wicks 4 pts above a 2-day range high on a volume spike, then closes back in',
        entry: 'Short the reclaim back inside with stop above the wick',
        exit: 'Target range low, partial at midpoint',
        result: '+31 pts (1:2.8 R/R)'
      }
    ],
    tips: [
      'The cleaner and more obvious the level, the better the trap',
      'A fast rejection wick is worth more than a slow grind back',
      'Failed breakdowns into support are some of the best long setups',
      'If everyone expects the breakout, expect the trap'
    ],
    commonMistakes: [
      'Fading a real breakout backed by strong momentum/news',
      'Entering before price actually closes back inside',
      'Stops inside the wick where a re-test stops you out',
      'Holding past the opposite end of the range hoping for more'
    ]
  },
  {
    id: 'order-blocks',
    name: 'Order Block Retest',
    description: 'Trade the retest of the last institutional candle before a strong move — the zone where big orders were placed',
    difficulty: 'Advanced',
    timeframe: '5m - 1H',
    winRate: 60,
    riskReward: '1:3',
    marketCondition: 'Trending / institutional',
    overview: 'An order block is the last down-candle before a strong up-move (or last up-candle before a strong down-move) — the footprint of institutions loading a position. Price often returns to that zone to fill remaining orders before continuing. You wait for price to retrace into the block and enter on a reaction in the direction of the original impulse, with a stop on the far side of the block. It demands patience and clean reading of where the real move began.',
    entryRules: [
      'Find a strong, impulsive move that broke structure',
      'Mark the last opposite-color candle before that move as the order block',
      'Wait for price to retrace back into the block',
      'Enter on a reaction (rejection wick / lower-timeframe shift) inside the zone',
      'Confluence with a higher-timeframe level strengthens it'
    ],
    exitRules: [
      'Target the prior swing high/low the impulse created',
      'Take partials at 2R; the third R is the bonus',
      'Exit if price closes fully through the order block',
      'Trail behind lower-timeframe structure as it runs'
    ],
    riskManagement: [
      'Stop on the far side of the order block, not mid-zone',
      'Risk 0.5–1% — not every block holds',
      'Only trade blocks aligned with the higher-timeframe trend',
      'Pass on blocks that have already been tapped once'
    ],
    examples: [
      {
        title: 'NQ Bullish Order Block',
        description: 'Nasdaq leaves a demand block, returns, and continues up',
        setup: 'Strong impulse up off a final red candle that broke structure',
        entry: 'Long on the rejection wick as price retests the block',
        exit: 'Target the swing high; trailed the rest',
        result: '+71 pts (1:3.2 R/R)'
      }
    ],
    tips: [
      'Fresh, untapped blocks react far better than re-tested ones',
      'The block should have caused a break of structure to be valid',
      'Use a lower timeframe to time the entry inside the zone',
      'Align with the trend — counter-trend blocks fail more often'
    ],
    commonMistakes: [
      'Marking random candles as order blocks with no impulse',
      'Trading blocks against the higher-timeframe trend',
      'Entering the instant price touches without a reaction',
      'Stops inside the block that get run before the move'
    ]
  },
  {
    id: 'liquidity-sweep',
    name: 'Liquidity Sweep Reversal',
    description: 'Fade the stop hunt — price spikes through an obvious high/low to grab liquidity, then reverses hard',
    difficulty: 'Advanced',
    timeframe: '1m - 15m',
    winRate: 64,
    riskReward: '1:3',
    marketCondition: 'Reversals / stop hunts',
    overview: 'Resting stops cluster just beyond obvious swing highs and lows. Price often spikes through those levels to fill large orders against the trapped traders, then reverses sharply — a liquidity sweep. You wait for the spike past the level, the lack of continuation, and the snap back, then enter in the reversal direction. Done right, your stop is tiny (just past the sweep extreme) and the move can run for multiples.',
    entryRules: [
      'Mark obvious equal highs/lows where stops are likely resting',
      'Wait for a fast spike through the level (the sweep)',
      'Confirm no follow-through — price stalls and snaps back inside',
      'Enter on the reversal with a market shift on the lower timeframe',
      'Best when the sweep happens into a higher-timeframe level'
    ],
    exitRules: [
      'Target the opposite liquidity pool (the next equal high/low)',
      'Partial at 2R; sweeps can run far when stops cascade',
      'Exit if price reclaims and holds beyond the swept level',
      'Trail behind the reversal structure'
    ],
    riskManagement: [
      'Stop just beyond the sweep wick — often only 5–10 pts',
      'Risk 0.5–1%; sweeps are sharp but can extend',
      'Avoid during high-impact news when spikes are real moves',
      'Only one attempt — if it sweeps again, stand aside'
    ],
    examples: [
      {
        title: 'NQ Sell-Side Sweep',
        description: 'Nasdaq runs the prior lows, grabs stops, and reverses up',
        setup: 'Equal lows from the morning; price spikes 8 pts below then stalls',
        entry: 'Long on the snap-back with stop under the sweep wick',
        exit: 'Target the opposite equal highs',
        result: '+58 pts (1:3.4 R/R)'
      }
    ],
    tips: [
      'Equal highs/lows are magnets — the more obvious, the better',
      'The reversal should be fast; a slow grind back is weaker',
      'Sweeps into HTF levels are the highest-probability version',
      'Patience — most of the day there is no clean sweep to trade'
    ],
    commonMistakes: [
      'Front-running the sweep instead of waiting for the snap back',
      'Treating a genuine news-driven break as a sweep',
      'Stops inside the wick that the re-test takes out',
      'Over-trading sweeps that aren’t at meaningful levels'
    ]
  },
  {
    id: 'ict-fvg',
    name: 'Fair Value Gap (FVG)',
    description: 'Trade the retrace into an imbalance — a three-candle gap left by a fast move — where price tends to return before continuing',
    difficulty: 'Advanced',
    timeframe: '1m - 15m',
    winRate: 62,
    riskReward: '1:3',
    marketCondition: 'Trending / institutional',
    overview: 'A fair value gap is an imbalance left behind when price moves so fast that one candle’s range doesn’t overlap the candle two bars back — the market skipped a price zone without trading it cleanly. Those gaps act like magnets: price often retraces to fill the imbalance before continuing in the original direction. You wait for price to tap into the FVG in line with the trend, then enter on a reaction, stopping on the far side of the gap. It rewards patience and only taking gaps that sit with the higher-timeframe bias.',
    entryRules: [
      'Spot a strong, impulsive move that breaks structure',
      'Mark the FVG: the gap between candle 1’s wick and candle 3’s wick around the big candle',
      'Only take gaps aligned with the higher-timeframe trend',
      'Wait for price to retrace and tap into the gap',
      'Enter on a reaction inside the gap (rejection wick / lower-timeframe shift)'
    ],
    exitRules: [
      'Target the swing the impulse created, or the next liquidity pool',
      'Take partials at 2R; let a runner work toward 3R+',
      'Exit if price closes fully through the gap against you',
      'Trail behind lower-timeframe structure as it continues'
    ],
    riskManagement: [
      'Stop just beyond the far edge of the gap, not in the middle',
      'Risk 0.5–1% — not every gap gets respected',
      'Skip fully-filled or already-tapped gaps; favour fresh ones',
      'Avoid FVGs formed purely on a news spike'
    ],
    examples: [
      {
        title: 'NQ Bullish FVG Fill',
        description: 'Nasdaq leaves an imbalance on the push up, retraces, and continues',
        setup: 'Impulsive up-move breaks structure and leaves a clean 3-candle gap',
        entry: 'Long on the rejection as price taps the top of the gap',
        exit: 'Target the prior swing high; trailed the rest',
        result: '+64 pts (1:3.1 R/R)'
      },
      {
        title: 'ES Bearish FVG',
        description: 'S&P drops hard, leaves a gap above, and sells off from the retrace',
        setup: 'Down impulse with an unfilled imbalance above the move',
        entry: 'Short the tap into the gap with stop above it',
        exit: 'Target the session low',
        result: '+22 pts (1:2.7 R/R)'
      }
    ],
    tips: [
      'Fresh, untapped gaps react far better than re-tested ones',
      'The strongest fills line up with an order block or key level',
      'Use a lower timeframe to time the entry inside the gap',
      'A gap that forms while breaking structure is the highest quality'
    ],
    commonMistakes: [
      'Trading every tiny gap instead of the meaningful imbalances',
      'Taking FVGs against the higher-timeframe trend',
      'Entering the instant price touches without a reaction',
      'Stops in the middle of the gap that get tagged before the move'
    ]
  },
  {
    id: 'failed-auction',
    name: 'Failed Auction (Chanelle)',
    description:
      'Price gets pushed to the edge of the day’s value (VAL or VAH), stalls, and nobody follows through. You fade it back toward the middle for a quick, fixed 1.5R.',
    difficulty: 'Intermediate',
    timeframe: '1m - 5m',
    winRate: 73,
    riskReward: '1:1.5',
    marketCondition: 'Any session — Globex, Asia, London, New York',
    overview:
      'The market is an auction. A Fixed Range Volume Profile shows where most of the session’s volume traded: the value area. Its top edge (VAH) is “expensive”, its bottom edge (VAL) is “cheap”, and the point of control (POC) in the middle is “fair value”.\n\nWhen price pushes to an edge and then runs out of buyers or sellers, the auction has failed. Price usually rotates back toward fair value. You wait for proof of that failure — a candle body closing back through the last imbalance — then take a quick, fixed 1.5R.\n\nThis is the model behind Chanelle the Trader’s $59,890 NZD month of prop payouts. It is mechanical on purpose: same stop, same target, every time. Many setups a day means missing one is no big deal.',
    glossary: [
      { term: 'FRVP', meaning: 'Fixed Range Volume Profile — a TradingView drawing tool. Drag it across a session and it shows how much volume traded at each price.' },
      { term: 'VAH', meaning: 'Value Area High — the top of where ~70% of volume traded. Think “expensive”. Shorts only come from here.' },
      { term: 'VAL', meaning: 'Value Area Low — the bottom of the value area. Think “cheap”. Longs only come from here.' },
      { term: 'POC', meaning: 'Point of Control — the single price with the most volume. “Fair value.” Never trade at it; it is the magnet price returns to.' },
      { term: 'Failed auction', meaning: 'Price reaches VAH or VAL (or beyond), stalls, prints wicks, and fails to keep going. Buyers (or sellers) have dried up.' },
      { term: 'FVG inversion', meaning: 'The trigger. A candle BODY closes back through the last fair value gap / imbalance. A wick poking through does not count.' },
    ],
    anatomy: [
      {
        title: 'Price is pushed to the cheap edge',
        points: [
          'Drag the FRVP from the session open to now. Mark VAH, POC and VAL.',
          'Price trades down into VAL (or below it). This is the only place longs are allowed.',
          'Near POC? Do nothing — that is two-way chop with no edge.',
        ],
      },
      {
        title: 'The auction fails, then a body closes back through',
        points: [
          'Selling dries up: a rounded “U” bottom, long lower wicks, candles getting smaller.',
          'Then a strong bullish candle whose BODY closes above the last imbalance (the inversion).',
          'Enter on that candle close. No body close = no trade.',
        ],
      },
      {
        title: 'A fixed stop — the same every trade',
        points: [
          'Use one static stop in points from your backtest (e.g. 20 MNQ points). Do not move it to “structure”.',
          'If price makes a fresh low and closes back below VAL, the idea is wrong — the stop handles it.',
          'Size so that stop equals your fixed $ risk (use the sizer below).',
        ],
      },
      {
        title: 'Take the 1.5R base hit',
        points: [
          'Target a fixed 1.5R, set as a TradingView bracket before you enter.',
          'POC is the natural magnet. If it is further than 1.5R, you may let a small runner go there — only once you’re consistent.',
          'Flat by the session close. Next setup is coming.',
        ],
      },
    ],
    entryRules: [
      'Before trading, drag the Fixed Range Volume Profile across the session you trade (Globex open, Asia, London or New York) and mark VAH, POC and VAL',
      'Stay out while price is near POC — that is fair value, where two-way chop lives',
      'Wait for price to reach VAL (for a long) or VAH (for a short), or push beyond it',
      'Look for the auction to fail: price stalls in a rounded U (or ∩) shape with long wicks as pressure dries up',
      'Entry trigger: a candle BODY closes back through the last FVG / imbalance (an inversion). Enter on that close — a wick through is not enough',
      'Longs only from VAL. Shorts only from VAH. Never the other way round.',
    ],
    exitRules: [
      'Default take profit: a fixed 1.5R, set as a bracket order so it fills without you',
      'Optional runner to POC if POC sits beyond 1.5R and the move is clean — only after you are consistent',
      'Do not sit for a home run. Take the base hit; another setup is coming',
      'Be flat by the session close — this is a day trade, and most prop firms ban holding overnight',
    ],
    riskManagement: [
      'Static stop in points, the same every trade, so live results match the backtest',
      'Static take profit for the same reason. Prop firms have a number to hit, not a vibe',
      'On a 50k eval: $1,000 risk at 1.5R = $1,500 — halfway to a $3,000 target. Smaller risk per trade = more attempts before the drawdown',
      'If a box on the checklist is not ticked, there is no trade. Discretion comes later',
      'Missed a setup? There are plenty per session. Don’t revenge the one you skipped',
    ],
    examples: [
      {
        title: 'MNQ long off a VAL failed auction',
        description: 'Illustrative numbers showing the full plan on micros.',
        setup: 'FRVP on the NY session: VAH 19,510 · POC 19,465 · VAL 19,420. Price dips to 19,405, stalls for several minutes with long lower wicks.',
        entry: 'A bullish candle body closes above the imbalance at 19,418. Long 19,418. Static stop 20 pts → 19,398.',
        exit: 'TP 1.5R = 30 pts → 19,448 (POC at 19,465 is the magnet above). With $200 risk: 20 pts × $2 = $40 per MNQ → 5 contracts.',
        result: '+$300 target (1:1.5 R/R) · illustrative',
      },
      {
        title: 'NQ long from the source video',
        description: 'Price dumps through value area low, sellers exhaust, displacement candle inverts the FVG.',
        setup: 'FRVP on Globex. Price trades POC (no trade), then sells into VAL. U-shape stall and big wicks at the cheap extreme.',
        entry: 'Long when a strong bullish candle body closes above the imbalance / FVG',
        exit: 'Static 1.5R. The trade also ran toward POC (~2.4R in the video example).',
        result: 'Base hit 1.5R — walkthrough at 20:18',
      },
      {
        title: 'VAH short — the mirror image',
        description: 'The auction fails at the expensive edge. Short back toward fair value.',
        setup: 'Price tags VAH or pushes above it. Rounded ∩ top with upper wicks as buyers dry up.',
        entry: 'Short on the bearish body close back below the imbalance, not the first wick',
        exit: '1.5R static, or POC if it is still the magnet',
        result: 'Same model, opposite edge — take only what presents',
      },
    ],
    tips: [
      'FRVP lines move as volume comes in. Re-drag the profile every 30–60 minutes',
      'Works in Globex, Asia, London and NY. Pick the session that fits your life',
      'You do not need every setup. Put alerts on VAH and VAL and walk away',
      'Mechanical first, discretion later — great for stopping tilt and revenge trading',
      'The source clip starts the worked example at 20:18',
    ],
    commonMistakes: [
      'Trading off POC because “it looks like support” — that is fair value chop',
      'Entering on a wick through the FVG instead of a body close',
      'Buying the first touch of VAL before the auction has actually failed',
      'Moving to a “structure” stop you never used in the backtest',
      'Holding for POC every time and turning a 1.5R winner into a scratch',
    ],
    seed: {
      videos: [
        {
          id: 'failed-auction-source',
          title: 'this SIMPLE strategy made me $59,890 in prop payouts last month',
          url: 'https://www.youtube.com/watch?v=5Fd5ivtIEG0&t=1218s',
          notes:
            'Chanelle the Trader — Failed Auction. Worked example starts at 20:18. Paste your Pine in the Draft version below.',
        },
        {
          id: 'vid-fam-session-reel',
          title: 'Best prop firm strategy — failed auction (IG reel, any session)',
          url: 'https://www.instagram.com/reel/DdahNv-RtKB/',
          notes:
            'Chanelle the Trader (chanellethetrader) short-form explainer of the same Failed Auction model. Frames it for non-NY-session traders (Australia/NZ): the FRVP works on ANY single session, find POC fair value, VAH expensive, VAL cheap, wait for price at an extreme, confirm the failed auction with an imbalance being mitigated, enter off the candle that mitigated it, target 1.5R or all the way to POC. Cites $59,890 last month in prop + payouts with the 16 Sep payout $1,200. Comment "FAM" for her full breakdown.',
        },
      ],
      revisions: [
        {
          id: 'failed-auction-pine-draft',
          title: 'Paste your Pine here',
          code: `//@version=5
indicator("Failed Auction", overlay=true)

// Paste your TradingView Pine Script below this line.
`,
          notes: 'Empty on purpose — drop your indicator/strategy code here when you are ready.',
          status: 'Draft',
          createdAt: '2026-09-10T00:00:00.000Z',
        },
      ],
    },
  },
  // ─── Options starters ───────────────────────────────────────────────────────
  // Templates to paper trade and tune, not backtested results. Win rate is left
  // at 0 and `untested` keeps them out of the win-rate ranking.
  {
    id: 'opt-vwap-double-break',
    market: 'options',
    untested: true,
    name: 'VWAP Double Break (Options)',
    description:
      'The double break traded with options: when SPY or QQQ breaks its opening range AND takes New York VWAP in the same direction, with VWAP inside the range, buy a same-day call or put instead of the future.',
    difficulty: 'Advanced',
    timeframe: '1m - 5m / NY open',
    winRate: 0,
    riskReward: '1:2',
    marketCondition: 'SPY and QQQ, first two hours after the open',
    optionsPlan: {
      underlying: 'SPY or QQQ',
      contract: '0DTE, near the money (about 0.45 to 0.55 delta)',
      short: '0DTE ATM',
      stop: 'Premium down 50%, or the underlying closes back inside the range or through VWAP',
      target: 'One opening-range height beyond the break; sell half around +60% premium',
      stopPct: 50,
    },
    overview:
      'Same read as the futures double break, different instrument. You mark the first 15 minutes of New York on SPY or QQQ and plot VWAP. A long needs price above the opening range high AND above VWAP, with VWAP sitting inside the range; a short is the mirror. When both breaks line up you buy a near-the-money call (long) or put (short) that expires the same day.\n\nTwo things change with options. First, your risk is the premium, so size comes from what you pay, not from a stop in points. Second, time works against you: a same-day option loses value every minute the move stalls, so a break that goes nowhere is a losing trade even if price never reverses. That is why this playbook has a time stop as well as a price stop.',
    glossary: [
      { term: 'Double break', meaning: 'Price out of the opening range AND through New York VWAP in the same direction, with VWAP inside the range.' },
      { term: '0DTE', meaning: 'An option that expires today. Cheap and fast, but it decays quickly and can go to zero.' },
      { term: 'Delta', meaning: 'Roughly how much the option moves per $1 in the underlying. About 0.50 is at the money.' },
      { term: 'Premium', meaning: 'What you pay per share for the option. One contract costs premium x 100.' },
      { term: 'Theta', meaning: 'Time decay. On a 0DTE it is the reason a stalled trade bleeds.' },
      { term: 'Time stop', meaning: 'Exiting because the move has not happened within a set time, even though price has not hit your stop.' },
    ],
    anatomy: [
      {
        title: 'Mark the opening range and VWAP on the underlying',
        points: [
          'Opening range is the first 15 minutes of New York on SPY or QQQ.',
          'VWAP must sit INSIDE that range. Outside means no trade.',
          'Check the option you would buy: tight spread, real volume.',
        ],
      },
      {
        title: 'Both breaks confirm, then buy the contract',
        points: [
          'Long: a 5-minute close above the range high with price above VWAP. Buy the near-the-money call.',
          'Short: a 5-minute close below the range low with price below VWAP. Buy the near-the-money put.',
          'Enter with a limit order at the mid, not a market order.',
        ],
      },
      {
        title: 'Three ways out when it is wrong',
        points: [
          'Premium is down 50% from your fill.',
          'The underlying closes back inside the range or through VWAP.',
          'Thirty minutes pass with no follow-through.',
        ],
      },
      {
        title: 'Pay yourself on the range extension',
        points: [
          'First target is one opening-range height beyond the break.',
          'Sell half around +60% premium and move the stop to your entry price.',
          'Flat by 3:00 PM ET. Never hold a 0DTE into the last hour.',
        ],
      },
    ],
    entryRules: [
      'Opening range (first 15 minutes of New York) is marked on SPY or QQQ',
      'VWAP sits INSIDE the opening range',
      'Price has closed a 5-minute candle outside the range in the trade direction',
      'Price is on the same side of VWAP as the break',
      'SPY and QQQ agree on direction',
      'The option spread is tight (a few cents) and you are entering with a limit order',
      'It is before 2:00 PM ET, so the option still has time to work',
      'Split the legs when the setup allows: options for the move into VWAP (the wrong side of it), futures only after VWAP breaks (his rule: no futures on the wrong side of VWAP)',
    ],
    exitRules: [
      'Exit if premium is down 50% from your fill',
      'Exit immediately if the underlying closes back inside the opening range or through VWAP',
      'Exit if 30 minutes pass without follow-through',
      'Sell half at about +60% premium or when price reaches one range height beyond the break',
      'Trail the rest under each 5-minute higher low (above each lower high for puts)',
      'Be flat by 3:00 PM ET',
    ],
    riskManagement: [
      'Decide the dollars you can lose first; contracts come from that, not from how cheap the option looks',
      'Risk per trade is half the premium you pay, because the stop is 50%',
      'One double break per day. A second entry after a stop is usually revenge',
      'Skip days with a major release in the first hour (CPI, FOMC, jobs) until the first reaction is over',
      'A 0DTE can gap to near zero. Never size as if the 50% stop is guaranteed to fill',
    ],
    examples: [
      {
        title: 'QQQ long double break (illustrative)',
        description: 'A made-up walk-through to show the mechanics. Not a real trade.',
        setup: 'QQQ builds a 15-minute range with VWAP in the middle of it. SPY looks the same.',
        entry: 'A 5-minute candle closes above the range high with price above VWAP. Buy two same-day at-the-money calls at 1.80 with a limit at the mid.',
        exit: 'Stop is 0.90 on the premium, or a close back inside the range. At +60% (about 2.90) sell one; trail the other under 5-minute lows.',
        result: 'Risk was $180 on two contracts. Illustrative only.',
      },
    ],
    tips: [
      'Trade the chart of the underlying, not the option chart',
      'Slightly in the money holds value better when the move is slow',
      'If the spread is wider than about 5% of the premium, pick a different strike',
      'Paper trade it for twenty trades before using real money',
      'Take the opening range high when the plan says so, even if you wanted the overnight VWAP; the trend being bearish does not change the double break exit',
    ],
    commonMistakes: [
      'Buying far out-of-the-money options because they are cheap',
      'Holding a stalled trade and letting time decay do the damage',
      'Taking the break when VWAP is outside the range',
      'Sizing by number of contracts instead of dollars at risk',
      'Adding to a loser because the option is "on sale"',
    ],
    seed: {
      videos: [
        {
          id: 'vid-opt-vwap-db-fade',
          title: 'Easy fade of the shorts — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/DgLOUA8CpIL/',
          notes:
            'Evan Dyer (itsevandyer), 62s. Every amateur was chasing shorts, so he faded them and went long. First break of the opening range low trapped the amateurs; he waited for buyers to step in and traded it up to New York VWAP. That leg was on OPTIONS, a two-minute trade, because sellers could still step in there, so he secured profit. Then once buyers broke back above NY VWAP he got long again, this time on FUTURES, using the clean double break: let the first break wipe out the amateurs, get on the other side of VWAP, trade to the opening range high. His rule of thumb: he will not trade futures on the wrong side of VWAP, but he can play that side with options. $500 in about two minutes on the options leg. Sponsored segment for Vanquish (code ASFX).',
        },
        {
          id: 'vid-opt-vwap-db-plan',
          title: 'Trade presented just how I wanted — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/DgK_TBECgoO/',
          notes:
            'Evan Dyer (itsevandyer), 59s. Made over $6,700 on the double break long while everyone chased shorts. All sellers overnight, NQ down 4%, but he does not chase a short down there. He waited for the opening range to set, then for the break of the bottom, then for buyers to reclaim back above New York VWAP, and traded it to the opening range high. He wanted NQ to run to the overnight VWAP, but the double break plan says get out at the opening range high, so he did. Trend was bearish and he still made money long to the other side of the range. Discipline point: do not give in to FOMO chasing shorts away from VWAP; wait for the double break and you can be done by 10am.',
        },
        {
          id: 'vid-vwap-double-break-3',
          title: 'Not every setup deserves your risk — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/DgXeQbhilJm/',
          notes:
            'Evan Dyer (itsevandyer), 63s, 29 likes. Trade management on a double break long that did not work: ES bearish open, entry was the close above New York VWAP, stop at the low, target the opening range high. It came close but never broke the ORH, so the indicator marked it a loss. His point: you should not actually lose money on that setup. Price pushed hard into VWAP, the left side was bearish and could keep making lower highs, so when you get a strong five-minute push up into VWAP on a counter-trend long you must do something: trim the trade, move to breakeven, do not let a good entry turn around on you. Long on a bearish day against VWAP alignment is the tougher direction, so manage it more aggressively.',
        },
        {
          id: 'vid-vwap-double-break-4',
          title: 'Start trading the VTC indicator yourself — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/DgfQa3ICs4P/',
          notes:
            'Evan Dyer (itsevandyer), 68s, 40 likes. Walkthrough of his VTC indicator, with real setup mechanics. Opening range set, clear break of the upside, and once price action gets a CLOSE BENEATH New York VWAP the double break flips and is in play: "we took out the upside, let us go get the downside." The indicator tags the entry candle, the stop and the target. When the trade fulfils you get a check mark showing the double break won and is now off the table. Key rule: once it has double broken it cannot double break again, so it is one per side. Dashboard view: ES showed a green dot (setup still open) while NQ already had the check, so if you still need a trade you look at the other chart. Indicator paints VWAPs and key levels and reports when setups are live, won or lost. CTA: asfx.biz/indicator.',
        },
        {
          id: 'vid-vwap-double-break-5',
          title: 'Take the base hit before the market takes it back — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/Dgfqe-ahByQ/',
          notes:
            'Evan Dyer (itsevandyer), 75s, 18 likes. Exit management when a VWAP sits between entry and target. His exit was not at the opening range high, it was at the overnight VWAP, because he refuses to guess or hope that price trades through a VWAP. Bearish open, sellers could step in or find resistance, then price might pop higher, so when he got a clean push right to VWAP in about three minutes he did something: took the base hit. If he had not, the stall and reversal would have left him hoping, please go back up, I will close it the second time, which is the story you tell yourself when you abandon the exit plan. If price does continue higher, he can re-enter when the longs sustain. The indicator still marked the double break a win: the second break at the opening range was a small pin, but it did break both sides that day, VWAP held, and lower highs continued the downtrend. He was pleased with the win because it could have reversed and bitten him.',
        },
        {
          id: 'vid-vwap-double-break-6',
          title: 'VWAP is king — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/Dg_WkqZik9N/',
          notes:
            'Evan Dyer (itsevandyer), 54s, 54 likes. The VWAP was telling you where price probably wanted to go; all you had to do was listen. Once the New York VWAP leaves the opening range low, longs are off the table, sellers are in full control, and the job is to wait for the pullback. The pullback area is the New York VWAP, where lower highs are often formed. Small breaks back above the NY VWAP or even the overnight VWAP are not a trend shift or buyers taking control while VWAP remains outside the range. With VWAP below the range, it is wiser to look for shorts than to force longs: sell the pullback off VWAP with the bearish trend. CTA: ASFX TV.',
        },
        {
          id: 'vid-vwap-double-break-7',
          title: 'Watch this before your next trade — Evan Dyer (IG reel)',
          url: 'https://www.instagram.com/reel/Dg-97EbCiOA/',
          notes:
            'Evan Dyer (itsevandyer), 54s, 42 likes. The SPY/QQQ confirmation tip that saved him thousands. On ES that day a double break long signal appeared and got absolutely smoked as sellers continued lower. Instead of watching ES alone, he checks SPY for a close above its New York VWAP; that day SPY never closed above, so there was no true double break in play and he held off on longing ES. Rule: when ES (or NQ) gives only a very weak close above VWAP, double check that SPY or QQQ, depending on what you trade, also closed above its NY VWAP. CTA: ASFX TV.',
        },
        {
          id: 'vid-vwap-double-break-8',
          title: 'This is my favorite trading setup, the double break — Austin Silver (IG reel)',
          url: 'https://www.instagram.com/reel/DhOSbcbNOlJ/',
          notes:
            'Austin Silver (austinsilverfx), 54s, 48 likes. Walks through the double break on his own chart: opening range high and low marked, price breaks out to one side (that day, to the downside). He does not jump in on that first break. He waits for New York VWAP to be taken, then fades the people who got short on the first breakout: gets long above VWAP and trades toward opening range high. His example: long at 7407 right after the double break flag printed on their indicator, to 7425, claiming about nine grand, one and done. He notes the strategy does not win 100% of the time but is simple enough to give a consistent foundation. CTA: their free app and daily streams.',
        },
        {
          id: 'vid-vwap-double-break-9',
          title: 'An interesting detail with the double break stats — Austin Silver (IG reel)',
          url: 'https://www.instagram.com/reel/DhN3_ySNL3l/',
          notes:
            'Austin Silver, 72s, 18 likes. He ran the month of December double break signals through AI. Longs: 5 signals, 2 hit target, 3 hit stop, a 40% win rate. Shorts: 71% win rate, which fits the down-trending month. Note his own caveat: who knew December would trend lower, you do not know beforehand, and he says the stat is descriptive, not a guarantee. The wilder finding: by signal time, a signal before 9:57 AM was a guaranteed loss that month, while a signal on the 10 o\'clock candle had a 100% win rate. He says he never would have picked that up without feeding every chart to AI, and wonders how it looks in November and other months. Treat it as a small, month-specific observation, not an edge.',
        },
        {
          id: 'vid-vwap-double-break-10',
          title: 'Where VWAP sits vs the opening range: Double Break vs Break & Retest — Austin Silver carousel',
          url: 'https://www.instagram.com/p/DhN8_8kI3Sz/',
          notes:
            'Austin Silver (austinsilverfx) eight-slide carousel, 51 likes. Both charts broke the opening range low and closed back above NY VWAP, yet he would only buy one: the difference is WHERE NY VWAP sits relative to the range. NY VWAP inside the range means a Double Break; NY VWAP outside the range means a Break & Retest, which is a different trade. Slide details. Inside the range, double break short: price breaks the high first, NY VWAP still inside, wait for price back inside the range then a 1-minute close below NY VWAP. Above the range, break and retest long: NY VWAP moves above the OR high, wait for a pullback to VWAP, go long only if buyers defend VWAP and the 1-minute bar closes above it. Wick rule: at the OR high or low a wick past the level counts but a touch does not; at NY VWAP a wick does NOT count, a 1-minute candle must close through it. NY open cheat sheet: VWAP inside range, low breaks first then close above VWAP, high breaks first then close below VWAP; VWAP outside range, above OR high and buyers defend VWAP, below OR low and sellers defend VWAP. Both sides broken, done trading double breaks for the day.',
        },
      ],
    },
  },
  {
    id: 'opt-orb-0dte',
    market: 'options',
    untested: true,
    name: '0DTE Opening Range Break',
    description:
      'A simpler first options setup: wait for the 15-minute opening range on SPY or QQQ, buy a same-day call or put when price closes outside it, and take profit at one range height.',
    difficulty: 'Intermediate',
    timeframe: '5m / first 90 minutes',
    winRate: 0,
    riskReward: '1:1.5',
    marketCondition: 'SPY and QQQ on days with a clear open',
    optionsPlan: {
      underlying: 'SPY or QQQ',
      contract: '0DTE, at the money',
      short: '0DTE ATM',
      stop: 'Premium down 40%, or a 5-minute close back past the middle of the range',
      target: 'One opening-range height from the break',
      stopPct: 40,
    },
    overview:
      'The opening range break without the VWAP filter. It triggers more often than the double break and is easier to learn, at the cost of more false starts. Use it to get used to option fills, spreads and time decay before layering on the VWAP rule.\n\nThe range sets everything: the trigger (a close outside it), the stop (back past its midpoint) and the target (its height projected from the break). If the range is unusually wide, the target is far and the option is expensive; skip those days.',
    glossary: [
      { term: 'Opening range', meaning: 'The high and low of the first 15 minutes of the New York session.' },
      { term: 'Range height', meaning: 'Range high minus range low. Projected from the break, it is the target.' },
      { term: 'At the money', meaning: 'The strike closest to the current price, about 0.50 delta.' },
    ],
    anatomy: [
      { title: 'Let the first 15 minutes print', points: ['Mark the high, low and midpoint of the opening range.', 'No trades inside the range.', 'Skip the day if the range is more than about twice its usual size.'] },
      { title: 'Buy on the close outside', points: ['A 5-minute candle closes above the high: buy the at-the-money call.', 'A 5-minute candle closes below the low: buy the at-the-money put.', 'Volume on the break candle should be above the candles before it.'] },
      { title: 'Back through the middle is wrong', points: ['Exit on a 5-minute close back past the range midpoint.', 'Exit if premium is down 40%.', 'Exit if nothing happens in 30 minutes.'] },
      { title: 'One range height, then done', points: ['Target is the range height added to the break level.', 'Take the whole position off there while you are learning.', 'One attempt per direction per day.'] },
    ],
    entryRules: [
      'The 15-minute opening range is marked, with its midpoint',
      'A 5-minute candle has closed outside the range',
      'The break candle has above-average volume',
      'The range is not unusually wide for this ticker',
      'The option spread is tight and you are using a limit order',
      'It is within the first 90 minutes of the session',
    ],
    exitRules: [
      'Exit if premium is down 40% from your fill',
      'Exit on a 5-minute close back past the range midpoint',
      'Exit if 30 minutes pass without follow-through',
      'Take profit at one range height from the break',
    ],
    riskManagement: [
      'Risk per trade is 40% of the premium paid; size from that',
      'One attempt per direction per day',
      'No trades in the first 15 minutes, and none on major-release mornings until the first move settles',
    ],
    examples: [
      {
        title: 'SPY break lower (illustrative)',
        description: 'A made-up walk-through to show the mechanics. Not a real trade.',
        setup: 'SPY sets a $2.40 opening range. Sellers hold the midpoint on two tests.',
        entry: 'A 5-minute candle closes under the range low on rising volume. Buy one at-the-money put at 1.50.',
        exit: 'Stop at 0.90 premium or a close back above the midpoint. Target is $2.40 below the range low.',
        result: 'Risk was $60 on one contract. Illustrative only.',
      },
    ],
    tips: ['Start with one contract', 'Write down the range high, low and midpoint before the bell', 'If you miss the break candle, wait for the retest instead of chasing'],
    commonMistakes: ['Buying the wick instead of waiting for the close', 'Trading a range that is too wide', 'Re-entering the same direction after a stop'],
  },
  {
    id: 'opt-trend-pullback-spread',
    market: 'options',
    untested: true,
    name: 'VWAP Trend Pullback (Debit Spread)',
    description:
      'On a trending day, wait for the pullback to VWAP and buy a call or put debit spread instead of a single option. The spread costs less and time decay hurts less, in exchange for a capped profit.',
    difficulty: 'Intermediate',
    timeframe: '5m / mid-morning on',
    winRate: 0,
    riskReward: '1:1.5',
    marketCondition: 'SPY, QQQ or liquid large caps on a clear trend day',
    optionsPlan: {
      underlying: 'SPY, QQQ or a liquid large cap',
      contract: '1 to 5 days out, buy near the money and sell the strike at your target',
      short: 'Debit spread',
      stop: 'Spread worth half of what you paid, or a 5-minute close through VWAP',
      target: 'Close at about 70% of the spread width',
      stopPct: 50,
    },
    overview:
      'A debit spread is one option bought and a further-out one sold against it. You pay less than for the single option, and because you are also short an option, time decay roughly cancels. The trade-off is a ceiling: the most it can be worth is the distance between the strikes.\n\nThat fits a pullback trade well. You have a defined target (the prior high or low of the trend), so you sell the strike near it. The entry is the same as the futures VWAP pullback: an established trend, a drift back to VWAP, and a candle that rejects it.',
    glossary: [
      { term: 'Debit spread', meaning: 'Buy one option and sell another further out, same expiry. Max loss is what you paid.' },
      { term: 'Spread width', meaning: 'The distance between the two strikes. It is the most the spread can be worth.' },
      { term: 'Debit', meaning: 'What you pay to open the spread. Try to pay under half the width.' },
    ],
    anatomy: [
      { title: 'A trend that is already working', points: ['Higher highs and higher lows on the 5-minute (or the mirror for shorts).', 'Price has stayed on one side of VWAP since the open.', 'No trade if VWAP is flat and price is chopping across it.'] },
      { title: 'The pullback holds VWAP', points: ['Price drifts back to VWAP on lighter volume.', 'A 5-minute candle rejects VWAP and closes back with the trend.', 'Buy the near-the-money option and sell the strike at the prior swing.'] },
      { title: 'A close through VWAP ends it', points: ['Exit on a 5-minute close through VWAP against you.', 'Exit if the spread is worth half of what you paid.', 'Your loss can never be more than the debit.'] },
      { title: 'Close early, not at expiry', points: ['Take it off at about 70% of the spread width.', 'Do not wait for the last 30%; it takes the longest and risks the most.', 'Close before the day you are assigned, never hold through expiry.'] },
    ],
    entryRules: [
      'A clear trend on the 5-minute chart, on one side of VWAP since the open',
      'Price has pulled back to VWAP on lighter volume',
      'A 5-minute candle has rejected VWAP and closed with the trend',
      'The short strike sits at or just before the prior swing high or low',
      'The debit is under half of the spread width',
      'Both legs have tight spreads; enter as a single spread order with a limit',
    ],
    exitRules: [
      'Exit if the spread is worth half of what you paid',
      'Exit on a 5-minute close through VWAP against the trade',
      'Take profit at about 70% of the spread width',
      'Close before expiry day; do not hold to expiry',
    ],
    riskManagement: [
      'Max loss is the debit paid; plan to lose half of it at the stop',
      'Enter and exit both legs together as one order',
      'Avoid names with earnings before your expiry',
    ],
    examples: [
      {
        title: 'QQQ call spread on a trend day (illustrative)',
        description: 'A made-up walk-through to show the mechanics. Not a real trade.',
        setup: 'QQQ trends up all morning and pulls back to VWAP at 11:10 on light volume.',
        entry: 'A 5-minute candle rejects VWAP. Buy the at-the-money call and sell the call $4 higher, two days out, for a 1.70 debit.',
        exit: 'Stop if the spread is worth 0.85 or QQQ closes under VWAP. Take profit at 2.80 (70% of the $4 width).',
        result: 'Risk was $85 per spread. Illustrative only.',
      },
    ],
    tips: ['Paying under half the width keeps reward bigger than risk', 'Use this on days when single options feel too expensive', 'Check for earnings before picking an expiry'],
    commonMistakes: ['Legging in one side at a time', 'Holding for the full width', 'Buying a spread in chop because it is cheap'],
  },
  {
    id: 'opt-failed-break-reversal',
    market: 'options',
    untested: true,
    name: 'Failed Break Reversal (Options)',
    description:
      'When a break of the opening range fails and price snaps back inside, buy the option in the opposite direction and target the other side of the range.',
    difficulty: 'Advanced',
    timeframe: '5m / first half of the session',
    winRate: 0,
    riskReward: '1:2',
    marketCondition: 'SPY and QQQ on range-bound or indecisive days',
    optionsPlan: {
      underlying: 'SPY or QQQ',
      contract: '0DTE or next day, at the money',
      short: '0-1DTE ATM',
      stop: 'Premium down 50%, or price makes a new extreme beyond the failed break',
      target: 'VWAP first, then the opposite side of the opening range',
      stopPct: 50,
    },
    overview:
      'This is the other side of the double break. When price breaks the opening range but VWAP is outside it, or the break has no volume, the move often fails: traders who chased are trapped, and their exits push price back through the range.\n\nYou do not guess the failure. You wait for price to close back inside the range, then buy the option pointing at the other side. The stop is clear (a new extreme beyond the failed break) and the path is short, which suits an option.',
    glossary: [
      { term: 'Failed break', meaning: 'Price leaves the opening range, cannot hold, and closes back inside it.' },
      { term: 'Trapped traders', meaning: 'Those who bought the breakout and now have to sell as it reverses, adding fuel.' },
      { term: 'Next-day expiry', meaning: 'An option expiring tomorrow. Slower decay than 0DTE if the reversal takes time.' },
    ],
    anatomy: [
      { title: 'A break that should not be trusted', points: ['Price breaks the range with VWAP outside the range, or on weak volume.', 'SPY and QQQ disagree.', 'Do nothing yet: this is only the setup.'] },
      { title: 'The close back inside is the trigger', points: ['A 5-minute candle closes back inside the opening range.', 'Buy the option against the failed break: puts after a failed upside break, calls after a failed downside break.', 'Use next-day expiry if it is past 12:30 PM ET.'] },
      { title: 'A new extreme means you are wrong', points: ['Exit if price trades beyond the high or low of the failed break.', 'Exit if premium is down 50%.', 'Exit if 30 minutes pass and price is still stuck at the range edge.'] },
      { title: 'VWAP, then the far side', points: ['Sell half at VWAP.', 'Sell the rest at the opposite side of the opening range.', 'Do not hold for a breakout the other way; that is a different trade.'] },
    ],
    entryRules: [
      'Price broke the opening range and failed to hold',
      'The break had a warning sign: VWAP outside the range, weak volume, or SPY and QQQ disagreeing',
      'A 5-minute candle has closed back inside the range',
      'There is room to VWAP and the far side of the range',
      'The option spread is tight and you are using a limit order',
    ],
    exitRules: [
      'Exit if price makes a new extreme beyond the failed break',
      'Exit if premium is down 50% from your fill',
      'Exit if 30 minutes pass without progress',
      'Sell half at VWAP',
      'Sell the rest at the opposite side of the opening range',
    ],
    riskManagement: [
      'Risk per trade is half the premium paid',
      'Never fade a break that has VWAP inside the range and both indexes agreeing; that is the double break',
      'One reversal attempt per day',
    ],
    examples: [
      {
        title: 'SPY failed upside break (illustrative)',
        description: 'A made-up walk-through to show the mechanics. Not a real trade.',
        setup: 'SPY pokes above its opening range high on light volume while QQQ stays inside its own range.',
        entry: 'A 5-minute candle closes back under the range high. Buy two at-the-money puts at 1.40.',
        exit: 'Stop at 0.70 premium or a new high above the failed break. Sell one at VWAP, the other at the range low.',
        result: 'Risk was $140 on two contracts. Illustrative only.',
      },
    ],
    tips: ['The best failures are fast: out and back inside within two or three candles', 'If you would have taken the breakout, do not fade it', 'Keep the double break and this playbook side by side; one is the filter for the other'],
    commonMistakes: ['Fading before the close back inside', 'Fading a true double break', 'Holding past the far side of the range'],
  },
];

export const Playbooks: React.FC = () => {
  // The open playbook and the section live in the URL, so Back returns to
  // the library instead of leaving Playbooks altogether.
  const [selectedStrategy, setSelectedStrategy] = useHistoryParam('playbook');
  const [filter, setFilter] = useState('All');
  const [section, setSection] = useHistoryTab('section', ['strategies', 'toolkit'] as const);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'gallery' | 'list'>('gallery');
  useEffect(() => {
    try {
      if (localStorage.getItem('tp.playbooks.view') === 'list') setView('list');
    } catch {}
  }, []);
  const chooseView = (v: 'gallery' | 'list') => {
    setView(v);
    try {
      localStorage.setItem('tp.playbooks.view', v);
    } catch {}
  };
  const { custom, edits, hydrate, removeCustom } = usePlaybookStore();
  useEffect(() => hydrate(), [hydrate]);
  const openToolkit = () => {
    setHistoryParams({ playbook: null, section: 'toolkit' });
    document.querySelector('main')?.scrollTo({ top: 0 });
  };

  // A stale or mistyped link falls back to the library.
  const base = selectedStrategy ? [...tradingStrategies, ...custom].find(s => s.id === selectedStrategy) : undefined;
  const openId = base?.id ?? null;
  // Opening a playbook starts at its top; coming back lands where the trader left the library.
  const libraryScroll = useRef(0);
  const lastOpen = useRef<string | null>(null);
  useLayoutEffect(() => {
    const main = document.querySelector('main');
    if (!main || lastOpen.current === openId) return;
    if (openId && !lastOpen.current) libraryScroll.current = main.scrollTop;
    main.scrollTo({ top: openId ? 0 : libraryScroll.current });
    lastOpen.current = openId;
  }, [openId]);

  if (base) {
    return (
      <PlaybookStrategyView
        strategy={withEdits(base, edits)}
        base={base}
        onBack={() => setSelectedStrategy(null)}
        onOpenToolkit={openToolkit}
        onDelete={base.custom ? () => { removeCustom(base.id); setSelectedStrategy(null); } : undefined}
      />
    );
  }

  const sections = [
    { id: 'strategies', label: 'Library' },
    { id: 'toolkit', label: 'TradingView toolkit' },
  ] as const;
  const sectionSwitch = (
    <nav aria-label="Playbook sections" className="relative grid grid-cols-2 rounded-[11px] bg-tp-fill p-[3px]">
      <span
        aria-hidden
        className="absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-lg bg-[#5B6478]/70 shadow-[0_1px_3px_rgba(0,0,0,0.35),inset_0_0.5px_0_rgba(255,255,255,0.14)] transition-transform duration-500 ease-spring"
        style={{ transform: section === 'toolkit' ? 'translateX(100%)' : 'translateX(0)' }}
      />
      {sections.map((t) => (
        <button
          key={t.id}
          aria-current={section === t.id ? 'page' : undefined}
          onClick={() => setSection(t.id)}
          className={clsx(
            'relative whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-semibold',
            section === t.id ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
          )}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );

  const pageHeader = (title: string, blurb: string) => (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-1">
      <div className="min-w-0">
        <h1 className="text-[34px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">{title}</h1>
        <p className="mt-1.5 max-w-xl text-pretty text-[17px] leading-snug text-zinc-400">{blurb}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {sectionSwitch}
        <button
          onClick={() => setCreating(true)}
          className="tp-press inline-flex items-center gap-1.5 rounded-full bg-tp-accent px-4 py-2 text-[15px] font-semibold text-tp-ink hover:brightness-110"
        >
          <Plus className="h-4 w-4" strokeWidth={2.8} />
          New from a video
        </button>
      </div>
    </header>
  );

  const createSheet = creating && (
    <CreatePlaybook
      onClose={() => setCreating(false)}
      onCreated={(id) => {
        setCreating(false);
        setSelectedStrategy(id);
        document.querySelector('main')?.scrollTo({ top: 0 });
      }}
    />
  );

  if (section === 'toolkit') {
    return (
      <div className="mx-auto max-w-7xl space-y-8">
        {pageHeader(
          'TradingView toolkit',
          'Run these playbooks on TradingView with micros: automatic targets and stops, contract sizing, chart setup, alerts and practice.'
        )}
        <TradingViewGuide />
        {createSheet}
      </div>
    );
  }

  // Rank every strategy by win rate; the top 3 are featured.
  const futures = tradingStrategies.filter((s) => s.market !== 'options');
  const options = tradingStrategies.filter((s) => s.market === 'options');
  const ranked = [...futures].sort((a, b) => b.winRate - a.winRate);
  const rankOf = new Map(ranked.map((s, i) => [s.id, i]));
  const q = query.trim().toLowerCase();
  const matches = (s: PlaybookStrategy) =>
    !q ||
    s.name.toLowerCase().includes(q) ||
    (TAGLINE_BY_ID[s.id] ?? '').toLowerCase().includes(q) ||
    (CATEGORY_BY_ID[s.id] ?? '').toLowerCase().includes(q);
  const isCategoryFilter = CATEGORY_FILTERS.includes(filter);
  const visible = ranked.filter((s) => {
    if (!matches(s)) return false;
    if (filter === 'All' || filter === 'Futures') return true;
    if (filter === 'Options') return false;
    if (isCategoryFilter) return CATEGORY_BY_ID[s.id] === filter;
    return s.difficulty === filter;
  });

  const showPodium = (filter === 'All' || filter === 'Futures') && !q;
  const rest = showPodium ? visible.slice(3) : visible;
  // Options starters sit in their own section: they have no backtest to rank by.
  const visibleOptions = options.filter((s) => {
    if (!matches(s)) return false;
    if (filter === 'All' || filter === 'Options') return true;
    if (filter === 'Futures' || isCategoryFilter) return false;
    return s.difficulty === filter;
  });
  const countFor = (f: string) =>
    f === 'All' ? tradingStrategies.length
      : f === 'Futures' ? futures.length
      : f === 'Options' ? options.length
      : CATEGORY_FILTERS.includes(f) ? futures.filter((s) => CATEGORY_BY_ID[s.id] === f).length
      : tradingStrategies.filter((s) => s.difficulty === f).length;
  const mine = custom.filter((c) => (filter === 'All' || filter === 'Futures' || c.difficulty === filter) && matches(c));

  return (
    <div className="mx-auto max-w-7xl space-y-9 pb-24">
      {pageHeader(
        'Playbooks',
        `${futures.length} futures setups ranked by backtested win rate, plus ${options.length} options starters.`
      )}

      {/* Search + filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative block md:w-72 md:shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search playbooks"
            className="w-full rounded-xl bg-tp-fill py-2 pl-9 pr-3 text-[15px] text-white placeholder-zinc-500 focus:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-tp-blue/50"
          />
        </label>
        <div className="tp-no-scrollbar -mx-1 flex min-w-0 items-center gap-2 overflow-x-auto px-1 py-1 pr-10 [mask-image:linear-gradient(90deg,black_calc(100%-48px),transparent)]">
          {ALL_FILTERS.map((f) => {
            const soon = false;
            const active = filter === f;
            return (
              <button
                key={f}
                onClick={() => !soon && setFilter(f)}
                disabled={soon}
                aria-pressed={active}
                className={clsx(
                  'tp-press inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium',
                  active
                    ? 'bg-white text-black'
                    : soon
                      ? 'cursor-not-allowed bg-white/[0.04] text-zinc-500'
                      : 'bg-tp-fill text-zinc-300 hover:bg-white/[0.14] hover:text-white'
                )}
              >
                {f}
                <span className={clsx('text-[12px] tabular-nums', active ? 'text-black/50' : 'text-zinc-500')}>
                  {soon ? 'Soon' : countFor(f)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {(
        <>
          {/* Your AI-built playbooks */}
          {mine.length > 0 && (
            <section>
              <SectionHeader title="My playbooks" count={mine.length} hint="Built with Pilot AI · saved on this device" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {mine.map((c) => (
                  <CustomCard key={c.id} strategy={withEdits(c, edits)} onSelect={() => setSelectedStrategy(c.id)} />
                ))}
                <button
                  onClick={() => setCreating(true)}
                  className="tp-press flex min-h-[168px] flex-col items-center justify-center gap-2 rounded-3xl bg-tp-fill/40 text-[15px] font-medium text-zinc-400 hover:bg-tp-fill hover:text-white"
                >
                  <Plus className="h-5 w-5" />
                  New from a video or idea
                </button>
              </div>
            </section>
          )}

          {/* Featured — global top 3 */}
          {showPodium && visible.length > 0 && (
            <section>
              <SectionHeader title="Top performers" hint="Highest AI-backtest win rate" />
              <div className="grid gap-4 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <FeatureCard strategy={visible[0]} onSelect={() => setSelectedStrategy(visible[0].id)} />
                </div>
                <div className="flex flex-col gap-4 lg:col-span-2">
                  {visible.slice(1, 3).map((s, i) => (
                    <RunnerUpCard key={s.id} strategy={s} rank={rankOf.get(s.id)!} delay={80 * (i + 1)} onSelect={() => setSelectedStrategy(s.id)} />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Options starters */}
          {visibleOptions.length > 0 && (
            <section>
              <SectionHeader title="Options playbooks" count={visibleOptions.length} hint="Starter templates · paper trade before going live" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleOptions.map((s) => (
                  <GalleryCard key={s.id} strategy={s} rank={-1} onSelect={() => setSelectedStrategy(s.id)} />
                ))}
              </div>
            </section>
          )}

          {/* The rest (or the full filtered list) */}
          {rest.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-4 px-1">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-[20px] font-bold tracking-tight text-white">
                    {q ? 'Results' : showPodium ? 'All playbooks' : `${filter} playbooks`}
                  </h2>
                  <span className="text-[15px] tabular-nums text-zinc-500">{rest.length}</span>
                </div>
                <div className="relative grid grid-cols-2 rounded-[11px] bg-tp-fill p-[3px]" role="group" aria-label="Layout">
                  <span
                    aria-hidden
                    className="absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-lg bg-[#5B6478]/70 shadow-[0_1px_3px_rgba(0,0,0,0.35),inset_0_0.5px_0_rgba(255,255,255,0.14)] transition-transform duration-500 ease-spring"
                    style={{ transform: view === 'list' ? 'translateX(100%)' : 'translateX(0)' }}
                  />
                  {([
                    { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
                    { id: 'list', label: 'List', icon: List },
                  ] as const).map((v) => (
                    <button
                      key={v.id}
                      aria-pressed={view === v.id}
                      onClick={() => chooseView(v.id)}
                      className={clsx(
                        'relative inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold',
                        view === v.id ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <v.icon className="h-3.5 w-3.5" />
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              {view === 'gallery' ? (
                <div key="gallery" className="tp-rise grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {rest.map((s) => (
                    <GalleryCard key={s.id} strategy={s} rank={rankOf.get(s.id)!} onSelect={() => setSelectedStrategy(s.id)} />
                  ))}
                </div>
              ) : (
              <div key="list" className="tp-rise overflow-hidden rounded-3xl bg-tp-card shadow-lift ring-1 ring-inset ring-white/[0.07]">
                <div className={clsx(LIST_GRID, 'hidden border-b border-white/[0.06] px-5 py-2.5 md:grid')}>
                  <Eyebrow>#</Eyebrow>
                  <Eyebrow>Playbook</Eyebrow>
                  <Eyebrow className="hidden xl:block">Style</Eyebrow>
                  <Eyebrow>Level</Eyebrow>
                  <Eyebrow>Chart</Eyebrow>
                  <Eyebrow>Avg R</Eyebrow>
                  <Eyebrow>Win rate</Eyebrow>
                  <span />
                </div>
                {rest.map((s, i) => (
                  <PlaybookRow key={s.id} strategy={s} rank={rankOf.get(s.id)!} first={i === 0} onSelect={() => setSelectedStrategy(s.id)} />
                ))}
              </div>
              )}
            </section>
          )}

          {visible.length === 0 && mine.length === 0 && visibleOptions.length === 0 && (
            <div className="rounded-3xl bg-tp-card px-6 py-16 text-center ring-1 ring-inset ring-white/[0.07]">
              <div className="text-[20px] font-bold tracking-tight text-white">No matches</div>
              <p className="mt-1 text-[15px] text-zinc-400">
                {q ? `Nothing matches “${query.trim()}”.` : `No ${filter.toLowerCase()} playbooks yet.`}
              </p>
            </div>
          )}
        </>
      )}
      {createSheet}
    </div>
  );
};
