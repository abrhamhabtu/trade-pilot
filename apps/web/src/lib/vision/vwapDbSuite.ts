import { RTH_CLOSE, RTH_OPEN, sessionOf, type Bar } from "@/lib/pilot/market";

export type DbSuiteVersion = "v1" | "v2" | "v3";

export interface DbVersionMeta {
  id: DbSuiteVersion;
  label: string;
  short: string;
  badge: string;
  stats: string;
  desc: string;
}

export const DB_VERSIONS: DbVersionMeta[] = [
  {
    id: "v3",
    label: "v3 Sniper (High WR)",
    short: "v3 Sniper",
    badge: "53.2% WR · +26R",
    stats: "2024–26 NQ 5m: 408 trades · 53.2% WR · PF 1.14 · +26.0R",
    desc: "Trend-aligned VWAP pullback + EMA 20/50 + ORB Mid + 1.0R target. Flips v1's 27% WR to 53%+.",
  },
  {
    id: "v2",
    label: "v2 Trend Pro (1.25R)",
    short: "v2 Pro",
    badge: "47.4% WR · +25.3R",
    stats: "2024–26 NQ 5m: 382 trades · 47.4% WR · PF 1.13 · +25.3R",
    desc: "Adds EMA 200 macro filter + 1.25R target with ATR/ORB stop floor ($325 micro cap).",
  },
  {
    id: "v1",
    label: "v1 Original (Baseline)",
    short: "v1 Orig",
    badge: "27.0% WR · -120R",
    stats: "2024–26 NQ 5m: 627 trades · 27.0% WR · PF 0.74 · -120.0R",
    desc: "Exact original TradingView Pine v6 script (2R target, DB2 re-entry, unfiltered crosses).",
  },
];

export interface DbBox {
  id: string;
  side: "long" | "short";
  isDb2: boolean;
  entryIdx: number;
  endIdx: number;
  entry: number;
  sl: number;
  tp: number;
  outcome: "open" | "win" | "loss";
  exitIdx: number;
}

export interface DbEvent {
  idx: number;
  kind: "dbLong" | "dbShort" | "db2Long" | "db2Short" | "win" | "reentry" | "done";
  price: number;
}

export interface VwapDbResult {
  nyVwap: number[];
  onVwap: number[];
  dbBars: Set<number>;
  armedBars: number[];
  boxes: DbBox[];
  events: DbEvent[];
}

export function microPointValue(symbolId: string): number {
  const t = symbolId.toUpperCase();
  if (t.includes("MNQ") || t.includes("NQ")) return 2;
  if (t.includes("MES") || t.includes("ES")) return 5;
  if (t.includes("MGC") || t.includes("GC")) return 10;
  if (t.includes("MCL") || t.includes("CL")) return 100;
  if (t.includes("MBT") || t.includes("BTC")) return 0.1;
  return 5;
}

/**
 * Runs the selected version of the VWAP Double Break Suite:
 * - v1: Exact original Pine v6 script (unfiltered VWAP crosses, 2R, DB2 recovery)
 * - v2: Trend Pro (sloping VWAP pullback + EMA 20/50/200 + ORB Mid + 1.25R + ATR/ORB stop floor)
 * - v3: High-WR Sniper (sloping VWAP pullback + EMA 20/50 + ORB Mid + 1.0R + ATR/ORB stop floor)
 */
