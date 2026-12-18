import { useState, useEffect } from 'react';
import { ShieldCheck, Wallet, CheckCircle2, Clock, Copy } from 'lucide-react';
import type { SellerPayoutsResponse, User } from '../types';
import { apiFetch, formatETB, formatDateTime } from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
  useExtraTranslations,
  tStatus,
  tPaymentMethod,
} from '../lib/amharicHelpers';
import { useFormTranslations } from '../lib/formTranslations';

interface SellerPayoutsTabProps {
  data: SellerPayoutsResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onUserUpdate: (user: User) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ESCROW_STATUS_STYLES: Record<string, string> = {
  held: 'bg-amber-50 text-amber-800 border-amber-200',
  ready_for_payout: 'bg-blue-50 text-blue-800 border-blue-200',
  paid: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  refunded: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

export function SellerPayoutsTab({
  data,
  loading,
  onRefresh,
  onUserUpdate,
  onToast,
}: SellerPayoutsTabProps) {
  const { lang } = useI18n();
  const extra = useExtraTranslations();
  const ft = useFormTranslations();
  const sp = extra.seller.payouts;
  const isAm = lang === 'am';

  const [filter, setFilter] = useState<'all' | 'held' | 'ready_for_payout' | 'paid' | 'refunded'>('all');
  const [method, setMethod] = useState<'Telebirr' | 'CBE'>('Telebirr');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    if (!data?.payout_account) return;
    setMethod(data.payout_account.payout_method === 'CBE' ? 'CBE' : 'Telebirr');
    setAccountNumber(data.payout_account.payout_account_number || '');
    setAccountName(data.payout_account.payout_account_name || '');
  }, [
    data?.payout_account?.payout_method,
    data?.payout_account?.payout_account_number,
    data?.payout_account?.payout_account_name,
  ]);

  const handleSaveDestination = async () => {
    setSavingAccount(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        user: User;
      }>('/api/seller/payout-account', {
        method: 'PATCH',
        body: JSON.stringify({
          payout_method: method,
          payout_account_number: accountNumber.trim(),
          payout_account_name: accountName.trim(),
        }),
      });
      onUserUpdate(res.user);
      onToast(sp.savedToast);
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSavingAccount(false);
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

  const rows = (data?.payouts || []).filter((p) =>
    filter === 'all' ? true : p.escrow_status === filter
  );

  return (
    <div className="space-y-6">
      {/* 3-Column Escrow KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{sp.heldInEscrow}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1.5">
            {formatETB(summary.held_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-1">
            {summary.held_count} {sp.awaitingDelivery}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{sp.readyForPayout}</span>
            <Wallet className="w-4 h-4 text-blue-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1.5">
            {formatETB(summary.ready_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-1">
            {summary.ready_count} {sp.queuedForTransfer}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>{sp.totalPaidOut}</span>
            <CheckCircle2 className="w-4 h-4 text-[#C2410C]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1.5">
            {formatETB(summary.paid_amount, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-1">
            {summary.paid_count} {sp.completedSettlements}
          </div>
        </div>
      </div>

      {/* Payout Receiving Destination Setup */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-100">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C2410C]" />
              {sp.receivingAccount}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">{sp.receivingDesc}</p>
          </div>
          {data?.payout_account?.payout_account_number && (
            <span className="px-2.5 py-1 rounded-md border border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] text-xs font-mono font-semibold shrink-0">
              {sp.activeBadge} {tPaymentMethod(data.payout_account.payout_method, lang)} ·{' '}
              {data.payout_account.payout_account_number}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {sp.payoutChannel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Telebirr', 'CBE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    method === m
                      ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                  }`}
                >
                  {tPaymentMethod(m, lang)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {method === 'Telebirr' ? sp.telebirrNumber : sp.cbeAccount}
            </label>
            <input
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={method === 'Telebirr' ? '09...' : '1000...'}
              className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {sp.accountHolderName}
            </label>
            <input
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder={sp.accountHolderPlaceholder}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div>
            <button
              type="button"
              disabled={savingAccount}
              onClick={handleSaveDestination}
              className="w-full py-2.5 px-4 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
            >
              {savingAccount ? ft.saving : sp.savePayoutBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Escrow & Payout Ledger */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-neutral-900">
              {sp.ledgerTitle} ({rows.length})
            </h3>
            <p className="text-xs text-neutral-500">{sp.ledgerSub}</p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: sp.filterAll },
                { id: 'held', label: `${sp.filterHeld} (${summary.held_count})` },
                { id: 'ready_for_payout', label: `${sp.filterReady} (${summary.ready_count})` },
                { id: 'paid', label: `${sp.filterPaid} (${summary.paid_count})` },
                { id: 'refunded', label: sp.filterRefunded },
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-3 px-4 font-semibold">{sp.colOrder}</th>
                <th className="py-3 px-4 font-semibold">{sp.colProduct}</th>
                <th className="py-3 px-4 font-semibold">{sp.colBuyerMethod}</th>
                <th className="py-3 px-4 font-semibold">{sp.colNetPayout}</th>
                <th className="py-3 px-4 font-semibold">{sp.colStatus}</th>
                <th className="py-3 px-4 font-semibold">{sp.colDetails}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading && !data ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-400">
                    {sp.loading}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    {sp.empty}
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const statusStyle =
                    ESCROW_STATUS_STYLES[p.escrow_status] ||
                    'bg-neutral-100 text-neutral-700 border-neutral-200';
                  return (
                    <tr key={p.id} className="hover:bg-neutral-50/70">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-semibold text-neutral-900">#{p.order_id}</div>
                        <div className="text-[11px] text-neutral-400">
                          {isAm ? `እቃ #${p.order_item_id}` : `Item #${p.order_item_id}`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-900 max-w-[240px] truncate">
                          {p.product_name}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {isAm ? `ብዛት ${p.quantity}` : `Qty ${p.quantity}`} ·{' '}
                          {formatDateTime(p.created_at)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-neutral-800">
                          {tPaymentMethod(p.buyer_payment_method, lang)}
                        </span>
                        {p.buyer_payment_reference && (
                          <div className="font-mono text-[11px] text-neutral-400">
                            {p.buyer_payment_reference}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-neutral-900 tabular-nums">
                        {formatETB(p.net_payout_amount, lang)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-md border text-[11px] font-semibold ${statusStyle}`}
                        >
                          {tStatus(p.escrow_status, lang)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {p.escrow_status === 'paid' ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 font-mono text-neutral-900 font-semibold">
                              <span>
                                {sp.refPrefix} {p.payout_reference}
                              </span>
                              {p.payout_reference && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(p.payout_reference!);
                                    onToast(sp.copiedRefToast);
                                  }}
                                  className="text-neutral-400 hover:text-[#C2410C] cursor-pointer"
                                  title={sp.copiedRefToast}
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              {tPaymentMethod(p.payout_method, lang)} {p.payout_account} ·{' '}
                              {formatDateTime(p.released_at)}
                            </div>
                          </div>
                        ) : p.escrow_status === 'ready_for_payout' ? (
                          <span className="text-blue-700 font-medium">{sp.unlockedAwaiting}</span>
                        ) : p.escrow_status === 'refunded' ? (
                          <span className="text-neutral-400">{sp.cancelledBeforePickup}</span>
                        ) : (
                          <span className="text-neutral-500">{sp.unlocksOnVerify}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
