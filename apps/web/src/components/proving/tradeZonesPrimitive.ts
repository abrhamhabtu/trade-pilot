import type {
  AutoscaleInfo,
  ISeriesApi,
  ISeriesPrimitive,
  ISeriesPrimitiveAxisView,
  ISeriesPrimitivePaneRenderer,
  ISeriesPrimitivePaneView,
  Logical,
  SeriesAttachedParameter,
  SeriesPrimitivePaneViewZOrder,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import type { SimTrade } from "@/lib/proving/engine";

export interface MappedTradeZone {
  trade: SimTrade;
  fromTime: UTCTimestamp;
  toTime: UTCTimestamp;
  exitTime: UTCTimestamp;
  /** True while bar-by-bar replay is mid-trade before exit bar is reached. */
  inFlight?: boolean;
}

interface ProjectedZone {
  trade: SimTrade;
  inFlight: boolean;
  x1: number;
  x2: number;
  xExit: number;
  yEntry: number;
  yExit: number;
  yTarget: number;
  yStop: number;
  focused: boolean;
  dimmed: boolean;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    radius?: number;
    bg: string;
    border: string;
    shadow?: boolean;
  },
) {
  const rx = Math.round(x) + 0.5;
  const ry = Math.round(y) + 0.5;
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.save();
  if (opts.shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
  }
  roundRect(ctx, rx, ry, rw, rh, opts.radius ?? 6);
  ctx.fillStyle = opts.bg;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = opts.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function fmtMoney(n: number): string {
  return `${n >= 0 ? "+" : "-"}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
}

function fmtR(r: number): string {
  return `${r >= 0 ? "+" : ""}${r.toFixed(1)}R`;
}

function fmtPrice(px: number): string {
  return px.toFixed(2);
}

class AxisTagView implements ISeriesPrimitiveAxisView {
  private _coord = -10000;
  private _text = "";
  private _bg = "#27272a";
  private _fg = "#ffffff";

  update(coord: number | null, text: string, bg: string, fg: string) {
    this._coord = coord ?? -10000;
    this._text = text;
    this._bg = bg;
    this._fg = fg;
  }

  coordinate() {
    return this._coord;
  }
  text() {
    return this._text;
  }
  textColor() {
    return this._fg;
  }
  backColor() {
    return this._bg;
  }
  visible() {
    return this._coord > -5000;
  }
  tickVisible() {
    return this._coord > -5000;
  }
}

class ZonesBackgroundRenderer implements ISeriesPrimitivePaneRenderer {
  constructor(private readonly getZones: () => ProjectedZone[]) {}

  draw(target: Parameters<ISeriesPrimitivePaneRenderer["draw"]>[0]) {
    const zones = this.getZones();
    if (!zones.length) return;

    target.useMediaCoordinateSpace(({ context: ctx }) => {
      for (const z of zones) {
        const xLeft = Math.round(Math.min(z.x1, z.x2));
        const rawWidth = Math.abs(z.x2 - z.x1);
        const w = Math.round(Math.max(rawWidth, 42));

        const profitTop = Math.min(z.yEntry, z.yTarget);
        const profitH = Math.abs(z.yTarget - z.yEntry);
        const riskTop = Math.min(z.yEntry, z.yStop);
        const riskH = Math.abs(z.yStop - z.yEntry);

        const alphaScale = z.dimmed ? 0.28 : z.focused ? 1.18 : 0.96;

        ctx.save();

        // Profit zone (vertical emerald gradient, richer toward target)
        if (profitH > 0.5) {
          const grad = ctx.createLinearGradient(0, z.yTarget, 0, z.yEntry);
          grad.addColorStop(0, `rgba(34, 197, 94, ${0.24 * alphaScale})`);
          grad.addColorStop(1, `rgba(34, 197, 94, ${0.09 * alphaScale})`);
          ctx.fillStyle = grad;
          ctx.fillRect(xLeft, profitTop, w, profitH);

          // Crisp outer target line
          ctx.strokeStyle = `rgba(74, 222, 128, ${Math.min(0.95, 0.72 * alphaScale)})`;
          ctx.lineWidth = z.focused ? 1.75 : 1.2;
          ctx.beginPath();
          ctx.moveTo(xLeft, Math.round(z.yTarget) + 0.5);
          ctx.lineTo(xLeft + w, Math.round(z.yTarget) + 0.5);
          ctx.stroke();
        }

        // Risk zone (vertical rose gradient, richer toward stop)
        if (riskH > 0.5) {
          const grad = ctx.createLinearGradient(0, z.yStop, 0, z.yEntry);
          grad.addColorStop(0, `rgba(239, 68, 68, ${0.22 * alphaScale})`);
          grad.addColorStop(1, `rgba(239, 68, 68, ${0.08 * alphaScale})`);
          ctx.fillStyle = grad;
          ctx.fillRect(xLeft, riskTop, w, riskH);

          // Crisp outer stop line
          ctx.strokeStyle = `rgba(248, 113, 113, ${Math.min(0.95, 0.72 * alphaScale)})`;
          ctx.lineWidth = z.focused ? 1.75 : 1.2;
          ctx.beginPath();
          ctx.moveTo(xLeft, Math.round(z.yStop) + 0.5);
          ctx.lineTo(xLeft + w, Math.round(z.yStop) + 0.5);
          ctx.stroke();
        }

        // Crisp subtle frame on focused box
        if (z.focused) {
          const boxTop = Math.round(Math.min(z.yTarget, z.yStop, z.yEntry)) + 0.5;
          const boxBottom = Math.round(Math.max(z.yTarget, z.yStop, z.yEntry)) + 0.5;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
          ctx.lineWidth = 1;
          ctx.strokeRect(xLeft + 0.5, boxTop, w - 1, Math.max(1, boxBottom - boxTop));
        }

        // Crisp entry divider line
        const yEntrySnap = Math.round(z.yEntry) + 0.5;
        ctx.strokeStyle = `rgba(255, 255, 255, ${z.dimmed ? 0.22 : z.focused ? 0.92 : 0.68})`;
        ctx.lineWidth = z.focused ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(xLeft, yEntrySnap);
        ctx.lineTo(xLeft + w, yEntrySnap);
        ctx.stroke();

        ctx.restore();
      }
    });
  }
}

class ZonesForegroundRenderer implements ISeriesPrimitivePaneRenderer {
  constructor(private readonly getZones: () => ProjectedZone[]) {}

  draw(target: Parameters<ISeriesPrimitivePaneRenderer["draw"]>[0]) {
    const zones = this.getZones();
    if (!zones.length) return;

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const clampX = (x: number, w: number) => Math.max(8, Math.min(mediaSize.width - w - 8, x));

      for (const z of zones) {
        const { trade, inFlight } = z;
        const isLong = trade.side === "long";
        const isWin = trade.pnl >= 0;
        const alpha = z.dimmed ? 0.3 : 1;
        const xLeft = Math.min(z.x1, z.x2);
        const w = Math.max(Math.abs(z.x2 - z.x1), 42);
        const xRight = xLeft + w;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Dashed diagonal entry -> exit trajectory line
        if (!inFlight && trade.exit !== "open") {
          ctx.strokeStyle = isWin ? "rgba(74, 222, 128, 0.92)" : "rgba(248, 113, 113, 0.92)";
          ctx.lineWidth = z.focused ? 2 : 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(z.x1, z.yEntry);
          ctx.lineTo(z.xExit, z.yExit);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Entry anchor dot
        ctx.beginPath();
        ctx.arc(z.x1, z.yEntry, z.focused ? 5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = isLong ? "#22c55e" : "#ef4444";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#090b0f";
        ctx.stroke();

        // Crisp high-contrast Entry Pill (▲ LONG 4)
        const entryText = `${isLong ? "▲" : "▼"} ${isLong ? "LONG" : "SHORT"} ${trade.qty}`;
        ctx.font = "700 11.5px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
        const entryW = Math.ceil(ctx.measureText(entryText).width) + 18;
        const entryH = 23;
        const entryPillX = clampX(z.x1 - entryW / 2, entryW);
        const entryPillY = isLong ? Math.max(z.yEntry, z.yStop) + 9 : Math.min(z.yEntry, z.yStop) - entryH - 9;

        drawPill(ctx, entryPillX, entryPillY, entryW, entryH, {
          radius: 7,
          bg: isLong ? "rgba(9, 28, 18, 0.96)" : "rgba(36, 12, 14, 0.96)",
          border: isLong ? "rgba(74, 222, 128, 0.78)" : "rgba(248, 113, 113, 0.78)",
          shadow: true,
        });

        ctx.fillStyle = isLong ? "#bbf7d0" : "#fecaca";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(entryText, Math.round(entryPillX + entryW / 2), Math.round(entryPillY + entryH / 2) + 0.5);

        // Exit anchor + Crisp Outcome Pill (✓ +$940 · +2.0R)
        let exitPillX = -1000;
        let exitPillY = -1000;
        let exitW = 0;
        let exitH = 25;

        if (!inFlight && trade.exit !== "open") {
          ctx.beginPath();
          ctx.arc(z.xExit, z.yExit, z.focused ? 5 : 4, 0, Math.PI * 2);
          ctx.fillStyle = isWin ? "#22c55e" : "#ef4444";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#090b0f";
          ctx.stroke();

          const icon = trade.exit === "breakeven" ? "=" : isWin ? "✓" : "×";
          const exitLabel = `${icon} ${fmtMoney(trade.pnl)} (${fmtR(trade.r)})`;
          ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, monospace";
          exitW = Math.ceil(ctx.measureText(exitLabel).width) + 20;
          exitPillX = clampX(z.xExit - exitW / 2, exitW);
          const placeAbove = isLong ? isWin : !isWin;
          exitPillY = placeAbove
            ? Math.min(z.yExit, z.yTarget, z.yStop) - exitH - 9
            : Math.max(z.yExit, z.yStop, z.yTarget) + 9;

          // Prevent collision with entry pill on short-duration trades
          const horizOverlap = exitPillX < entryPillX + entryW + 6 && exitPillX + exitW + 6 > entryPillX;
          const vertOverlap = exitPillY < entryPillY + entryH + 6 && exitPillY + exitH + 6 > entryPillY;
          if (horizOverlap && vertOverlap) {
            exitPillY = placeAbove ? entryPillY - exitH - 6 : entryPillY + entryH + 6;
          }

          drawPill(ctx, exitPillX, exitPillY, exitW, exitH, {
            radius: 7,
            bg: isWin ? "#16a34a" : "#dc2626",
            border: isWin ? "rgba(187, 247, 208, 0.85)" : "rgba(254, 202, 202, 0.78)",
            shadow: true,
          });

          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(exitLabel, Math.round(exitPillX + exitW / 2), Math.round(exitPillY + exitH / 2) + 0.5);
        }

        // High-contrast floating TARGET & STOP callout tags (anchored cleanly to the right edge of the box)
        // Drawn on the focused trade, or when there is only one trade in the session
        if (!z.dimmed && (z.focused || zones.length === 1)) {
          const riskPts = Math.abs(trade.entryPx - trade.stopPx);
          const rewardPts = Math.abs(trade.targetPx - trade.entryPx);
          const plannedR = riskPts > 0 ? rewardPts / riskPts : 0;

          ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
          const tagH = 21;

          // TARGET tag placed right outside the right border of the target line
          const tpText = `TARGET +${rewardPts.toFixed(1)} pts · ${plannedR.toFixed(1)}R`;
          const tpW = Math.ceil(ctx.measureText(tpText).width) + 16;
          const tpX = clampX(xRight + 8, tpW);
          let tpY = Math.round(z.yTarget - tagH / 2);

          // Avoid overlapping exit pill if exit pill sits right beside it
          if (tpX < exitPillX + exitW + 6 && tpX + tpW + 6 > exitPillX && tpY < exitPillY + exitH + 4 && tpY + tagH + 4 > exitPillY) {
            tpY = z.yTarget < z.yEntry ? Math.round(z.yTarget + 6) : Math.round(z.yTarget - tagH - 6);
          }

          drawPill(ctx, tpX, tpY, tpW, tagH, {
            radius: 6,
            bg: "rgba(9, 26, 17, 0.94)",
            border: "rgba(74, 222, 128, 0.65)",
            shadow: true,
          });
          ctx.fillStyle = "#86efac";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tpText, Math.round(tpX + tpW / 2), Math.round(tpY + tagH / 2) + 0.5);

          // STOP tag placed right outside the right border of the stop line
          const slText = `STOP -${riskPts.toFixed(1)} pts · 1.0R`;
          const slW = Math.ceil(ctx.measureText(slText).width) + 16;
          const slX = clampX(xRight + 8, slW);
          let slY = Math.round(z.yStop - tagH / 2);

          if (slX < entryPillX + entryW + 6 && slX + slW + 6 > entryPillX && slY < entryPillY + entryH + 4 && slY + tagH + 4 > entryPillY) {
            slY = z.yStop > z.yEntry ? Math.round(z.yStop - tagH - 6) : Math.round(z.yStop + 6);
          }

          drawPill(ctx, slX, slY, slW, tagH, {
            radius: 6,
            bg: "rgba(34, 11, 13, 0.94)",
            border: "rgba(248, 113, 113, 0.65)",
            shadow: true,
          });
          ctx.fillStyle = "#fca5a5";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(slText, Math.round(slX + slW / 2), Math.round(slY + tagH / 2) + 0.5);
        }

        ctx.restore();
      }
    });
  }
}

class ZonesPaneView implements ISeriesPrimitivePaneView {
  constructor(
    private readonly _zOrder: SeriesPrimitivePaneViewZOrder,
    private readonly _renderer: ISeriesPrimitivePaneRenderer,
  ) {}

  zOrder(): SeriesPrimitivePaneViewZOrder {
    return this._zOrder;
  }

  renderer(): ISeriesPrimitivePaneRenderer {
    return this._renderer;
  }
}

/**
 * TradingView-style Long/Short Position Tool primitive for lightweight-charts.
 * Draws gradient emerald target & rose stop boxes behind candles, crisp entry
 * dividers, dashed entry-to-exit trajectories, high-contrast glass pill labels
 * (LONG/SHORT, TARGET, STOP, outcome), and clean right-axis TP / IN / SL tags.
 */
export class TradeZonesPrimitive implements ISeriesPrimitive<Time> {
  private _chart: SeriesAttachedParameter<Time>["chart"] | null = null;
  private _series: ISeriesApi<"Candlestick", Time> | null = null;
  private _requestUpdate: (() => void) | null = null;

  private _items: MappedTradeZone[] = [];
  private _selectedId: string | null = null;
  private _visible = true;
  private _projected: ProjectedZone[] = [];

  private readonly _bgView: ZonesPaneView;
  private readonly _fgView: ZonesPaneView;
  private readonly _tpAxis = new AxisTagView();
  private readonly _entryAxis = new AxisTagView();
  private readonly _slAxis = new AxisTagView();
  private readonly _axisViews: readonly ISeriesPrimitiveAxisView[];

  constructor(items: MappedTradeZone[], selectedId: string | null, visible = true) {
    this._items = items;
    this._selectedId = selectedId;
    this._visible = visible;
    this._bgView = new ZonesPaneView("bottom", new ZonesBackgroundRenderer(() => this._projected));
    this._fgView = new ZonesPaneView("top", new ZonesForegroundRenderer(() => this._projected));
    this._axisViews = [this._tpAxis, this._entryAxis, this._slAxis];
  }

  attached(param: SeriesAttachedParameter<Time>) {
    this._chart = param.chart;
    this._series = param.series as ISeriesApi<"Candlestick", Time>;
    this._requestUpdate = param.requestUpdate;
    this.updateAllViews();
  }

  detached() {
    this._chart = null;
    this._series = null;
    this._requestUpdate = null;
  }

  setState(items: MappedTradeZone[], selectedId: string | null, visible: boolean) {
    this._items = items;
    this._selectedId = selectedId;
    this._visible = visible;
    this.updateAllViews();
    this._requestUpdate?.();
  }

  updateAllViews() {
    if (!this._chart || !this._series || !this._visible || !this._items.length) {
      this._projected = [];
      this._tpAxis.update(null, "", "", "");
      this._entryAxis.update(null, "", "", "");
      this._slAxis.update(null, "", "", "");
      return;
    }

    const ts = this._chart.timeScale();
    const s = this._series;
    const hasSelection = this._selectedId != null && this._items.some((i) => i.trade.id === this._selectedId);

    const out: ProjectedZone[] = [];
    for (const item of this._items) {
      const x1 = ts.timeToCoordinate(item.fromTime);
      const x2 = ts.timeToCoordinate(item.toTime);
      const xExit = ts.timeToCoordinate(item.exitTime);
      const yEntry = s.priceToCoordinate(item.trade.entryPx);
      const yExit = s.priceToCoordinate(item.trade.exitPx);
      const yTarget = s.priceToCoordinate(item.trade.targetPx);
      const yStop = s.priceToCoordinate(item.trade.stopPx);

      if (x1 == null || x2 == null || yEntry == null || yTarget == null || yStop == null) continue;
      const focused = hasSelection && item.trade.id === this._selectedId;
      out.push({
        trade: item.trade,
        inFlight: Boolean(item.inFlight),
        x1,
        x2,
        xExit: xExit ?? x2,
        yEntry,
        yExit: yExit ?? yEntry,
        yTarget,
        yStop,
        focused,
        dimmed: hasSelection && !focused,
      });
    }
    this._projected = out;

    // Crisp TP / Entry / SL right-axis tags for focused trade (or sole trade)
    const active = hasSelection
      ? out.find((z) => z.focused)
      : out.length === 1
        ? out[0]
        : null;

    if (active) {
      this._tpAxis.update(active.yTarget, `TP ${fmtPrice(active.trade.targetPx)}`, "#22c55e", "#052e16");
      this._entryAxis.update(active.yEntry, `IN ${fmtPrice(active.trade.entryPx)}`, "#f4f4f5", "#09090b");
      this._slAxis.update(active.yStop, `SL ${fmtPrice(active.trade.stopPx)}`, "#ef4444", "#ffffff");
    } else {
      this._tpAxis.update(null, "", "", "");
      this._entryAxis.update(null, "", "", "");
      this._slAxis.update(null, "", "", "");
    }
  }

  paneViews(): readonly ISeriesPrimitivePaneView[] {
    return [this._bgView, this._fgView];
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this._axisViews;
  }

  autoscaleInfo(_startTimePoint: Logical, _endTimePoint: Logical): AutoscaleInfo | null {
    if (!this._visible || !this._items.length) return null;
    const active = this._selectedId
      ? this._items.filter((i) => i.trade.id === this._selectedId)
      : this._items;
    if (!active.length) return null;

    let minValue = Infinity;
    let maxValue = -Infinity;
    for (const { trade } of active) {
      minValue = Math.min(minValue, trade.stopPx, trade.targetPx, trade.entryPx);
      maxValue = Math.max(maxValue, trade.stopPx, trade.targetPx, trade.entryPx);
    }
    if (!Number.isFinite(minValue) || !Number.isFinite(maxValue)) return null;
    const pad = (maxValue - minValue) * 0.22;
    return { priceRange: { minValue: minValue - pad, maxValue: maxValue + pad } };
  }
}