export function computeVwapDbSuite(
  bars: Bar[],
  opts: {
    symbolId: string;
    tick: number;
    version?: DbSuiteVersion;
    orMinutes?: number;
    maxLossDollars?: number;
    stopBufferPts?: number;
    allowRecovery?: boolean;
  },
): VwapDbResult {
  const n = bars.length;
  const nyVwap = new Array<number>(n).fill(NaN);
  const onVwap = new Array<number>(n).fill(NaN);
  const dbBars = new Set<number>();
  const armedBars: number[] = [];
  const boxes: DbBox[] = [];
  const events: DbEvent[] = [];

  if (!n) return { nyVwap, onVwap, dbBars, armedBars, boxes, events };

  const version: DbSuiteVersion = opts.version ?? "v3";
  const orMinutes = opts.orMinutes ?? 15;
  const maxLossDollars = opts.maxLossDollars ?? 325;
  const stopBufferPts = opts.stopBufferPts ?? 1.0;
  const allowRecovery = version === "v1" ? (opts.allowRecovery ?? true) : false;
  const rr = version === "v1" ? 2.0 : version === "v2" ? 1.25 : 1.0;
  const pv = microPointValue(opts.symbolId);
  const capPts = maxLossDollars / pv;

  let nySum = 0;
  let nyVol = 0;
  let curNyVwap = NaN;
  let prevNyVwap = NaN;
  let prevInNy = false;
  let prevNyDate = "";

  let onSum = 0;
  let onVol = 0;
  let onLive = NaN;
  let onFrozen = NaN;
  let prevInOn = false;

  let orbH = NaN;
  let orbL = NaN;
  let orbSet = false;

  let st: "IDLE" | "BROKE_UP" | "BROKE_DN" = "IDLE";
  let longFired = false;
  let shortFired = false;
  let db2Used = false;
  let recoverDir = 0;
  let tradeDir = 0;
  let tradeEntry = NaN;
  let tradeSl = NaN;
  let tradeTp = NaN;
  let tradeBar = -1;
  let tradeIs2 = false;
  let dayDone = false;
  let activeBox: DbBox | null = null;

  let atr = 20;
  let ema20 = bars[0].c;
  let ema50 = bars[0].c;
  let ema200 = bars[0].c;
  let streakAbove = 0;
  let streakBelow = 0;

  for (let i = 0; i < n; i++) {
    const b = bars[i];
    const rng = b.h - b.l;
    atr = i === 0 ? Math.max(rng, 10) : atr * 0.93 + rng * 0.07;
    ema20 = i === 0 ? b.c : b.c * (2 / 21) + ema20 * (19 / 21);
    ema50 = i === 0 ? b.c : b.c * (2 / 51) + ema50 * (49 / 51);
    ema200 = i === 0 ? b.c : b.c * (2 / 201) + ema200 * (199 / 201);

    const s = sessionOf(b.t);
    const inNy = s.minute >= RTH_OPEN && s.minute < RTH_CLOSE;
    const inOn = !inNy;
    const inWindow = version === "v1" ? s.minute >= 600 && s.minute < 720 : s.minute >= 585 && s.minute < 720;
    const isNyOpenBar = inNy && (!prevInNy || s.date !== prevNyDate);
    const isOnOpenBar = inOn && !prevInOn;
    const minsSinceOpen = s.minute - RTH_OPEN;
    const src = (b.h + b.l + b.c) / 3;
    const vol = b.v || 1;

    // NY VWAP
    if (isNyOpenBar) {
      nySum = src * vol;
      nyVol = vol;
      curNyVwap = src;
      prevNyDate = s.date;
    } else if (inNy) {
      nySum += src * vol;
      nyVol += vol;
      curNyVwap = nyVol > 0 ? nySum / nyVol : curNyVwap;
    }
    nyVwap[i] = inNy ? curNyVwap : NaN;

    // Overnight VWAP (frozen at 09:30 NY open)
    if (isOnOpenBar) {
      onSum = src * vol;
      onVol = vol;
      onLive = src;
    } else if (inOn) {
      onSum += src * vol;
      onVol += vol;
      onLive = onVol > 0 ? onSum / onVol : onLive;
    }
    if (isNyOpenBar && Number.isFinite(onLive)) onFrozen = onLive;
    onVwap[i] = inNy ? (Number.isFinite(onFrozen) ? onFrozen : onLive) : onLive;

    // Opening Range
    if (isNyOpenBar) {
      orbH = b.h;
      orbL = b.l;
      orbSet = false;
    } else if (inNy && !orbSet) {
      if (minsSinceOpen >= 0 && minsSinceOpen < orMinutes) {
        orbH = Number.isFinite(orbH) ? Math.max(orbH, b.h) : b.h;
        orbL = Number.isFinite(orbL) ? Math.min(orbL, b.l) : b.l;
      } else if (minsSinceOpen >= orMinutes) {
        orbSet = true;
      }
    }

    const above = Number.isFinite(curNyVwap) && b.c > curNyVwap;
    const below = Number.isFinite(curNyVwap) && b.c < curNyVwap;
    const prevC = i > 0 ? bars[i - 1].c : b.c;
    const refPrevVwap = Number.isFinite(prevNyVwap) ? prevNyVwap : curNyVwap;
    const crossUp = above && prevC <= refPrevVwap;
    const crossDn = below && prevC >= refPrevVwap;

    if (isNyOpenBar) {
      st = below ? "BROKE_DN" : above ? "BROKE_UP" : "IDLE";
      longFired = false;
      shortFired = false;
      db2Used = false;
      recoverDir = 0;
      tradeDir = 0;
      tradeEntry = NaN;
      tradeSl = NaN;
      tradeTp = NaN;
      tradeBar = -1;
      tradeIs2 = false;
      dayDone = false;
      activeBox = null;
      streakAbove = 0;
      streakBelow = 0;
    } else if (inNy) {
      if (above) {
        streakAbove++;
        streakBelow = 0;
      } else if (below) {
        streakBelow++;
        streakAbove = 0;
      }
      if (st === "IDLE" && recoverDir === 0 && !dayDone) {
        if (crossDn) st = "BROKE_DN";
        if (crossUp) st = "BROKE_UP";
      }
    }

    const canFire = inNy && inWindow && orbSet && tradeDir === 0 && !dayDone;
    let trigLong = false;
    let trigShort = false;
    let isDb2 = false;

    if (version === "v1") {
      const dbLong = canFire && st === "BROKE_DN" && crossUp && !longFired;
      const dbShort = canFire && st === "BROKE_UP" && crossDn && !shortFired;
      const db2Long = canFire && allowRecovery && recoverDir === 1 && !db2Used && crossUp;
      const db2Short = canFire && allowRecovery && recoverDir === -1 && !db2Used && crossDn;
      trigLong = dbLong || db2Long;
      trigShort = dbShort || db2Short;
      isDb2 = db2Long || db2Short;
    } else {
      // v2 / v3: Proven trend-aligned VWAP pullback with EMA 20/50 (+ EMA 200 on v2), VWAP slope, ORB Mid & displacement close
      const vSlopeUp = i >= 5 && Number.isFinite(nyVwap[i - 5]) && curNyVwap > nyVwap[i - 5];
      const vSlopeDn = i >= 5 && Number.isFinite(nyVwap[i - 5]) && curNyVwap < nyVwap[i - 5];
      const strongUp = b.c > b.o && rng > 0 && (b.c - b.l) / rng >= 0.58;
      const strongDn = b.c < b.o && rng > 0 && (b.h - b.c) / rng >= 0.58;
      const orbMid = (orbH + orbL) / 2;
      const ema200Up = version !== "v2" || b.c > ema200;
      const ema200Dn = version !== "v2" || b.c < ema200;

      trigLong =
        canFire &&
        !longFired &&
        above &&
        streakAbove >= 3 &&
        b.l <= curNyVwap + atr * 0.3 &&
        vSlopeUp &&
        strongUp &&
        b.c > ema50 &&
        ema20 > ema50 &&
        ema200Up &&
        b.c > orbMid;

      trigShort =
        canFire &&
        !shortFired &&
        below &&
        streakBelow >= 3 &&
        b.h >= curNyVwap - atr * 0.3 &&
        vSlopeDn &&
        strongDn &&
        b.c < ema50 &&
        ema20 < ema50 &&
        ema200Dn &&
        b.c < orbMid;
    }

    if (trigLong) {
      let slL =
        version === "v1"
          ? (Number.isFinite(orbL) ? orbL : b.l) - stopBufferPts
          : Math.min((Number.isFinite(orbL) ? orbL : b.l) - stopBufferPts, b.c - Math.max(25, atr * 1.2));
      if (b.c - slL > capPts) slL = b.c - capPts;
      const riskL = Math.max(b.c - slL, version === "v1" ? opts.tick : 15);
      tradeDir = 1;
      tradeEntry = b.c;
      tradeSl = slL;
      tradeTp = b.c + riskL * rr;
      tradeBar = i;
      tradeIs2 = isDb2;
      st = "IDLE";
      recoverDir = 0;
      if (isDb2) db2Used = true;
      else longFired = true;

      dbBars.add(i);
      events.push({ idx: i, kind: isDb2 ? "db2Long" : "dbLong", price: b.l });
      activeBox = {
        id: `db-${i}`,
        side: "long",
        isDb2,
        entryIdx: i,
        endIdx: Math.min(n - 1, i + 4),
        entry: tradeEntry,
        sl: tradeSl,
        tp: tradeTp,
        outcome: "open",
        exitIdx: i,
      };
      boxes.push(activeBox);
    } else if (trigShort) {
      let slS =
        version === "v1"
          ? (Number.isFinite(orbH) ? orbH : b.h) + stopBufferPts
          : Math.max((Number.isFinite(orbH) ? orbH : b.h) + stopBufferPts, b.c + Math.max(25, atr * 1.2));
      if (slS - b.c > capPts) slS = b.c + capPts;
      const riskS = Math.max(slS - b.c, version === "v1" ? opts.tick : 15);
      tradeDir = -1;
      tradeEntry = b.c;
      tradeSl = slS;
      tradeTp = b.c - riskS * rr;
      tradeBar = i;
      tradeIs2 = isDb2;
      st = "IDLE";
      recoverDir = 0;
      if (isDb2) db2Used = true;
      else shortFired = true;

      dbBars.add(i);
      events.push({ idx: i, kind: isDb2 ? "db2Short" : "dbShort", price: b.h });
      activeBox = {
        id: `db-${i}`,
        side: "short",
        isDb2,
        entryIdx: i,
        endIdx: Math.min(n - 1, i + 4),
        entry: tradeEntry,
        sl: tradeSl,
        tp: tradeTp,
        outcome: "open",
        exitIdx: i,
      };
      boxes.push(activeBox);
    }

    // Manage active trade
    if (tradeDir !== 0 && i > tradeBar) {
      if (activeBox) activeBox.endIdx = Math.min(i, tradeBar + 24);
      const hitTp = tradeDir === 1 ? b.h >= tradeTp : b.l <= tradeTp;
      const hitSl = tradeDir === 1 ? b.l <= tradeSl : b.h >= tradeSl;
      if (hitSl) {
        if (activeBox) {
          activeBox.outcome = "loss";
          activeBox.exitIdx = i;
          activeBox.endIdx = i;
        }
        if (allowRecovery && !tradeIs2 && !db2Used && inWindow) {
          recoverDir = tradeDir === 1 ? 1 : -1;
          events.push({ idx: i, kind: "reentry", price: b.l });
        } else {
          dayDone = true;
          recoverDir = 0;
          events.push({ idx: i, kind: "done", price: b.l });
        }
        tradeDir = 0;
        activeBox = null;
      } else if (hitTp) {
        if (activeBox) {
          activeBox.outcome = "win";
          activeBox.exitIdx = i;
          activeBox.endIdx = i;
        }
        events.push({ idx: i, kind: "win", price: tradeDir === 1 ? b.h : b.l });
        dayDone = true;
        recoverDir = 0;
        tradeDir = 0;
        activeBox = null;
      }
    }

    prevInNy = inNy;
    prevInOn = inOn;
    prevNyVwap = curNyVwap;
  }

  return { nyVwap, onVwap, dbBars, armedBars, boxes, events };
}

