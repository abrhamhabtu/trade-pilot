'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { STRATEGIES, type DaySim, type StrategyConfig } from '@/lib/proving/engine';
import { programByKey } from '@/lib/proving/firms';

export const MAX_RUNNING = 5;
export const TEST_COLORS = ['#30D158', '#0A84FF', '#B18CFF', '#FFD60A', '#FF6B9A', '#3DD9D6'];

export interface ProvingNote {
  id: string;
  at: number;
  text: string;
  /** Session date the note is about, if any. */
  date?: string;
  tradeId?: string;
}

export interface VersionChange {
  field: string;
  from: string;
  to: string;
}

export interface ProvingVersion {
  id: string;
  version: number;
  at: number;
  reason: string;
  changes: VersionChange[];
  cfg: StrategyConfig;
  programKey: string;
}

export interface ProvingTest {
  id: string;
  name: string;
  color: string;
  cfg: StrategyConfig;
  programKey: string;
  /** First session (ET date) the test trades. */
  startDate: string;
  createdAt: number;
  state: 'running' | 'paused';
  /** Simulated sessions by date. Today's is replaced on every tick until the close. */
  days: Record<string, DaySim>;
  notes: ProvingNote[];
  /** Chronological history of rule/Pine Script versions. */
  versions?: ProvingVersion[];
  lastRun: number;
  error?: string;
}

export function diffRuleVersions(
  prevCfg: StrategyConfig,
  prevProgramKey: string,
  nextCfg: StrategyConfig,
  nextProgramKey: string,
): VersionChange[] {
  const changes: VersionChange[] = [];
  if (prevCfg.strategy !== nextCfg.strategy) {
    changes.push({
      field: 'Strategy',
      from: STRATEGIES[prevCfg.strategy].label,
      to: STRATEGIES[nextCfg.strategy].label,
    });
  }
  if (prevProgramKey !== nextProgramKey) {
    const a = programByKey(prevProgramKey);
    const b = programByKey(nextProgramKey);
    changes.push({
      field: 'Account',
      from: a ? `${a.firm} ${a.program} ${a.sizeLabel}` : prevProgramKey,
      to: b ? `${b.firm} ${b.program} ${b.sizeLabel}` : nextProgramKey,
    });
  }
  if (prevCfg.contracts !== nextCfg.contracts || prevCfg.instrument !== nextCfg.instrument) {
    changes.push({
      field: 'Size',
      from: `${prevCfg.contracts} ${prevCfg.instrument}`,
      to: `${nextCfg.contracts} ${nextCfg.instrument}`,
    });
  }
  if (prevCfg.timeframe !== nextCfg.timeframe) {
    changes.push({ field: 'Timeframe', from: prevCfg.timeframe, to: nextCfg.timeframe });
  }
  if (prevCfg.targetR !== nextCfg.targetR) {
    changes.push({ field: 'Target R', from: `${prevCfg.targetR}R`, to: `${nextCfg.targetR}R` });
  }
  if (prevCfg.breakEvenR !== nextCfg.breakEvenR) {
    changes.push({
      field: 'Break-even',
      from: prevCfg.breakEvenR > 0 ? `+${prevCfg.breakEvenR}R` : 'Off',
      to: nextCfg.breakEvenR > 0 ? `+${nextCfg.breakEvenR}R` : 'Off',
    });
  }
  if ((prevCfg.respectConsistency !== false) !== (nextCfg.respectConsistency !== false)) {
    changes.push({
      field: 'Consistency Guard',
      from: prevCfg.respectConsistency !== false ? 'On' : 'Off',
      to: nextCfg.respectConsistency !== false ? 'On' : 'Off',
    });
  }
  if ((prevCfg.dailyProfitCap ?? 0) !== (nextCfg.dailyProfitCap ?? 0)) {
    changes.push({
      field: 'Daily profit cap',
      from: prevCfg.dailyProfitCap ? `$${prevCfg.dailyProfitCap}` : 'Auto',
      to: nextCfg.dailyProfitCap ? `$${nextCfg.dailyProfitCap}` : 'Auto',
    });
  }
  if (
    prevCfg.stopMode !== nextCfg.stopMode ||
    prevCfg.stopPoints !== nextCfg.stopPoints ||
    prevCfg.minStop !== nextCfg.minStop ||
    prevCfg.maxStop !== nextCfg.maxStop
  ) {
    const fmtStop = (c: StrategyConfig) =>
      c.stopMode === 'fixed' ? `Fixed ${c.stopPoints} pts` : `Structure ${c.minStop}–${c.maxStop} pts`;
    changes.push({ field: 'Stop', from: fmtStop(prevCfg), to: fmtStop(nextCfg) });
  }
  if (prevCfg.waitMinutes !== nextCfg.waitMinutes || prevCfg.lastEntry !== nextCfg.lastEntry || prevCfg.flatBy !== nextCfg.flatBy) {
    changes.push({
      field: 'Window (ET)',
      from: `+${prevCfg.waitMinutes}m → ${prevCfg.lastEntry} (flat ${prevCfg.flatBy})`,
      to: `+${nextCfg.waitMinutes}m → ${nextCfg.lastEntry} (flat ${nextCfg.flatBy})`,
    });
  }
  if (prevCfg.maxTrades !== nextCfg.maxTrades) {
    changes.push({ field: 'Max trades/day', from: String(prevCfg.maxTrades), to: String(nextCfg.maxTrades) });
  }
  if (prevCfg.stopAfterLosses !== nextCfg.stopAfterLosses) {
    changes.push({
      field: 'Loss streak stop',
      from: prevCfg.stopAfterLosses > 0 ? `${prevCfg.stopAfterLosses}L` : 'Off',
      to: nextCfg.stopAfterLosses > 0 ? `${nextCfg.stopAfterLosses}L` : 'Off',
    });
  }
  if (prevCfg.dailyStop !== nextCfg.dailyStop) {
    changes.push({
      field: 'Daily loss stop',
      from: prevCfg.dailyStop > 0 ? `$${prevCfg.dailyStop}` : 'Off',
      to: nextCfg.dailyStop > 0 ? `$${nextCfg.dailyStop}` : 'Off',
    });
  }
  if (prevCfg.direction !== nextCfg.direction) {
    changes.push({ field: 'Direction', from: prevCfg.direction, to: nextCfg.direction });
  }
  return changes;
}

