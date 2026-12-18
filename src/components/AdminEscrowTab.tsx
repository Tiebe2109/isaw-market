import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Wallet,
  Clock,
  CheckCircle2,
  Copy,
  Pencil,
  Send,
  Search,
} from 'lucide-react';
import type { AdminEscrowResponse, SellerPayoutRow } from '../types';
import { apiFetch, formatETB, formatDateTime } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { tPaymentMethod, tPlace, useExtraTranslations } from '../lib/amharicHelpers';

interface AdminEscrowTabProps {
  data: AdminEscrowResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const STATUS_BADGE_CLS: Record<string, string> = {
  held: 'bg-amber-50 text-amber-800 border-amber-200',
  ready_for_payout: 'bg-blue-50 text-blue-800 border-blue-200',
  paid: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  refunded: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

export function AdminEscrowTab({
  data,
  loading,
  onRefresh,
  onToast,
}: AdminEscrowTabProps) {
  const { lang } = useI18n();
  const ex = useExtraTranslations();
  const esc = ex.admin.escrow;
  const cm = ex.admin.common;
  const [filter, setFilter] = useState<'all' | 'ready_for_payout' | 'held' | 'paid' | 'refunded'>('all');
  const [search, setSearch] = useState('');
  const [editingAccounts, setEditingAccounts] = useState(false);
  const [telebirrNumber, setTelebirrNumber] = useState('0949497301');
  const [telebirrName, setTelebirrName] = useState('iSaw market Escrow (Telebirr)');
  const [cbeAccount, setCbeAccount] = useState('1000259612474');
  const [cbeName, setCbeName] = useState('iSaw market Escrow (CBE)');
  const [platformFeePercent, setPlatformFeePercent] = useState('0');
  const [savingAccounts, setSavingAccounts] = useState(false);

  const [releaseRefs, setReleaseRefs] = useState<Record<number, string>>({});
  const [releaseNotes, setReleaseNotes] = useState<Record<number, string>>({});
  const [releasingId, setReleasingId] = useState<number | null>(null);

  useEffect(() => {
    if (!data?.accounts) return;
    setTelebirrNumber(data.accounts.telebirr_number);
    setTelebirrName(data.accounts.telebirr_name);
    setCbeAccount(data.accounts.cbe_account);
    setCbeName(data.accounts.cbe_name);
    setPlatformFeePercent(String(data.accounts.platform_fee_percent ?? 0));
  }, [data?.accounts]);

  const handleSaveAccounts = async () => {
    const feeNum = Number(platformFeePercent);
    if (!Number.isFinite(feeNum) || feeNum < 0 || feeNum > 25) {
      onToast(esc.feeRangeToast, 'err');
      return;
    }
    setSavingAccounts(true);
    try {
      await apiFetch('/api/admin/escrow/accounts', {
        method: 'PATCH',
        body: JSON.stringify({
          telebirr_number: telebirrNumber.trim(),
          telebirr_name: telebirrName.trim(),
          cbe_account: cbeAccount.trim(),
          cbe_name: cbeName.trim(),
          platform_fee_percent: feeNum,
        }),
      });
      onToast(esc.accountsUpdatedToast);
      setEditingAccounts(false);
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSavingAccounts(false);
    }
  };

  const handleRelease = async (payout: SellerPayoutRow) => {
    const ref = (releaseRefs[payout.id] || '').trim();
    if (ref.length < 3) {
      onToast(esc.enterTransferRefToast, 'err');
      return;
    }
    setReleasingId(payout.id);
    try {
      await apiFetch(`/api/admin/payouts/${payout.id}/release`, {
        method: 'POST',
        body: JSON.stringify({
          payout_reference: ref,
          payout_note: (releaseNotes[payout.id] || '').trim() || undefined,
        }),
      });
      onToast(
        esc.releasedToast
          .replace('{amount}', formatETB(payout.net_payout_amount, lang))
          .replace('{name}', payout.shop_name || payout.seller_name || '')
      );
      setReleaseRefs((prev) => {
        const next = { ...prev };
        delete next[payout.id];
        return next;
      });
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setReleasingId(null);
    }
  };

  const summary = data?.summary || {
    held_amount: 0,
    held_count: 0,
    ready_amount: 0,
    ready_count: 0,
    paid_amount: 0,
    paid_count: 0,
    refunded_amount: 0,
  };

  const accounts = data?.accounts || {
    telebirr_number: '0949497301',
    telebirr_name: 'iSaw market Escrow (Telebirr)',
    cbe_account: '1000259612474',
    cbe_name: 'iSaw market Escrow (CBE)',
    platform_fee_percent: 0,
  };

  const rows = (data?.payouts || []).filter((row) => {
    if (filter !== 'all' && row.escrow_status !== filter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        String(row.order_id),
        row.product_name,
        row.shop_name || '',
        row.seller_name || '',
        row.payout_reference || '',
        row.buyer_payment_reference || '',
      ].some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  const formatDisplayAccountName = (raw: string) => {
    let out = tPlace(raw, lang);
    if (lang === 'am') {
      out = out
        .replace(/Escrow/g, ex.admin.tower.tabs.escrow)
        .replace(/Telebirr/g, tPaymentMethod('Telebirr', lang))
        .replace(/CBE/g, tPaymentMethod('CBE', lang));
    }
    return out;
  };

  return (
    <div className="space-y-6">
      {/* Admin Escrow Receiving Accounts Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C2410C]" />
              {esc.receivingHeading}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {esc.receivingSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingAccounts((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {editingAccounts ? esc.closeEditor : esc.editAccounts}
          </button>
        </div>

        {!editingAccounts ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  {esc.telebirrAccountLabel}
                </div>
                <div className="font-mono text-lg font-bold text-neutral-900 mt-0.5">
                  {accounts.telebirr_number}
                </div>
                <div className="text-xs text-neutral-500">{formatDisplayAccountName(accounts.telebirr_name)}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(accounts.telebirr_number);
                  onToast(`${esc.copiedPrefix} ${tPaymentMethod('Telebirr', lang)} ${accounts.telebirr_number}`);
                }}
                className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] cursor-pointer"
                title={esc.copyTelebirrTitle}
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  {esc.cbeAccountLabel}
                </div>
                <div className="font-mono text-lg font-bold text-neutral-900 mt-0.5">
                  {accounts.cbe_account}
                </div>
                <div className="text-xs text-neutral-500">{formatDisplayAccountName(accounts.cbe_name)}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(accounts.cbe_account);
                  onToast(`${esc.copiedPrefix} ${tPaymentMethod('CBE', lang)} ${accounts.cbe_account}`);
                }}
                className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] cursor-pointer"
                title={esc.copyCbeTitle}
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  {esc.platformFeeLabel}
                </div>
                <div className="font-mono text-lg font-bold text-[#C2410C] tabular-nums mt-0.5">
                  {Number(accounts.platform_fee_percent ?? 0).toFixed(1)}%
                </div>
                <div className="text-xs text-neutral-500">
                  {esc.platformFeeSub}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-neutral-100">
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                {esc.telebirrInputLabel}
              </label>
              <input
                value={telebirrNumber}
                onChange={(e) => setTelebirrNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
              <input
                value={telebirrName}
                onChange={(e) => setTelebirrName(e.target.value)}
                placeholder={esc.accountNamePlaceholder}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                {esc.cbeInputLabel}
              </label>
              <input
                value={cbeAccount}
                onChange={(e) => setCbeAccount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
              <input
                value={cbeName}
                onChange={(e) => setCbeName(e.target.value)}
                placeholder={esc.accountNamePlaceholder}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                {esc.feeInputLabel}
              </label>
              <input
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={platformFeePercent}
                onChange={(e) => setPlatformFeePercent(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                {esc.feeHelpNote}
              </p>
            </div>

            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAccounts(false)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                disabled={savingAccounts}
                onClick={handleSaveAccounts}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {savingAccounts ? cm.saving : esc.saveSettingsBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Escrow KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{esc.kpiHeld}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1.5">
            {formatETB(summary.held_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {esc.kpiHeldSub.replace('{count}', String(summary.held_count))}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{esc.kpiReady}</span>
            <Wallet className="w-4 h-4 text-blue-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1.5">
            {formatETB(summary.ready_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {esc.kpiReadySub.replace('{count}', String(summary.ready_count))}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{esc.kpiPaid}</span>
            <CheckCircle2 className="w-4 h-4 text-[#C2410C]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1.5">
            {formatETB(summary.paid_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {esc.kpiPaidSub.replace('{count}', String(summary.paid_count))}
          </div>
        </div>
      </div>

      {/* Disbursement & Escrow Queue */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: esc.filterAll.replace('{count}', String(data?.payouts.length || 0)) },
                { id: 'ready_for_payout', label: esc.filterReady.replace('{count}', String(summary.ready_count)) },
                { id: 'held', label: esc.filterHeld.replace('{count}', String(summary.held_count)) },
                { id: 'paid', label: esc.filterPaid.replace('{count}', String(summary.paid_count)) },
                { id: 'refunded', label: esc.filterRefunded },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  filter === f.id
                    ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={esc.searchPlaceholder}
              className="pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 text-xs w-60 focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        <div className="divide-y divide-neutral-200">
          {loading && !data ? (
            <div className="py-12 text-center text-sm text-neutral-400">{esc.loading}</div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-neutral-400">
              {esc.empty}
            </div>
          ) : (
            rows.map((p) => {
              const badgeLabel =
                (esc.badges as Record<string, string>)[p.escrow_status] || p.escrow_status;
              const badgeCls =
                STATUS_BADGE_CLS[p.escrow_status] || 'bg-neutral-100 text-neutral-700 border-neutral-200';
              const destMethod = p.shop_payout_method || p.payout_method || 'Telebirr';
              const destAccount =
                p.shop_payout_account_number || p.payout_account || p.seller_phone || '';
              const destHolder =
                p.shop_payout_account_name || p.payout_account_name || p.seller_name || '';

              return (
                <div
                  key={p.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50/50"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-neutral-900">
                        {cm.orderPrefix}{p.order_id} · {cm.itemPrefix}{p.order_item_id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeCls}`}
                      >
                        {badgeLabel}
                      </span>
                      <span className="text-xs text-neutral-500">
                        {p.shop_name || p.seller_name}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-neutral-900 truncate">
                      {p.product_name} × {p.quantity}
                    </div>

                    <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        {esc.buyerPaidVia} <strong>{tPaymentMethod(p.buyer_payment_method, lang)}</strong>
                        {p.buyer_payment_reference ? (
                          <span className="font-mono"> ({p.buyer_payment_reference})</span>
                        ) : null}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        {esc.payoutTo}{' '}
                        <strong className="font-mono text-neutral-800">
                          {tPaymentMethod(destMethod, lang)} {destAccount || esc.notSet}
                        </strong>
                        {destHolder ? ` (${destHolder})` : ''}
                        {destAccount && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(destAccount);
                              onToast(`${esc.copiedPrefix} ${tPaymentMethod(destMethod, lang)}: ${destAccount}`);
                            }}
                            className="text-neutral-400 hover:text-[#C2410C] cursor-pointer"
                            title={esc.copySellerTitle}
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                    <div className="sm:text-right mr-2">
                      <div className="text-[11px] text-neutral-400">{esc.netPayout}</div>
                      <div className="font-mono text-lg font-bold text-[#C2410C] tabular-nums">
                        {formatETB(p.net_payout_amount, lang)}
                      </div>
                    </div>

                    {p.escrow_status === 'ready_for_payout' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={releaseRefs[p.id] || ''}
                          onChange={(e) =>
                            setReleaseRefs((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder={esc.transferRefPlaceholder.replace('{method}', tPaymentMethod(destMethod, lang))}
                          className="px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white w-44 focus:outline-none focus:border-[#EA580C]"
                        />
                        <input
                          value={releaseNotes[p.id] || ''}
                          onChange={(e) =>
                            setReleaseNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder={esc.notePlaceholder}
                          className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white w-32 focus:outline-none focus:border-[#EA580C]"
                        />
                        <button
                          type="button"
                          disabled={releasingId === p.id}
                          onClick={() => handleRelease(p)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {releasingId === p.id ? esc.releasingBtn : esc.markPayoutSent}
                        </button>
                      </div>
                    ) : p.escrow_status === 'paid' ? (
                      <div className="text-xs sm:text-right">
                        <div className="font-mono font-semibold text-neutral-900">
                          {cm.refPrefix} {p.payout_reference}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {p.released_by_name ? `${ex.admin.tower.byWord} ${p.released_by_name} · ` : ''}
                          {formatDateTime(p.released_at)}
                        </div>
                      </div>
                    ) : p.escrow_status === 'held' ? (
                      <span className="text-xs text-amber-800 font-medium">
                        {esc.lockedUntilVerify}
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400">{esc.refundedOnCancel}</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
