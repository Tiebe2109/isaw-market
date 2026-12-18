import { useMemo, useState } from 'react';
import { ArrowUpRight, Package, TrendingUp, Clock, AlertCircle } from 'lucide-react';
import type {
  SellerAnalyticsDayPoint,
  SellerAnalyticsResponse,
} from '../types';
import { formatETB } from '../lib/api';
import { useI18n, type LanguageCode } from '../lib/i18n';
import {
  useExtraTranslations,
  tStatus,
  tPaymentMethod,
} from '../lib/amharicHelpers';

interface SellerDashboardTabProps {
  analytics: SellerAnalyticsResponse | null;
  loading: boolean;
  days: 7 | 14 | 30 | 90;
  onDaysChange: (days: 7 | 14 | 30 | 90) => void;
  onGoToShipments: (filter?: 'all' | 'waiting' | 'fleet') => void;
  onGoToProducts: () => void;
  onCreateProduct: () => void;
}

const DAY_VALUES: Array<7 | 14 | 30 | 90> = [7, 14, 30, 90];

function formatCompactETB(val: number, lang: LanguageCode): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}${lang === 'am' ? 'ሚ' : 'M'}`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}${lang === 'am' ? 'ሺ' : 'k'}`;
  return String(Math.round(val));
}

function niceScaleMax(rawMax: number, minimum = 1000): number {
  const target = Math.max(rawMax, minimum);
  const magnitude = Math.pow(10, Math.floor(Math.log10(target)));
  const fraction = target / magnitude;
  let niceFraction = 1;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * magnitude;
}

function pickTickIndices(length: number): Set<number> {
  const set = new Set<number>();
  if (length <= 0) return set;
  if (length <= 8) {
    for (let i = 0; i < length; i++) set.add(i);
    return set;
  }
  const step = Math.ceil((length - 1) / 5);
  for (let i = 0; i < length; i += step) {
    set.add(i);
  }
  set.add(length - 1);
  return set;
}

const STATUS_DOT_COLORS: Record<string, string> = {
  awaiting_payment: '#D97706',
  waiting_seller_shipment: '#EA580C',
  in_fleet: '#0F766E',
  delivered: '#059669',
  cancelled: '#DC2626',
};