/** Returns a test's version history, synthesizing v1 for tests created before versioning existed. */
export function versionsOf(t: ProvingTest): ProvingVersion[] {
  if (t.versions && t.versions.length > 0) return t.versions;
  return [
    {
      id: `${t.id}-v1`,
      version: 1,
      at: t.createdAt,
      reason: 'Initial strategy setup',
      changes: [],
      cfg: t.cfg,
      programKey: t.programKey,
    },
  ];
}

interface ProvingState {
  tests: ProvingTest[];
  selectedId: string | null;
  add: (t: Omit<ProvingTest, 'id' | 'createdAt' | 'days' | 'notes' | 'versions' | 'lastRun' | 'state' | 'color'> & { color?: string }) => string;
  update: (id: string, patch: Partial<ProvingTest>) => void;
  /** Change the rules, record a new version snapshot, and re-simulate from the start date. */
  retune: (id: string, cfg: StrategyConfig, programKey?: string, reason?: string) => void;
  /** Roll back a test to any previous version snapshot. */
  restoreVersion: (id: string, versionId: string) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
  saveDays: (id: string, days: DaySim[], error?: string) => void;
  addNote: (id: string, note: Omit<ProvingNote, 'id' | 'at'>) => void;
  removeNote: (id: string, noteId: string) => void;
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const useProvingStore = create<ProvingState>()(
  persist(
    (set, get) => ({
      tests: [],
      selectedId: null,
      add: (t) => {
        const id = uid();
        const now = Date.now();
        const used = new Set(get().tests.map((x) => x.color));
        const color = t.color || TEST_COLORS.find((c) => !used.has(c)) || TEST_COLORS[get().tests.length % TEST_COLORS.length];
        const state = get().tests.filter((x) => x.state === 'running').length < MAX_RUNNING ? 'running' : 'paused';
        const v1: ProvingVersion = {
          id: uid(),
          version: 1,
          at: now,
          reason: 'Initial strategy setup',
          changes: [],
          cfg: t.cfg,
          programKey: t.programKey,
        };
        set((s) => ({
          tests: [...s.tests, { ...t, id, color, createdAt: now, days: {}, notes: [], versions: [v1], lastRun: 0, state }],
          selectedId: id,
        }));
        return id;
      },
      update: (id, patch) => set((s) => ({ tests: s.tests.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      retune: (id, cfg, programKey, reason) =>
        set((s) => ({
          tests: s.tests.map((t) => {
            if (t.id !== id) return t;
            const nextProgramKey = programKey ?? t.programKey;
            const existing = versionsOf(t);
            const changes = diffRuleVersions(t.cfg, t.programKey, cfg, nextProgramKey);
            const autoReason =
              reason?.trim() ||
              (changes.length
                ? `Updated ${changes.slice(0, 2).map((c) => c.field.toLowerCase()).join(' & ')}${changes.length > 2 ? ` (+${changes.length - 2})` : ''}`
                : 'Re-ran rules with updated guard');
            const nextVer: ProvingVersion = {
              id: uid(),
              version: (existing[existing.length - 1]?.version ?? 0) + 1,
              at: Date.now(),
              reason: autoReason,
              changes,
              cfg,
              programKey: nextProgramKey,
            };
            return {
              ...t,
              cfg,
              programKey: nextProgramKey,
              versions: [...existing, nextVer],
              days: {},
              lastRun: 0,
              error: undefined,
              state: 'running',
            };
          }),
        })),
      restoreVersion: (id, versionId) => {
        const t = get().tests.find((x) => x.id === id);
        if (!t) return;
        const target = versionsOf(t).find((v) => v.id === versionId);
        if (!target) return;
        get().retune(id, target.cfg, target.programKey, `Restored from v${target.version}`);
      },
      remove: (id) => set((s) => ({ tests: s.tests.filter((t) => t.id !== id), selectedId: s.selectedId === id ? null : s.selectedId })),
      select: (selectedId) => set({ selectedId }),
      saveDays: (id, days, error) =>
        set((s) => ({
          tests: s.tests.map((t) =>
            t.id === id
              ? { ...t, days: { ...t.days, ...Object.fromEntries(days.map((d) => [d.date, d])) }, lastRun: Date.now(), error }
              : t,
          ),
        })),
      addNote: (id, note) =>
        set((s) => ({
          tests: s.tests.map((t) => (t.id === id ? { ...t, notes: [...t.notes, { ...note, id: uid(), at: Date.now() }] } : t)),
        })),
      removeNote: (id, noteId) =>
        set((s) => ({
          tests: s.tests.map((t) => (t.id === id ? { ...t, notes: t.notes.filter((n) => n.id !== noteId) } : t)),
        })),
    }),
    { name: 'tp_proving_v1', storage: createJSONStorage(() => localStorage) },
  ),
);
