import { INSTRUMENTS, STRATEGIES, type StrategyConfig } from "./engine";
import { consistencyProfitCap, type FirmProgram } from "./firms";

/**
 * Generates ready-to-paste TradingView Pine Script v5 for a Proving Ground
 * strategy with the prop-firm Consistency Guard (dynamic contract scaling,
 * take-profit clamping, and daily profit lock) built directly into the code.
 */
export function generatePineScript(cfg: StrategyConfig, program: FirmProgram, testName: string): string {
  const spec = INSTRUMENTS[cfg.instrument];
  const strat = STRATEGIES[cfg.strategy];
  const dailyCap = consistencyProfitCap(cfg, program);
  const startMin = 30 + cfg.waitMinutes;
  const startH = Math.floor(9 + startMin / 60);
  const startM = startMin % 60;
  const startHHMM = `${String(startH).padStart(2, "0")}${String(startM).padStart(2, "0")}`;
  const lastHHMM = cfg.lastEntry.replace(":", "");
  const flatHHMM = cfg.flatBy.replace(":", "");

  const signalBlock =
    cfg.strategy === "double-break-vwap"
      ? `// Double-Break VWAP signal
var int   vSide  = 0
var int   lastUp = na
var int   lastDn = na
float buf = 2 * syminfo.mintick

if newSession
    vSide  := 0
    lastUp := na
    lastDn := na

if close > vwapVal + buf and vSide != 1
    if not na(lastUp) and (bar_index - lastUp) <= 20
        longSignal := true
        longStop   := ta.lowest(low, math.max(1, bar_index - lastUp + 1)) - syminfo.mintick
        lastUp     := na
    else
        lastUp := bar_index
    vSide := 1
else if close < vwapVal - buf and vSide != -1
    if not na(lastDn) and (bar_index - lastDn) <= 20
        shortSignal := true
        shortStop   := ta.highest(high, math.max(1, bar_index - lastDn + 1)) + syminfo.mintick
        lastDn      := na
    else
        lastDn := bar_index
    vSide := -1`
      : cfg.strategy === "orb"
        ? `// 15-Minute Opening Range Breakout (09:30 - 09:45 ET)
var float orh = na
var float orl = na
var bool  orbLongTaken  = false
var bool  orbShortTaken = false
float buf = 2 * syminfo.mintick
bool inOR = not na(time(timeframe.period, "0930-0945:23456", "America/New_York"))

if newSession
    orh := na
    orl := na
    orbLongTaken  := false
    orbShortTaken := false

if inOR
    orh := na(orh) ? high : math.max(orh, high)
    orl := na(orl) ? low  : math.min(orl, low)
else if not na(orh) and not na(orl)
    float mid = (orh + orl) * 0.5
    if not orbLongTaken and close > orh + buf
        longSignal   := true
        longStop     := mid
        orbLongTaken := true
    else if not orbShortTaken and close < orl - buf
        shortSignal   := true
        shortStop     := mid
        orbShortTaken := true`
        : `// ${strat.label} — VWAP Trend / Structure signal
float buf = 2 * syminfo.mintick
float tol = 4 * syminfo.mintick
bool upTrend = close[1] > vwapVal[1] and close[2] > vwapVal[2] and close[3] > vwapVal[3] and vwapVal > vwapVal[3]
bool dnTrend = close[1] < vwapVal[1] and close[2] < vwapVal[2] and close[3] < vwapVal[3] and vwapVal < vwapVal[3]

if upTrend and low <= vwapVal + tol and close > vwapVal + buf and close > open
    longSignal := true
    longStop   := math.min(low, vwapVal) - tol
else if dnTrend and high >= vwapVal - tol and close < vwapVal - buf and close < open
    shortSignal := true
    shortStop   := math.max(high, vwapVal) + tol`;

  return `//@version=5
// TradePilot Proving Ground · ${testName}
// Strategy: ${strat.label} (${cfg.instrument} ${cfg.timeframe})
// Prop Account: ${program.firm} · ${program.program} (${program.sizeLabel})
// Consistency Rule: ${program.consistencyPct < 100 ? `${program.consistencyPct}% cap (auto-enforced <= $${dailyCap}/day)` : "None"}
strategy("${testName.replace(/"/g, "'")}", overlay=true, initial_capital=${program.size}, default_qty_type=strategy.fixed, default_qty_value=${cfg.contracts}, commission_type=strategy.commission.cash_per_contract, commission_value=${(spec.feeRT / 2).toFixed(2)}, slippage=${cfg.slippageTicks})

// ── Inputs ───────────────────────────────────────────────────────────────────
baseContracts     = input.int(${cfg.contracts}, "Base Contracts", minval=1, maxval=${spec.micro ? program.maxMicros : program.maxMinis})
pointValue        = input.float(${spec.pointValue}, "Point Value ($)", minval=0.5)
feeRT             = input.float(${spec.feeRT}, "Round-Trip Fee / Contract ($)", minval=0.0)
targetR           = input.float(${cfg.targetR}, "Target R-Multiple", minval=0.5, step=0.25)
minStopPts        = input.float(${cfg.minStop}, "Min Stop (pts)", minval=0.25)
maxStopPts        = input.float(${cfg.maxStop}, "Max Stop (pts)", minval=1.0)
breakEvenR        = input.float(${cfg.breakEvenR}, "Move Stop to BE at R (0 = off)", minval=0.0, step=0.5)
maxTradesPerDay   = input.int(${cfg.maxTrades}, "Max Trades / Day", minval=1)
stopAfterLosses   = input.int(${cfg.stopAfterLosses}, "Stop After Consecutive Losses (0 = off)", minval=0)
dailyLossStop     = input.float(${cfg.dailyStop}, "Daily Loss Stop $ (0 = off)", minval=0.0)

// ── Prop-Firm Consistency Guard ──────────────────────────────────────────────
useConsistency    = input.bool(${cfg.respectConsistency !== false && program.consistencyPct < 100 ? "true" : "false"}, "Enforce Prop Consistency Guard")
accountTarget     = input.float(${program.target}, "Account Profit Target ($)")
consistencyPct    = input.float(${program.consistencyPct}, "Consistency Cap (%)", minval=5, maxval=100)
safetyBuffer      = input.float(0.95, "Safety Buffer (0.95 = 5% cushion)", minval=0.80, maxval=1.0, step=0.01)

float dailyProfitCap = useConsistency and consistencyPct < 100 ? math.floor(accountTarget * (consistencyPct / 100.0) * safetyBuffer) : 0.0

// ── Session & RTH VWAP ───────────────────────────────────────────────────────
bool inEntryWindow = not na(time(timeframe.period, "${startHHMM}-${lastHHMM}:23456", "America/New_York"))
bool inRTH         = not na(time(timeframe.period, "0930-${flatHHMM}:23456", "America/New_York"))
bool newSession    = ta.change(time("D", "America/New_York")) != 0

float vwapVal = ta.vwap(hlc3)
plot(vwapVal, "RTH VWAP", color=color.new(#3b82f6, 0), linewidth=2)

// ── Per-Day Realized P&L & Consistency Tracker ───────────────────────────────
var float dayStartNet = 0.0
var int   dayTrades   = 0
var int   lossStreak  = 0
var bool  dayHalted   = false

if newSession
    dayStartNet := strategy.netprofit
    dayTrades   := 0
    lossStreak  := 0
    dayHalted   := false

float dayPnl = strategy.netprofit - dayStartNet
if strategy.closedtrades > strategy.closedtrades[1]
    float lastPnl = strategy.closedtrades.profit(strategy.closedtrades - 1)
    dayTrades  += 1
    lossStreak := lastPnl < 0 ? lossStreak + 1 : 0
    if stopAfterLosses > 0 and lossStreak >= stopAfterLosses
        dayHalted := true
    if dailyLossStop > 0 and dayPnl <= -dailyLossStop
        dayHalted := true
    if dailyProfitCap > 0 and dayPnl >= dailyProfitCap - 15
        dayHalted := true

// ── Strategy Signal Logic ────────────────────────────────────────────────────
bool  longSignal  = false
bool  shortSignal = false
float longStop    = na
float shortStop   = na

${signalBlock}

// ── Consistency-Guarded Execution ────────────────────────────────────────────
bool canEnter = strategy.position_size == 0 and inEntryWindow and not dayHalted and dayTrades < maxTradesPerDay
float remainingBudget = dailyProfitCap > 0 ? (dailyProfitCap - dayPnl) : 1e9

var float activeStop   = na
var float activeTarget = na
var float activeRisk   = na
var bool  beMoved      = false

if canEnter and (longSignal or shortSignal)
    bool  isLong = longSignal
    float dir    = isLong ? 1.0 : -1.0
    float entry  = close
    float rawStp = isLong ? longStop : shortStop
    float risk   = math.max(minStopPts, (entry - rawStp) * dir)
    if risk <= maxStopPts
        float targetPts = risk * targetR
        int   qty       = baseContracts
        bool  skipCap   = false

        // Dynamically scale contracts or clamp take-profit to stay inside daily consistency cap
        if dailyProfitCap > 0
            if remainingBudget <= feeRT + pointValue * syminfo.mintick * 4
                dayHalted := true
                skipCap   := true
            else
                float perContractNet = targetPts * pointValue - feeRT
                if perContractNet * qty > remainingBudget
                    int maxFullRQty = perContractNet > 0 ? math.floor(remainingBudget / perContractNet) : 0
                    if maxFullRQty >= 1
                        qty := math.min(qty, maxFullRQty)
                    else
                        qty := 1
                        float clampedPts = math.floor(((remainingBudget + feeRT) / pointValue) / syminfo.mintick) * syminfo.mintick
                        if clampedPts < risk * 0.75
                            dayHalted := true
                            skipCap   := true
                        else
                            targetPts := clampedPts

        if not skipCap
            activeStop   := entry - dir * risk
            activeTarget := entry + dir * targetPts
            activeRisk   := risk
            beMoved      := false
            if isLong and ${cfg.direction === "short" ? "false" : "true"}
                strategy.entry("Long", strategy.long, qty=qty)
            else if not isLong and ${cfg.direction === "long" ? "false" : "true"}
                strategy.entry("Short", strategy.short, qty=qty)

// Manage stops, targets, break-even, and EOD flat
if strategy.position_size != 0
    if breakEvenR > 0 and not beMoved and not na(activeRisk)
        float openPts = strategy.position_size > 0 ? (high - strategy.position_avg_price) : (strategy.position_avg_price - low)
        if openPts >= activeRisk * breakEvenR
            activeStop := strategy.position_avg_price
            beMoved    := true
    strategy.exit("Exit", from_entry=strategy.position_size > 0 ? "Long" : "Short", stop=activeStop, limit=activeTarget)

if not inRTH and strategy.position_size != 0
    strategy.close_all(comment="EOD Flat")

// ── Live Consistency Guard HUD Table ─────────────────────────────────────────
var table hud = table.new(position.top_right, 2, 3, bgcolor=color.new(#0a0c10, 12), border_color=color.new(color.white, 85), border_width=1)
if barstate.islast
    table.cell(hud, 0, 0, "Consistency Guard", text_color=color.gray, text_size=size.small)
    table.cell(hud, 1, 0, dailyProfitCap > 0 ? "ON (<= $" + str.tostring(dailyProfitCap, "#") + "/d)" : "OFF", text_color=dailyProfitCap > 0 ? #4ade80 : color.gray, text_size=size.small)
    table.cell(hud, 0, 1, "Today Realized", text_color=color.gray, text_size=size.small)
    table.cell(hud, 1, 1, "$" + str.tostring(dayPnl, "#.##"), text_color=dayPnl >= 0 ? #4ade80 : #f87171, text_size=size.small)
    table.cell(hud, 0, 2, "Remaining Cap", text_color=color.gray, text_size=size.small)
    table.cell(hud, 1, 2, dailyProfitCap > 0 ? "$" + str.tostring(math.max(0.0, remainingBudget), "#") : "No cap", text_color=remainingBudget <= 50 ? #facc15 : color.white, text_size=size.small)
`;
}