export function SellerDashboardTab({
  analytics,
  loading,
  days,
  onDaysChange,
  onGoToShipments,
  onGoToProducts,
  onCreateProduct,
}: SellerDashboardTabProps) {
  const { lang, translateCategory } = useI18n();
  const extra = useExtraTranslations();
  const sd = extra.seller.dashboard;
  const isAm = lang === 'am';

  const [salesMode, setSalesMode] = useState<'total' | 'split'>('split');
  const [hoveredSalesIdx, setHoveredSalesIdx] = useState<number | null>(null);
  const [hoveredPendingIdx, setHoveredPendingIdx] = useState<number | null>(null);

  const series = analytics?.daily_series || [];

  const tickIndices = useMemo(() => pickTickIndices(series.length), [series.length]);

  const activeSalesPoint: SellerAnalyticsDayPoint | null = useMemo(() => {
    if (series.length === 0) return null;
    if (hoveredSalesIdx !== null && series[hoveredSalesIdx]) return series[hoveredSalesIdx];
    const latestWithData = [...series].reverse().find((d) => d.sales_etb > 0 || d.total_orders > 0);
    return latestWithData || series[series.length - 1];
  }, [series, hoveredSalesIdx]);

  const activePendingPoint: SellerAnalyticsDayPoint | null = useMemo(() => {
    if (series.length === 0) return null;
    if (hoveredPendingIdx !== null && series[hoveredPendingIdx]) return series[hoveredPendingIdx];
    const latestPending = [...series]
      .reverse()
      .find((d) => d.pending_orders > 0 || d.delivered_orders > 0 || d.need_to_pack > 0);
    return latestPending || series[series.length - 1];
  }, [series, hoveredPendingIdx]);

  if (loading && !analytics) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label={sd.title}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-neutral-200 rounded-xl p-5 space-y-2.5 animate-pulse"
            >
              <div className="h-3 w-24 bg-neutral-200 rounded" />
              <div className="h-7 w-32 bg-neutral-200 rounded" />
              <div className="h-3 w-40 bg-neutral-100 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-6 h-80 animate-pulse" />
          <div className="bg-white border border-neutral-200 rounded-xl p-6 h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-3">
        <p className="text-sm font-semibold text-neutral-900">
          {isAm ? 'ትንታኔውን አሁን መጫን አልተቻለም።' : 'Analytics could not be loaded right now.'}
        </p>
        <p className="text-xs text-neutral-500">
          {isAm
            ? 'ከላይ ያለውን የማደሻ ቁልፍ ይጫኑ ወይም ወደ መላኪያዎች ይሂዱ።'
            : 'Use the refresh button above or switch to Shipment Queue.'}
        </p>
      </div>
    );
  }

  const { summary, status_breakdown, payment_breakdown, top_products } = analytics;
  const hasAnyWindowOrders = summary.total_orders > 0 || summary.cancelled_count > 0;
  const hasAllTimeOrders = summary.all_time_orders > 0;

  // Sales chart geometry (SVG viewBox 640x240)
  const chartW = 640;
  const chartH = 230;
  const padL = 52;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxDailySales = Math.max(
    0,
    ...series.map((d) => Math.max(d.sales_etb, d.delivered_etb + d.pending_etb))
  );
  const yMaxSales = niceScaleMax(maxDailySales, 2000);
  const salesTicks = [0, yMaxSales * 0.5, yMaxSales];

  // Pending order trends geometry
  const maxDailyOrders = Math.max(
    0,
    ...series.map((d) =>
      Math.max(d.pending_orders, d.delivered_orders, d.need_to_pack + d.awaiting_payment + d.in_fleet)
    )
  );
  const yMaxOrders = Math.max(4, Math.ceil(maxDailyOrders * 1.25));
  const orderTicks = [0, Math.round(yMaxOrders / 2), yMaxOrders];

  const colCount = Math.max(1, series.length);
  const colStep = plotW / colCount;
  const barWidth = Math.max(4, Math.min(26, colStep * 0.58));

  const salesPoints = series.map((d, idx) => {
    const cx = padL + idx * colStep + colStep / 2;
    const cy = padT + plotH - (d.sales_etb / yMaxSales) * plotH;
    return { cx, cy, d };
  });

  const salesLinePath = salesPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`)
    .join(' ');
  const salesAreaPath =
    salesPoints.length > 0
      ? `${salesLinePath} L ${salesPoints[salesPoints.length - 1].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${salesPoints[0].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const pendingLinePoints = series.map((d, idx) => {
    const cx = padL + idx * colStep + colStep / 2;
    const pendingVal = d.pending_orders;
    const deliveredVal = d.delivered_orders;
    return {
      cx,
      yPending: padT + plotH - (pendingVal / yMaxOrders) * plotH,
      yDelivered: padT + plotH - (deliveredVal / yMaxOrders) * plotH,
      d,
    };
  });

  const pendingPath = pendingLinePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.yPending.toFixed(1)}`)
    .join(' ');
  const pendingAreaPath =
    pendingLinePoints.length > 0
      ? `${pendingPath} L ${pendingLinePoints[pendingLinePoints.length - 1].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pendingLinePoints[0].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const deliveredOrdersPath = pendingLinePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.yDelivered.toFixed(1)}`)
    .join(' ');

  const totalPipelineItems = status_breakdown.reduce((acc, row) => acc + row.count, 0);
  const topProductMaxRev = Math.max(1, ...top_products.map((p) => p.revenue_etb));

  return (
    <div className="space-y-6">
      {/* Toolbar: Window description + Date range selector + Quick queue jump */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-neutral-200 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-2 text-xs text-neutral-600 flex-wrap">
          <span className="font-semibold text-neutral-900">{sd.title}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {analytics.start_date} {isAm ? 'እስከ' : 'to'} {analytics.end_date}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {summary.active_products_count} {sd.activeListingsSuffix}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {summary.need_to_pack_count > 0 && (
            <button
              type="button"
              onClick={() => onGoToShipments('waiting')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5 text-amber-700" />
              <span className="tabular-nums">
                {summary.need_to_pack_count} {sd.readyToPack}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}

          <div
            className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg"
            role="group"
            aria-label={sd.title}
          >
            {DAY_VALUES.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onDaysChange(val)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  days === val
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {val}
                {sd.daysSuffixShort}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">
            {sd.grossSales} ({days}
            {sd.daysSuffixShort})
          </div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1.5">
            {formatETB(summary.gross_sales, lang)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5 tabular-nums">
            {summary.units_sold} {sd.unitsSuffix} · {summary.total_orders} {sd.ordersSuffix}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sd.deliveredRevenue}</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1.5">
            {formatETB(summary.delivered_revenue, lang)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5 tabular-nums">
            {summary.delivered_count} {sd.itemsDelivered} · {summary.fulfillment_rate}% {sd.rateSuffix}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sd.pendingEscrow}</div>
          <div className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1.5">
            {formatETB(summary.pending_escrow_revenue, lang)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5 tabular-nums">
            {summary.need_to_pack_count} {sd.toPack} · {summary.in_fleet_count} {sd.inFleet}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sd.openPending}</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1.5">
            {summary.pending_orders_count}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5 tabular-nums">
            {summary.awaiting_payment_count} {sd.paymentGate} · {sd.avgPrefix}{' '}
            {formatETB(summary.avg_order_value, lang)}
          </div>
        </div>
      </div>

      {/* Window notice when zero orders exist in timeframe */}
      {!hasAnyWindowOrders && (
        <div className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-neutral-900">
              {hasAllTimeOrders
                ? isAm
                  ? `ባለፉት ${days} ቀናት ውስጥ የተመዘገበ ትዕዛዝ የለም`
                  : `No orders recorded in the last ${days} days`
                : sd.noOrdersYet}
            </div>
            <p className="text-xs text-neutral-500">
              {hasAllTimeOrders
                ? isAm
                  ? `${summary.all_time_orders} የቀድሞ ትዕዛዞች አሉዎት። የቀድሞ ሽያጭን ለማየት ሰፋ ያለ ጊዜ ይምረጡ።`
                  : `You have ${summary.all_time_orders} historical order(s). Switch to a wider window to view earlier sales trends.`
                : isAm
                ? 'ገዢዎች ከሱቅዎ ሲያዙ የዕለት ሽያጭ እና የትዕዛዝ ሂደት እዚህ በራሱ ይታያል።'
                : 'Once buyers order items from your storefront, daily sales volume and pending order backlog trends will chart here automatically.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {hasAllTimeOrders && days < 30 ? (
              <button
                type="button"
                onClick={() => onDaysChange(30)}
                className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
              >
                {sd.view30Days}
              </button>
            ) : (
              <button
                type="button"
                onClick={onCreateProduct}
                className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
              >
                {sd.createListing}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Charts Row: Sales Revenue & Pending Order Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Sales Revenue Analytics */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#C2410C]" />
                {sd.salesRevenueTrend}
              </h2>
              {activeSalesPoint ? (
                <p className="text-xs text-neutral-500 mt-1 font-mono tabular-nums">
                  {activeSalesPoint.label}:{' '}
                  <span className="text-neutral-900 font-semibold">
                    {formatETB(activeSalesPoint.sales_etb, lang)}
                  </span>{' '}
                  · {activeSalesPoint.total_orders} {sd.ordersSuffix} · {activeSalesPoint.units_sold}{' '}
                  {sd.unitsSuffix}
                </p>
              ) : (
                <p className="text-xs text-neutral-500 mt-1">{sd.dailyGrossLegend}</p>
              )}
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setSalesMode('split')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  salesMode === 'split'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-600'
                }`}
              >
                {sd.deliveredVsPending}
              </button>
              <button
                type="button"
                onClick={() => setSalesMode('total')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  salesMode === 'total'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-600'
                }`}
              >
                {sd.totalTrend}
              </button>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-56 select-none"
              role="img"
              aria-label={sd.salesRevenueTrend}
              onMouseLeave={() => setHoveredSalesIdx(null)}
            >
              <defs>
                <linearGradient id="ethioSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#EA580C" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#EA580C" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {salesTicks.map((val, tIdx) => {
                const y = padT + plotH - (val / yMaxSales) * plotH;
                return (
                  <g key={tIdx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E5E7EB"
                      strokeDasharray={tIdx === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-neutral-400 text-[10px] font-mono"
                    >
                      {formatCompactETB(val, lang)}
                    </text>
                  </g>
                );
              })}

              {salesMode === 'total' ? (
                <>
                  {salesAreaPath && <path d={salesAreaPath} fill="url(#ethioSalesFill)" />}
                  {salesLinePath && (
                    <path
                      d={salesLinePath}
                      fill="none"
                      stroke="#EA580C"
                      strokeWidth="2.25"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}
                  {salesPoints.map((pt, idx) => {
                    const isHover = hoveredSalesIdx === idx;
                    return (
                      <g key={pt.d.date}>
                        {isHover && (
                          <line
                            x1={pt.cx}
                            y1={padT}
                            x2={pt.cx}
                            y2={padT + plotH}
                            stroke="#EA580C"
                            strokeOpacity="0.35"
                            strokeDasharray="3 3"
                          />
                        )}
                        {(pt.d.sales_etb > 0 || isHover) && (
                          <circle
                            cx={pt.cx}
                            cy={pt.cy}
                            r={isHover ? 4.5 : 3}
                            fill="#EA580C"
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                        )}
                      </g>
                    );
                  })}
                </>
              ) : (
                series.map((d, idx) => {
                  const cx = padL + idx * colStep + colStep / 2;
                  const x = cx - barWidth / 2;
                  const delH = (d.delivered_etb / yMaxSales) * plotH;
                  const pendH = (d.pending_etb / yMaxSales) * plotH;
                  const yDel = padT + plotH - delH;
                  const yPend = yDel - pendH;
                  const isHover = hoveredSalesIdx === idx;
                  return (
                    <g key={d.date}>
                      {isHover && (
                        <rect
                          x={padL + idx * colStep}
                          y={padT}
                          width={colStep}
                          height={plotH}
                          fill="#F3F4F6"
                        />
                      )}
                      {d.delivered_etb > 0 && (
                        <rect
                          x={x}
                          y={yDel}
                          width={barWidth}
                          height={Math.max(2, delH)}
                          rx={d.pending_etb > 0 ? 0 : 2}
                          fill="#EA580C"
                        />
                      )}
                      {d.pending_etb > 0 && (
                        <rect
                          x={x}
                          y={Math.min(padT + plotH - 2, yPend)}
                          width={barWidth}
                          height={Math.max(2, pendH)}
                          rx={2}
                          fill="#D97706"
                        />
                      )}
                    </g>
                  );
                })
              )}

              {/* X-axis Labels */}
              {series.map((d, idx) => {
                if (!tickIndices.has(idx)) return null;
                const cx = padL + idx * colStep + colStep / 2;
                return (
                  <text
                    key={`x-${d.date}`}
                    x={cx}
                    y={chartH - 10}
                    textAnchor="middle"
                    className="fill-neutral-500 text-[10px] font-mono"
                  >
                    {d.label}
                  </text>
                );
              })}

              {/* Interactive Hover Hitboxes */}
              {series.map((d, idx) => (
                <rect
                  key={`hit-${d.date}`}
                  x={padL + idx * colStep}
                  y={padT}
                  width={colStep}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSalesIdx(idx)}
                  onFocus={() => setHoveredSalesIdx(idx)}
                  tabIndex={0}
                  aria-label={`${d.label}: ${formatETB(d.sales_etb, lang)} (${d.total_orders})`}
                />
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-2 border-t border-neutral-100">
            <div className="flex items-center gap-4">
              {salesMode === 'split' ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#EA580C]" />
                    {sd.deliveredLegend} ({formatETB(summary.delivered_revenue, lang)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                    {sd.pendingEscrowLegend} ({formatETB(summary.pending_escrow_revenue, lang)})
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#EA580C]" />
                  {sd.dailyGrossLegend}
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {sd.maxPerDay} {formatETB(maxDailySales, lang)}
            </span>
          </div>
        </section>

        {/* Chart 2: Pending Order Trends */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                {sd.pendingOrderTrends}
              </h2>
              {activePendingPoint ? (
                <p className="text-xs text-neutral-500 mt-1 font-mono tabular-nums">
                  {activePendingPoint.label}:{' '}
                  <span className="text-amber-700 font-semibold">
                    {activePendingPoint.pending_orders} {sd.pendingSuffix}
                  </span>{' '}
                  ({activePendingPoint.need_to_pack} {sd.toPack} ·{' '}
                  {activePendingPoint.awaiting_payment} {sd.paymentGate} ·{' '}
                  {activePendingPoint.in_fleet} {sd.inFleet}) ·{' '}
                  {activePendingPoint.delivered_orders} {sd.deliveredLegend}
                </p>
              ) : (
                <p className="text-xs text-neutral-500 mt-1">
                  {sd.pendingOrdersLegend} · {sd.deliveredOrdersLegend}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onGoToShipments('waiting')}
              className="text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {sd.openQueue}
            </button>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-56 select-none"
              role="img"
              aria-label={sd.pendingOrderTrends}
              onMouseLeave={() => setHoveredPendingIdx(null)}
            >
              <defs>
                <linearGradient id="ethioPendingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D97706" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#D97706" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {orderTicks.map((val, tIdx) => {
                const y = padT + plotH - (val / yMaxOrders) * plotH;
                return (
                  <g key={tIdx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E5E7EB"
                      strokeDasharray={tIdx === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-neutral-400 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {pendingAreaPath && <path d={pendingAreaPath} fill="url(#ethioPendingFill)" />}

              {/* Delivered Orders comparison line */}
              {deliveredOrdersPath && (
                <path
                  d={deliveredOrdersPath}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Pending Orders main line */}
              {pendingPath && (
                <path
                  d={pendingPath}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {pendingLinePoints.map((pt, idx) => {
                const isHover = hoveredPendingIdx === idx;
                return (
                  <g key={pt.d.date}>
                    {isHover && (
                      <line
                        x1={pt.cx}
                        y1={padT}
                        x2={pt.cx}
                        y2={padT + plotH}
                        stroke="#D97706"
                        strokeOpacity="0.35"
                        strokeDasharray="3 3"
                      />
                    )}
                    {(pt.d.delivered_orders > 0 || isHover) && (
                      <circle
                        cx={pt.cx}
                        cy={pt.yDelivered}
                        r={isHover ? 4 : 2.75}
                        fill="#EA580C"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    {(pt.d.pending_orders > 0 || isHover) && (
                      <circle
                        cx={pt.cx}
                        cy={pt.yPending}
                        r={isHover ? 4.5 : 3}
                        fill="#D97706"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                  </g>
                );
              })}

              {/* X-axis Labels */}
              {series.map((d, idx) => {
                if (!tickIndices.has(idx)) return null;
                const cx = padL + idx * colStep + colStep / 2;
                return (
                  <text
                    key={`px-${d.date}`}
                    x={cx}
                    y={chartH - 10}
                    textAnchor="middle"
                    className="fill-neutral-500 text-[10px] font-mono"
                  >
                    {d.label}
                  </text>
                );
              })}

              {/* Interactive Hitboxes */}
              {series.map((d, idx) => (
                <rect
                  key={`phit-${d.date}`}
                  x={padL + idx * colStep}
                  y={padT}
                  width={colStep}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredPendingIdx(idx)}
                  onFocus={() => setHoveredPendingIdx(idx)}
                  tabIndex={0}
                  aria-label={`${d.label}: ${d.pending_orders} / ${d.delivered_orders}`}
                />
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-2 border-t border-neutral-100">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                {sd.pendingOrdersLegend}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t-2 border-dashed border-[#EA580C]" />
                {sd.deliveredOrdersLegend}
              </span>
            </div>
            <span className="font-mono tabular-nums">
              {summary.pending_orders_count} {sd.currentlyOpen}
            </span>
          </div>
        </section>
      </div>

      {/* Bottom Analytical Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fulfillment Pipeline & Payment Gate Mix */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-bold text-neutral-900">
              {sd.fulfillmentPipeline} ({days}
              {sd.daysSuffixShort})
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">{sd.pipelineSub}</p>
          </div>

          {/* Stacked Proportion Bar */}
          <div className="h-3 w-full rounded-md bg-neutral-100 overflow-hidden flex">
            {totalPipelineItems > 0 ? (
              status_breakdown
                .filter((s) => s.count > 0)
                .map((s) => (
                  <div
                    key={s.key}
                    style={{
                      width: `${(s.count / totalPipelineItems) * 100}%`,
                      backgroundColor: STATUS_DOT_COLORS[s.key] || '#6B7280',
                    }}
                    title={`${tStatus(s.key, lang) !== s.key ? tStatus(s.key, lang) : s.label}: ${s.count}`}
                  />
                ))
            ) : (
              <div className="w-full h-full bg-neutral-100" />
            )}
          </div>

          {/* Status Table */}
          <div className="divide-y divide-neutral-100 text-xs">
            {status_breakdown.map((row) => {
              const pct =
                totalPipelineItems > 0 ? Math.round((row.count / totalPipelineItems) * 100) : 0;
              const isActionable = row.key === 'waiting_seller_shipment' && row.count > 0;
              const translatedStatus = tStatus(row.key, lang);
              const displayLabel = isAm && translatedStatus !== row.key ? translatedStatus : row.label;
              return (
                <div
                  key={row.key}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: STATUS_DOT_COLORS[row.key] || '#6B7280' }}
                    />
                    <span className="font-medium text-neutral-800 truncate">{displayLabel}</span>
                    {isActionable && (
                      <button
                        type="button"
                        onClick={() => onGoToShipments('waiting')}
                        className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer shrink-0"
                      >
                        {sd.packNow}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                    <span className="text-neutral-500 w-10 text-right">{pct}%</span>
                    <span className="text-neutral-700 font-semibold w-14 text-right">
                      {row.count} {extra.storefront.itemsLabel}
                    </span>
                    <span className="text-neutral-900 font-semibold w-24 text-right">
                      {formatETB(row.revenue_etb, lang)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Payment Gate Mix */}
          <div className="pt-4 border-t border-neutral-200 space-y-2.5">
            <div className="text-xs font-semibold text-neutral-700">{sd.paymentMethodMix}</div>
            <div className="grid grid-cols-3 gap-3">
              {payment_breakdown.map((pm) => (
                <div
                  key={pm.method}
                  className="p-3 rounded-lg bg-neutral-50 border border-neutral-200"
                >
                  <div className="text-[11px] font-semibold text-neutral-600">
                    {tPaymentMethod(pm.method, lang)}
                  </div>
                  <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums mt-1">
                    {formatETB(pm.revenue_etb, lang)}
                  </div>
                  <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                    {pm.orders} {sd.ordersSuffix}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Top Performing Products */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-neutral-900">
                {sd.topProducts} ({days}
                {sd.daysSuffixShort})
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">{sd.topProductsSub}</p>
            </div>
            <button
              type="button"
              onClick={onGoToProducts}
              className="text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {sd.allProducts}
            </button>
          </div>

          {top_products.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-neutral-200 rounded-lg">
              <Package className="w-7 h-7 mx-auto text-neutral-300" />
              <p className="text-xs font-semibold text-neutral-700">{sd.noTopProducts}</p>
              <p className="text-[11px] text-neutral-500">{sd.topProductsSub}</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {top_products.map((prod) => {
                const widthPct = Math.max(6, Math.round((prod.revenue_etb / topProductMaxRev) * 100));
                const lowStock = prod.stock_qty <= 3;
                const displayName =
                  isAm && prod.name_am ? prod.name_am : prod.name_en;
                const displayCat = translateCategory(prod.category);
                return (
                  <div key={prod.product_id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-neutral-900 truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1.5 flex-wrap tabular-nums">
                          <span>{displayCat}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {prod.units_sold} {sd.soldSuffix}
                          </span>
                          {prod.pending_units > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 font-medium">
                                {prod.pending_units} {sd.pendingSuffix}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={lowStock ? 'text-red-600 font-semibold' : ''}>
                            {prod.stock_qty} {sd.inStockSuffix}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums shrink-0">
                        {formatETB(prod.revenue_etb, lang)}
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#EA580C]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {summary.low_stock_count > 0 && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>
                  <strong className="tabular-nums">{summary.low_stock_count}</strong>{' '}
                  {sd.lowStockAlert}
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToProducts}
                className="font-semibold text-red-800 hover:underline cursor-pointer shrink-0"
              >
                {sd.restockBtn}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