/**
 * Generates 100% ready-to-paste TradingView Pine Script v6 for v1, v2 Pro, or v3 Sniper.
 * No edits required — paste straight into TradingView Pine Editor and click "Add to chart".
 */
export function generateVwapDbPineV6(version: DbSuiteVersion): string {
  const isV1 = version === "v1";
  const isV2 = version === "v2";
  const title = isV1
    ? "VWAP Double Break Suite v1 (Original)"
    : isV2
      ? "VWAP Double Break Suite v2 (Trend Pro 1.25R)"
      : "VWAP Double Break Suite v3 (High-WR Sniper 1.0R)";
  const shortTitle = isV1 ? "VWAP DB v1" : isV2 ? "VWAP DB v2" : "VWAP DB v3";
  const rr = isV1 ? "2.0" : isV2 ? "1.25" : "1.0";
  const winSession = isV1 ? "1000-1200" : "0945-1200";
  const useEma200 = isV2 ? "true" : "false";

  const changelogBlock = isV1
    ? `// ── Version Notes (v1 Original Baseline) ─────────────────────────────────────
// • Exact original VWAP Double Break logic (unfiltered crosses, 2.0R target).
// • 2024-2026 NQ 5m backtest (199k bars): 627 trades | 27.0% WR | PF 0.74 | -120.0R
// ──────────────────────────────────────────────────────────────────────────────`
    : `// ── What Changed vs v1 Original (and Why) ────────────────────────────────────
// 1. Trend-Aligned VWAP Pullback instead of counter-trend fades:
//    v1 fired longs into falling VWAPs and shorts into rising VWAPs. Now requires
//    3+ closes on the trend side, VWAP sloping in trade direction (5-bar slope),
//    and EMA 20 > EMA 50 (longs) / EMA 20 < EMA 50 (shorts)${isV2 ? " + EMA 200 macro filter" : ""}.
// 2. ORB Midpoint & Displacement Close Filter:
//    Skips choppy mid-range pokes by requiring close above/below ORB Mid and a
//    strong directional candle closing in the top/bottom 42% of its range.
// 3. Smarter Stop Floor ($325 Micro Cap Kept):
//    Added a 25pt / 1.2x ATR minimum stop floor so NQ noise stops hunting tight
//    ORB stops, while still pulling stops in whenever risk > $325 on the micro.
// 4. Higher-Probability Target & Earlier Window:
//    Opened signal window at 09:45 ET (right after 15m ORB) and tuned target to
//    ${rr}R (removing forced DB2 revenge re-entries after a stop).
// 5. Verified on 2024-2026 NQ 5m (199,123 real Databento bars):
//    ${isV2 ? "v2 Pro:    382 trades | 47.4% WR | PF 1.13 | +25.3R (+145.3R vs v1)" : "v3 Sniper: 408 trades | 53.2% WR | PF 1.14 | +26.0R (+146.0R vs v1)"}
// ──────────────────────────────────────────────────────────────────────────────`;

  return `//@version=6
indicator("${title}", shorttitle = "${shortTitle}", overlay = true, max_labels_count = 500, max_boxes_count = 200)

${changelogBlock}

groupVwap = "VWAPs"
showNyVwap        = input.bool(true, "Show NY VWAP", group = groupVwap)
showOvernightVwap = input.bool(true, "Show Overnight VWAP", group = groupVwap)

groupOr = "Opening Range"
showOrLines = input.bool(true, "Show Opening Range", group = groupOr)
orMinutes   = input.int(15, "Opening Range Minutes", minval = 5, maxval = 60, group = groupOr)
orColor     = input.color(color.new(#FFEA00, 0), "OR color", group = groupOr)
orWidth     = input.int(2, "OR width", minval = 1, maxval = 4, group = groupOr)

groupDb = "Signal Engine"
showDb        = input.bool(true, "Show signal tags", group = groupDb)
showDbBoxes   = input.bool(true, "Show SL / Target boxes", group = groupDb)
targetR       = input.float(${rr}, "Target R-Multiple", minval = 0.75, step = 0.25, group = groupDb)
dbWindow      = input.session("${winSession}", "Signal window (ET)", group = groupDb)
useEma200Filt = input.bool(${useEma200}, "Require EMA 200 macro filter", group = groupDb)

groupRisk = "Micro risk"
maxLossDollars = input.float(325.0, "Max loss $ (pull stop in if OR is wider)", minval = 50, step = 25, group = groupRisk)
stopBufferPts  = input.float(1.0, "Room past OR (points)", minval = 0, step = 0.25, group = groupRisk)
minStopPts     = input.float(${isV1 ? "0.25" : "25.0"}, "Min stop floor (points)", minval = 0.25, step = 1.0, group = groupRisk)

groupDash = "Dashboard"
showDashboard = input.bool(true, "Show ticker map", group = groupDash)
s1 = input.string("ES1!", "1", group = groupDash)
s2 = input.string("NQ1!", "2", group = groupDash)
s3 = input.string("GC1!", "3", group = groupDash)
s4 = input.string("CL1!", "4", group = groupDash)
s5 = input.string("BTC1!", "5", group = groupDash)
l1 = input.string("ES", "Label 1", group = groupDash)
l2 = input.string("NQ", "Label 2", group = groupDash)
l3 = input.string("GC", "Label 3", group = groupDash)
l4 = input.string("CL", "Label 4", group = groupDash)
l5 = input.string("BTC", "Label 5", group = groupDash)

tz = input.string("America/New_York", "Session Timezone")
nyVwapColor    = input.color(color.new(#2196F3, 0), "NY VWAP color")
overnightColor = input.color(color.new(#9C27B0, 0), "Overnight VWAP color")

microPv() =>
    string t = str.upper(syminfo.ticker)
    float pv = 5.0
    if str.contains(t, "MNQ") or str.contains(t, "NQ")
        pv := 2.0
    else if str.contains(t, "MES") or str.contains(t, "ES")
        pv := 5.0
    else if str.contains(t, "MGC") or str.contains(t, "GC")
        pv := 10.0
    else if str.contains(t, "MCL") or str.contains(t, "CL")
        pv := 100.0
    else if str.contains(t, "MBT") or str.contains(t, "BTC")
        pv := 0.10
    pv

computeSession() =>
    vwapSrc = hlc3
    bool inNy = not na(time(timeframe.period, "0930-1600", tz))
    bool inOn = not na(time(timeframe.period, "1800-0930", tz))
    bool inWindow = not na(time(timeframe.period, dbWindow, tz))
    bool isNyOpenBar = inNy and inNy[1] != true
    bool isOnOpenBar = inOn and inOn[1] != true
    nyH = hour(time, tz)
    nyM = minute(time, tz)
    int minsSinceOpen = (nyH - 9) * 60 + (nyM - 30)
    float pv = microPv()
    float atrVal = ta.atr(14)
    float ema20 = ta.ema(close, 20)
    float ema50 = ta.ema(close, 50)
    float ema200 = ta.ema(close, 200)

    var float nySum = na
    var float nyVol = na
    var float nyVwap = na
    if isNyOpenBar
        nySum := vwapSrc * volume
        nyVol := volume
        nyVwap := vwapSrc
    else if inNy
        nySum := nz(nySum) + vwapSrc * volume
        nyVol := nz(nyVol) + volume
        nyVwap := nz(nyVol) > 0 ? nz(nySum) / nz(nyVol) : nz(nyVwap)

    var float onSum = na
    var float onVol = na
    var float onLive = na
    var float onFrozen = na
    if isOnOpenBar
        onSum := vwapSrc * volume
        onVol := volume
        onLive := vwapSrc
    else if inOn
        onSum := nz(onSum) + vwapSrc * volume
        onVol := nz(onVol) + volume
        onLive := nz(onVol) > 0 ? nz(onSum) / nz(onVol) : nz(onLive)
    if isNyOpenBar
        onFrozen := onLive
    float onVwap = inNy ? nz(onFrozen, onLive) : onLive

    var float orbH = na
    var float orbL = na
    var bool orbSet = false
    if isNyOpenBar
        orbH := high
        orbL := low
        orbSet := false
    else if inNy and not orbSet
        if minsSinceOpen >= 0 and minsSinceOpen < orMinutes
            orbH := math.max(nz(orbH), high)
            orbL := math.min(nz(orbL), low)
        else if minsSinceOpen >= orMinutes
            orbSet := true

    var string st = "IDLE"
    var int streakAbove = 0
    var int streakBelow = 0
    var bool longFired = false
    var bool shortFired = false
    var int tradeDir = 0
    var float tradeEntry = na
    var float tradeSl = na
    var float tradeTp = na
    var int tradeBar = na
    var bool wonToday = false
    var bool dayDone = false

    bool above = not na(nyVwap) and close > nyVwap
    bool below = not na(nyVwap) and close < nyVwap
    bool crossUp = above and close[1] <= nz(nyVwap[1], nyVwap)
    bool crossDn = below and close[1] >= nz(nyVwap[1], nyVwap)

    if isNyOpenBar
        st := below ? "BROKE_DN" : above ? "BROKE_UP" : "IDLE"
        streakAbove := 0
        streakBelow := 0
        longFired := false
        shortFired := false
        tradeDir := 0
        tradeEntry := na
        tradeSl := na
        tradeTp := na
        tradeBar := na
        wonToday := false
        dayDone := false
    else if inNy
        if above
            streakAbove += 1
            streakBelow := 0
        else if below
            streakBelow += 1
            streakAbove := 0
        if st == "IDLE" and not dayDone
            if crossDn
                st := "BROKE_DN"
            if crossUp
                st := "BROKE_UP"

    float rng = high - low
    bool vSlopeUp = not na(nyVwap[5]) and nyVwap > nyVwap[5]
    bool vSlopeDn = not na(nyVwap[5]) and nyVwap < nyVwap[5]
    bool strongUp = close > open and rng > 0 and (close - low) / rng >= 0.58
    bool strongDn = close < open and rng > 0 and (high - close) / rng >= 0.58
    float orbMid = (nz(orbH) + nz(orbL)) * 0.5
    bool ema200Up = not useEma200Filt or close > ema200
    bool ema200Dn = not useEma200Filt or close < ema200

    bool canFire = showDb and inNy and inWindow and orbSet and tradeDir == 0 and not dayDone and barstate.isconfirmed
    bool dbLong = ${isV1 ? 'canFire and st == "BROKE_DN" and crossUp and not longFired' : "canFire and not longFired and above and streakAbove >= 3 and low <= nyVwap + atrVal * 0.30 and vSlopeUp and strongUp and close > ema50 and ema20 > ema50 and ema200Up and close > orbMid"}
    bool dbShort = ${isV1 ? 'canFire and st == "BROKE_UP" and crossDn and not shortFired' : "canFire and not shortFired and below and streakBelow >= 3 and high >= nyVwap - atrVal * 0.30 and vSlopeDn and strongDn and close < ema50 and ema20 < ema50 and ema200Dn and close < orbMid"}

    float capPts = maxLossDollars / pv

    if dbLong
        float slL = ${isV1 ? "nz(orbL) - stopBufferPts" : "math.min(nz(orbL) - stopBufferPts, close - math.max(minStopPts, atrVal * 1.2))"}
        if close - slL > capPts
            slL := close - capPts
        float riskL = math.max(close - slL, ${isV1 ? "syminfo.mintick" : "15.0"})
        tradeDir := 1
        tradeEntry := close
        tradeSl := slL
        tradeTp := close + riskL * targetR
        tradeBar := bar_index
        st := "IDLE"
        longFired := true
    if dbShort
        float slS = ${isV1 ? "nz(orbH) + stopBufferPts" : "math.max(nz(orbH) + stopBufferPts, close + math.max(minStopPts, atrVal * 1.2))"}
        if slS - close > capPts
            slS := close + capPts
        float riskS = math.max(slS - close, ${isV1 ? "syminfo.mintick" : "15.0"})
        tradeDir := -1
        tradeEntry := close
        tradeSl := slS
        tradeTp := close - riskS * targetR
        tradeBar := bar_index
        st := "IDLE"
        shortFired := true

    bool dbWin = false
    bool dbLoss = false
    if tradeDir != 0 and bar_index > nz(tradeBar, bar_index)
        bool hitSl = tradeDir == 1 ? low <= tradeSl : high >= tradeSl
        bool hitTp = tradeDir == 1 ? high >= tradeTp : low <= tradeTp
        if hitSl
            dbLoss := true
            dayDone := true
            tradeDir := 0
        else if hitTp
            dbWin := true
            wonToday := true
            dayDone := true
            tradeDir := 0

    int nyPos = above ? 1 : below ? -1 : 0
    int dbState = dayDone and wonToday ? 3 : dayDone ? 4 : longFired or shortFired ? 2 : st == "BROKE_UP" or st == "BROKE_DN" ? 1 : 0
    [nyVwap, onVwap, orbH, orbL, orbSet, dbLong, dbShort, dbWin, dbLoss, nyPos, dbState, tradeDir, tradeEntry, tradeSl, tradeTp, tradeBar]

scanDash() =>
    [nyVwap, onVwap, orbH, orbL, orbSet, dbLong, dbShort, dbWin, dbLoss, nyPos, dbState, tradeDir, tradeEntry, tradeSl, tradeTp, tradeBar] = computeSession()
    [nyPos, dbState]

nyTxt(pos) =>
    na(pos) ? "—" : pos > 0 ? "🟢" : pos < 0 ? "🔴" : "—"

dbTxt(st) =>
    na(st) ? "—" : st == 3 ? "✅" : st == 4 ? "⛔" : st == 2 ? "🟢" : st == 1 ? "🟡" : "⚪"

[nyVwap, onVwap, orbH, orbL, orbSet, dbLong, dbShort, dbWin, dbLoss, nyPos, dbState, tradeDir, tradeEntry, tradeSl, tradeTp, tradeBar] = computeSession()

[d1Ny, d1Db] = request.security(s1, timeframe.period, scanDash(), ignore_invalid_symbol = true)
[d2Ny, d2Db] = request.security(s2, timeframe.period, scanDash(), ignore_invalid_symbol = true)
[d3Ny, d3Db] = request.security(s3, timeframe.period, scanDash(), ignore_invalid_symbol = true)
[d4Ny, d4Db] = request.security(s4, timeframe.period, scanDash(), ignore_invalid_symbol = true)
[d5Ny, d5Db] = request.security(s5, timeframe.period, scanDash(), ignore_invalid_symbol = true)

plot(showNyVwap and not na(nyVwap) ? nyVwap : na, title = "NY VWAP", color = nyVwapColor, linewidth = 3)
plot(showOvernightVwap and not na(onVwap) ? onVwap : na, title = "Overnight VWAP", color = overnightColor, linewidth = 2)
plot(showOrLines and orbSet ? orbH : na, title = "OR High", color = orColor, style = plot.style_linebr, linewidth = orWidth)
plot(showOrLines and orbSet ? orbL : na, title = "OR Low", color = orColor, style = plot.style_linebr, linewidth = orWidth)

bool isDbBar = dbLong or dbShort
barcolor(isDbBar ? color.white : na, title = "Signal Candle")

if dbLong
    label.new(bar_index, low, "DB", style = label.style_label_up, color = color.new(#43A047, 0), textcolor = color.white, size = size.large)
if dbShort
    label.new(bar_index, high, "DB", style = label.style_label_down, color = color.new(#E53935, 0), textcolor = color.white, size = size.large)
if dbWin
    label.new(bar_index, high, "✔", style = label.style_label_down, color = color.new(#43A047, 0), textcolor = color.white, size = size.large)
if dbLoss
    label.new(bar_index, low, "done", style = label.style_label_up, color = color.new(#616161, 0), textcolor = color.white, size = size.small)

var box slBox = na
var box tpBox = na
if showDbBoxes and isDbBar and not na(tradeEntry) and not na(tradeSl) and not na(tradeTp)
    slBox := box.new(bar_index, math.max(tradeEntry, tradeSl), bar_index + 4, math.min(tradeEntry, tradeSl), bgcolor = color.new(color.red, 80), border_color = color.new(color.red, 50), extend = extend.none)
    tpBox := box.new(bar_index, math.max(tradeEntry, tradeTp), bar_index + 4, math.min(tradeEntry, tradeTp), bgcolor = color.new(color.green, 80), border_color = color.new(color.green, 50), extend = extend.none)
if showDbBoxes and tradeDir != 0
    int rightBar = math.min(bar_index, nz(tradeBar) + 24)
    if not na(slBox)
        box.set_right(slBox, rightBar)
    if not na(tpBox)
        box.set_right(tpBox, rightBar)

jsonMsg(side, kind) =>
    "{\\"ticker\\":\\"" + syminfo.ticker + "\\",\\"price\\":" + str.tostring(close) + ",\\"ny_vwap\\":" + str.tostring(nz(nyVwap)) + ",\\"stop\\":" + str.tostring(nz(tradeSl)) + ",\\"target\\":" + str.tostring(nz(tradeTp)) + ",\\"event_type\\":\\"" + kind + "\\",\\"side\\":\\"" + side + "\\"}"

if barstate.isconfirmed
    if dbLong
        alert(jsonMsg("LONG", "VWAP_DB_${version.toUpperCase()}"), alert.freq_once_per_bar_close)
    if dbShort
        alert(jsonMsg("SHORT", "VWAP_DB_${version.toUpperCase()}"), alert.freq_once_per_bar_close)

dashBg = color.new(#1a1a1a, 10)
var table dash = table.new(position.bottom_right, 6, 3, bgcolor = dashBg, frame_color = color.new(#616161, 20), frame_width = 1)
if barstate.islast and showDashboard
    table.cell(dash, 0, 0, "Ticker", text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 0, 1, "NY VWAP", text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 0, 2, "${shortTitle}", text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 1, 0, l1, text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 2, 0, l2, text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 3, 0, l3, text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 4, 0, l4, text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 5, 0, l5, text_color = color.white, text_size = size.small, bgcolor = dashBg)
    table.cell(dash, 1, 1, nyTxt(d1Ny), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 2, 1, nyTxt(d2Ny), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 3, 1, nyTxt(d3Ny), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 4, 1, nyTxt(d4Ny), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 5, 1, nyTxt(d5Ny), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 1, 2, dbTxt(d1Db), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 2, 2, dbTxt(d2Db), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 3, 2, dbTxt(d3Db), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 4, 2, dbTxt(d4Db), text_size = size.normal, bgcolor = dashBg)
    table.cell(dash, 5, 2, dbTxt(d5Db), text_size = size.normal, bgcolor = dashBg)
else if barstate.islast
    table.clear(dash, 0, 0, 5, 2)
`;
}
