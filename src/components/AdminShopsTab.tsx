import { useState } from 'react';
import {
  Store,
  ShieldCheck,
  ShieldAlert,
  PauseCircle,
  PlayCircle,
  Search,
  Package,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  MapPin,
  Phone,
  Ban,
} from 'lucide-react';
import type {
  AdminBypassReportsResponse,
  AdminShopRow,
  AdminShopProductRow,
  AdminShopsResponse,
} from '../types';
import { apiFetch, formatETB, formatDateTime } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { tPaymentMethod, tPlace, tStatus, useExtraTranslations } from '../lib/amharicHelpers';

interface AdminShopsTabProps {
  data: AdminShopsResponse | null;
  bypassData: AdminBypassReportsResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const SHOP_STATUS_CLS: Record<string, string> = {
  active: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  paused: 'bg-amber-50 text-amber-800 border-amber-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
};

export function AdminShopsTab({
  data,
  bypassData,
  loading,
  onRefresh,
  onToast,
}: AdminShopsTabProps) {
  const { lang, translateCategory, getProductName } = useI18n();
  const ex = useExtraTranslations();
  const sh = ex.admin.shops;
  const cm = ex.admin.common;
  const [filter, setFilter] = useState<'all' | 'active' | 'unverified' | 'paused' | 'suspended'>('all');
  const [search, setSearch] = useState('');
  const [busyShopId, setBusyShopId] = useState<number | null>(null);
  const [bypassFilter, setBypassFilter] = useState<'open' | 'all'>('open');
  const [busyReportId, setBusyReportId] = useState<number | null>(null);

  // Suspend / Moderation Reason Modal
  const [suspendTarget, setSuspendTarget] = useState<AdminShopRow | null>(null);
  const [suspendNote, setSuspendNote] = useState('');

  // Inspect Shop Products Modal
  const [inspectShop, setInspectShop] = useState<AdminShopRow | null>(null);
  const [shopProducts, setShopProducts] = useState<AdminShopProductRow[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);

  const summary = data?.summary || {
    total_shops: 0,
    active_shops: 0,
    verified_shops: 0,
    unverified_shops: 0,
    paused_shops: 0,
    suspended_shops: 0,
  };

  const shops = data?.shops || [];

  const filteredShops = shops.filter((s) => {
    if (filter === 'active' && s.status !== 'active') return false;
    if (filter === 'paused' && s.status !== 'paused') return false;
    if (filter === 'suspended' && s.status !== 'suspended') return false;
    if (filter === 'unverified' && Number(s.is_verified) === 1) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        s.shop_name,
        s.owner_name,
        s.owner_phone,
        s.city,
        s.subcity_region || '',
        s.category,
      ].some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  const handleModerateShop = async (
    shop: AdminShopRow,
    payload: {
      status?: 'active' | 'paused' | 'suspended';
      is_verified?: boolean;
      moderation_note?: string | null;
    },
    successMsg: string
  ) => {
    setBusyShopId(shop.id);
    try {
      await apiFetch(`/api/admin/shops/${shop.id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      onToast(successMsg);
      await onRefresh();
      return true;
    } catch (err) {
      onToast((err as Error).message, 'err');
      return false;
    } finally {
      setBusyShopId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    const reason = suspendNote.trim();
    if (reason.length < 5) {
      onToast(sh.toasts.enterReason, 'err');
      return;
    }
    const ok = await handleModerateShop(
      suspendTarget,
      { status: 'suspended', moderation_note: reason },
      sh.toasts.shopSuspended.replace('{name}', suspendTarget.shop_name)
    );
    if (ok) {
      setSuspendTarget(null);
      setSuspendNote('');
    }
  };

  const handleOpenProducts = async (shop: AdminShopRow) => {
    setInspectShop(shop);
    setShopProducts([]);
    setLoadingProducts(true);
    try {
      const res = await apiFetch<{ products: AdminShopProductRow[] }>(
        `/api/admin/shops/${shop.id}/products`
      );
      setShopProducts(res.products || []);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleToggleProduct = async (product: AdminShopProductRow) => {
    const nextActive = product.is_active ? 0 : 1;
    setBusyProductId(product.id);
    try {
      await apiFetch(`/api/admin/products/${product.id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({
          is_active: nextActive,
          reason: nextActive ? undefined : 'Paused during Admin Shop Moderation review',
        }),
      });
      setShopProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_active: nextActive } : p))
      );
      onToast(nextActive ? sh.toasts.listingRestored : sh.toasts.listingHidden);
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleResolveBypassReport = async (
    reportId: number,
    action: 'resolve' | 'dismiss',
    adminNote?: string
  ) => {
    setBusyReportId(reportId);
    try {
      await apiFetch(`/api/admin/bypass-reports/${reportId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          admin_note: adminNote || (action === 'dismiss' ? 'Dismissed by Admin' : 'Reviewed by Operations Admin'),
        }),
      });
      onToast(action === 'dismiss' ? sh.toasts.alertDismissed : sh.toasts.reportResolved);
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyReportId(null);
    }
  };

  const bypassSummary = bypassData?.summary || {
    total: 0,
    open: 0,
    auto_blocked: 0,
    user_reports: 0,
  };
  const visibleBypassReports = (bypassData?.reports || []).filter((r) =>
    bypassFilter === 'open' ? r.status === 'open' : true
  );

  return (
    <div className="space-y-5">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sh.kpiTotal}</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.total_shops}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {sh.kpiTotalSub.replace('{count}', String(summary.active_shops))}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sh.kpiVerified}</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {summary.verified_shops}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {sh.kpiVerifiedSub.replace('{count}', String(summary.unverified_shops))}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sh.kpiPaused}</div>
          <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums mt-1">
            {summary.paused_shops}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{sh.kpiPausedSub}</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{sh.kpiSuspended}</div>
          <div className="font-mono text-2xl font-bold text-red-600 tabular-nums mt-1">
            {summary.suspended_shops}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{sh.kpiSuspendedSub}</div>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: sh.filterAll.replace('{count}', String(summary.total_shops)) },
                { id: 'active', label: sh.filterActive.replace('{count}', String(summary.active_shops)) },
                { id: 'unverified', label: sh.filterUnverified.replace('{count}', String(summary.unverified_shops)) },
                { id: 'paused', label: sh.filterPaused.replace('{count}', String(summary.paused_shops)) },
                { id: 'suspended', label: sh.filterSuspended.replace('{count}', String(summary.suspended_shops)) },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={sh.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        {/* Shop List */}
        {loading && shops.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">
            {sh.loading}
          </div>
        ) : filteredShops.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
            {sh.empty}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredShops.map((shop) => {
              const badgeCls = SHOP_STATUS_CLS[shop.status] || SHOP_STATUS_CLS.active;
              const badgeLabel =
                (sh.statusLabels as Record<string, string>)[shop.status] || shop.status;
              const isFlagshipAdmin = shop.owner_role === 'admin';
              const isBusy = busyShopId === shop.id;

              return (
                <div
                  key={shop.id}
                  className={`border rounded-xl p-4 sm:p-5 transition-colors ${
                    shop.status === 'suspended'
                      ? 'border-red-200 bg-red-50/20'
                      : 'border-neutral-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Shop Identity & Stats */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      {shop.logo_url ? (
                        <img
                          src={shop.logo_url}
                          alt={shop.shop_name}
                          className="w-12 h-12 rounded-xl object-cover border border-neutral-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] flex items-center justify-center shrink-0">
                          <Store className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-neutral-900">
                            {shop.shop_name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeCls}`}
                          >
                            {badgeLabel}
                          </span>
                          {Number(shop.is_verified) === 1 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[11px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> {sh.verifiedBadge}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-neutral-600 text-[11px] font-semibold">
                              {sh.unverifiedBadge}
                            </span>
                          )}
                          {isFlagshipAdmin && (
                            <span className="px-2 py-0.5 rounded-md bg-neutral-900 text-white text-[10px] font-semibold uppercase tracking-wide">
                              {sh.flagshipAdminBadge}
                            </span>
                          )}
                          {Number(shop.open_bypass_reports || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold tabular-nums">
                              <ShieldAlert className="w-3 h-3" />
                              {shop.open_bypass_reports} {sh.bypassAlertsSuffix}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            {sh.ownerLabel} <strong className="text-neutral-900">{shop.owner_name}</strong>
                          </span>
                          <span>·</span>
                          <span className="font-mono inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-neutral-400" />
                            {shop.owner_phone}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-neutral-400" />
                            {tPlace(shop.city, lang)}
                            {shop.subcity_region ? `, ${tPlace(shop.subcity_region, lang)}` : ''}
                          </span>
                          <span>·</span>
                          <span>{translateCategory(shop.category)}</span>
                        </div>

                        <div className="text-xs text-neutral-500">
                          {sh.pickupLabel} <span className="text-neutral-700">{tPlace(shop.pickup_address, lang)}</span>
                          {shop.payout_method && shop.payout_account_number && (
                            <>
                              {' · '}{sh.payoutLabel}{' '}
                              <span className="font-mono text-neutral-700">
                                {tPaymentMethod(shop.payout_method, lang)} {shop.payout_account_number}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Shop Metrics Strip */}
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                          <div>
                            <span className="text-neutral-400">{sh.listingsLabel} </span>
                            <span className="font-mono font-semibold text-neutral-800 tabular-nums">
                              {shop.active_product_count}/{shop.product_count} {sh.activeRatioSuffix}
                            </span>
                          </div>
                          <div>
                            <span className="text-neutral-400">{sh.ordersLabel} </span>
                            <span className="font-mono font-semibold text-neutral-800 tabular-nums">
                              {shop.order_count}
                            </span>
                          </div>
                          <div>
                            <span className="text-neutral-400">{sh.grossSalesLabel} </span>
                            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                              {formatETB(shop.gross_sales_etb, lang)}
                            </span>
                          </div>
                          <div>
                            <span className="text-neutral-400">{sh.escrowHeldReadyLabel} </span>
                            <span className="font-mono font-semibold text-[#C2410C] tabular-nums">
                              {formatETB(Number(shop.held_escrow_etb || 0) + Number(shop.ready_escrow_etb || 0), lang)}
                            </span>
                          </div>
                        </div>

                        {shop.moderation_note && (
                          <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                            <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold">{sh.moderationNoteLabel} </span>
                              {shop.moderation_note}
                              {shop.moderated_at && (
                                <span className="text-red-600/80 ml-2 font-mono text-[11px]">
                                  ({shop.moderated_by_name || cm.admin} · {formatDateTime(shop.moderated_at)})
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Moderation Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenProducts(shop)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                      >
                        <Package className="w-3.5 h-3.5" />
                        {sh.listingsBtn.replace('{count}', String(shop.product_count))}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleModerateShop(
                            shop,
                            { is_verified: Number(shop.is_verified) !== 1 },
                            Number(shop.is_verified) === 1
                              ? sh.toasts.verificationRemoved.replace('{name}', shop.shop_name)
                              : sh.toasts.verifiedShop.replace('{name}', shop.shop_name)
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                          Number(shop.is_verified) === 1
                            ? 'border-neutral-200 text-neutral-700 hover:border-neutral-400'
                            : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFF7ED]'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {Number(shop.is_verified) === 1 ? sh.unverifyBtn : sh.verifyShopBtn}
                      </button>

                      {!isFlagshipAdmin && shop.status !== 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleModerateShop(
                              shop,
                              { status: 'active', moderation_note: null },
                              sh.toasts.shopRestored.replace('{name}', shop.shop_name)
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          {sh.activateBtn}
                        </button>
                      )}

                      {!isFlagshipAdmin && shop.status === 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleModerateShop(
                              shop,
                              { status: 'paused' },
                              sh.toasts.shopPaused.replace('{name}', shop.shop_name)
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          {sh.pauseBtn}
                        </button>
                      )}

                      {!isFlagshipAdmin && shop.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setSuspendTarget(shop);
                            setSuspendNote(shop.moderation_note || '');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {sh.suspendBtn}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Off-Platform Bypass Alerts & Participant Reports */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <h3 className="font-display text-base font-bold text-neutral-900">
                {sh.guardHeading}
              </h3>
              <span className="font-mono text-xs font-semibold text-neutral-500 tabular-nums">
                {sh.guardCounts
                  .replace('{open}', String(bypassSummary.open))
                  .replace('{blocked}', String(bypassSummary.auto_blocked))
                  .replace('{reported}', String(bypassSummary.user_reports))}
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              {sh.guardDesc}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBypassFilter('open')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                bypassFilter === 'open'
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-600 border-neutral-200'
              }`}
            >
              {sh.openFilterBtn.replace('{count}', String(bypassSummary.open))}
            </button>
            <button
              type="button"
              onClick={() => setBypassFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                bypassFilter === 'all'
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-600 border-neutral-200'
              }`}
            >
              {sh.allFilterBtn.replace('{count}', String(bypassSummary.total))}
            </button>
          </div>
        </div>

        {visibleBypassReports.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
            {sh.noBypassAlerts}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden">
            {visibleBypassReports.map((rep) => {
              const matchedShop = rep.shop_id
                ? shops.find((s) => s.id === rep.shop_id) || null
                : null;
              const isBusy = busyReportId === rep.id;
              return (
                <div
                  key={rep.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-900 tabular-nums">
                        #{rep.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                          rep.source === 'auto_blocked'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {rep.source === 'auto_blocked' ? sh.autoBlockedLeak : sh.participantReport}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold uppercase ${
                          rep.status === 'open'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                        }`}
                      >
                        {tStatus(rep.status, lang)}
                      </span>
                      <span className="text-xs font-semibold text-neutral-900">
                        {rep.reason}
                      </span>
                    </div>

                    <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        {sh.accountLabel}{' '}
                        <strong className="text-neutral-900">
                          {rep.shop_name || rep.reported_name || sh.unknownAccount}
                        </strong>
                        {rep.reported_phone ? (
                          <span className="font-mono text-neutral-500 ml-1">
                            ({rep.reported_phone})
                          </span>
                        ) : null}
                      </span>
                      {rep.reporter_name && (
                        <>
                          <span>·</span>
                          <span>{sh.reportedByLabel} {rep.reporter_name}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-mono text-neutral-400">
                        {formatDateTime(rep.created_at)}
                      </span>
                    </div>

                    {rep.details && (
                      <p className="text-xs text-neutral-600 leading-relaxed">{rep.details}</p>
                    )}
                    {rep.admin_note && rep.status !== 'open' && (
                      <p className="text-[11px] text-neutral-500">
                        {sh.resolutionPrefix} {rep.admin_note}
                        {rep.resolver_name ? ` (${rep.resolver_name})` : ''}
                      </p>
                    )}
                  </div>

                  {rep.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {matchedShop &&
                        matchedShop.owner_role !== 'admin' &&
                        matchedShop.status !== 'suspended' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendTarget(matchedShop);
                              setSuspendNote(rep.reason);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            {sh.suspendShopBtn}
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResolveBypassReport(rep.id, 'resolve')}
                        className="px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                      >
                        {sh.markResolvedBtn}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResolveBypassReport(rep.id, 'dismiss')}
                        className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-neutral-400 cursor-pointer disabled:opacity-50"
                      >
                        {sh.dismissBtn}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Suspend Reason Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {sh.suspendModalTitle.replace('{name}', suspendTarget.shop_name)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-neutral-600">
              {sh.suspendModalDesc}
            </p>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                {sh.moderationReasonLabel}
              </label>
              <textarea
                rows={3}
                value={suspendNote}
                onChange={(e) => setSuspendNote(e.target.value)}
                placeholder={sh.moderationReasonPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                disabled={busyShopId === suspendTarget.id}
                onClick={handleConfirmSuspend}
                className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {busyShopId === suspendTarget.id ? sh.suspendingBtn : sh.confirmSuspensionBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shop Listings Inspector Modal */}
      {inspectShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {sh.inspectorTitle.replace('{name}', inspectShop.shop_name)}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {sh.inspectorSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectShop(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
              {loadingProducts ? (
                <p className="py-10 text-center text-xs text-neutral-500">
                  {sh.loadingProducts}
                </p>
              ) : shopProducts.length === 0 ? (
                <p className="py-10 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
                  {sh.noShopProducts}
                </p>
              ) : (
                shopProducts.map((p) => {
                  const displayName = getProductName(p);
                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl border border-neutral-200 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={p.main_image}
                          alt={displayName}
                          className="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-neutral-900 truncate">
                              {displayName}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                p.is_active
                                  ? 'bg-[#FFF7ED] text-[#C2410C]'
                                  : 'bg-neutral-100 text-neutral-600'
                              }`}
                            >
                              {p.is_active ? sh.visibleBadge : sh.hiddenBadge}
                            </span>
                          </div>
                          <div className="text-xs text-neutral-500 font-mono tabular-nums mt-0.5">
                            {formatETB(p.base_price, lang)} · {sh.stockLabel} {p.stock_qty} · {translateCategory(p.category)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busyProductId === p.id}
                        onClick={() => handleToggleProduct(p)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50 ${
                          p.is_active
                            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFF7ED]'
                        }`}
                      >
                        {p.is_active ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            {sh.hideListingBtn}
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            {sh.restoreBtn}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
