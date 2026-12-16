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

interface AdminEscrowTabProps {
  data: AdminEscrowResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  held: { label: 'Held in Escrow', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  ready_for_payout: { label: 'Ready to Disburse', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  paid: { label: 'Paid to Seller', cls: 'bg-[#E6F4EE] text-[#0A6640] border-[#B7E1CD]' },
  refunded: { label: 'Refunded', cls: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
};

export function AdminEscrowTab({
  data,
  loading,
  onRefresh,
  onToast,
}: AdminEscrowTabProps) {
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
      onToast('Platform escrow fee must be between 0% and 25%', 'err');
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
      onToast('Admin Escrow accounts and commission updated');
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
      onToast('Enter the Telebirr or CBE transfer reference ID first', 'err');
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
      onToast(`Released ${formatETB(payout.net_payout_amount)} to ${payout.shop_name || payout.seller_name}`);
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

  return (
    <div className="space-y-6">
      {/* Admin Escrow Receiving Accounts Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0A6640]" />
              Admin Escrow Receiving Accounts
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Buyers transfer third-party order totals to these official accounts at checkout before dispatch begins.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingAccounts((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#0A6640] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {editingAccounts ? 'Close Editor' : 'Edit Escrow Accounts'}
          </button>
        </div>

        {!editingAccounts ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Telebirr Escrow Account
                </div>
                <div className="font-mono text-lg font-bold text-neutral-900 mt-0.5">
                  {accounts.telebirr_number}
                </div>
                <div className="text-xs text-neutral-500">{accounts.telebirr_name}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(accounts.telebirr_number);
                  onToast(`Copied Telebirr ${accounts.telebirr_number}`);
                }}
                className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A6640] cursor-pointer"
                title="Copy Telebirr number"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Commercial Bank of Ethiopia (CBE) Escrow
                </div>
                <div className="font-mono text-lg font-bold text-neutral-900 mt-0.5">
                  {accounts.cbe_account}
                </div>
                <div className="text-xs text-neutral-500">{accounts.cbe_name}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(accounts.cbe_account);
                  onToast(`Copied CBE ${accounts.cbe_account}`);
                }}
                className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A6640] cursor-pointer"
                title="Copy CBE account"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Platform Escrow Fee
                </div>
                <div className="font-mono text-lg font-bold text-[#0A6640] tabular-nums mt-0.5">
                  {Number(accounts.platform_fee_percent ?? 0).toFixed(1)}%
                </div>
                <div className="text-xs text-neutral-500">
                  Applied to new verified seller escrow payouts
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-neutral-100">
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                Telebirr Escrow Number (10 digits)
              </label>
              <input
                value={telebirrNumber}
                onChange={(e) => setTelebirrNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
              <input
                value={telebirrName}
                onChange={(e) => setTelebirrName(e.target.value)}
                placeholder="Account display name"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                CBE Escrow Account Number (10–16 digits)
              </label>
              <input
                value={cbeAccount}
                onChange={(e) => setCbeAccount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
              <input
                value={cbeName}
                onChange={(e) => setCbeName(e.target.value)}
                placeholder="Account display name"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-neutral-700">
                Platform Escrow Fee (0% – 25%)
              </label>
              <input
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={platformFeePercent}
                onChange={(e) => setPlatformFeePercent(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Deducted automatically when verifying Telebirr/CBE orders into escrow payouts.
              </p>
            </div>

            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAccounts(false)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAccounts}
                onClick={handleSaveAccounts}
                className="px-5 py-2 rounded-lg bg-[#0A6640] text-white text-xs font-semibold hover:bg-[#085233] cursor-pointer disabled:opacity-50"
              >
                {savingAccounts ? 'Saving...' : 'Save Escrow Settings'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Escrow KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Held in Escrow</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1.5">
            {formatETB(summary.held_amount)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.held_count} active order item{summary.held_count === 1 ? '' : 's'} in transit
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Ready to Disburse</span>
            <Wallet className="w-4 h-4 text-blue-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1.5">
            {formatETB(summary.ready_amount)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.ready_count} verified delivery payout{summary.ready_count === 1 ? '' : 's'} awaiting transfer
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Paid to Sellers</span>
            <CheckCircle2 className="w-4 h-4 text-[#0A6640]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#0A6640] tabular-nums mt-1.5">
            {formatETB(summary.paid_amount)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.paid_count} settled payout{summary.paid_count === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* Disbursement & Escrow Queue */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${data?.payouts.length || 0})` },
                { id: 'ready_for_payout', label: `Ready to Disburse (${summary.ready_count})` },
                { id: 'held', label: `Held (${summary.held_count})` },
                { id: 'paid', label: `Paid (${summary.paid_count})` },
                { id: 'refunded', label: 'Refunded' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  filter === f.id
                    ? 'border-[#0A6640] bg-[#E6F4EE] text-[#0A6640]'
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
              placeholder="Order #, seller, product, ref..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 text-xs w-60 focus:outline-none focus:border-[#0A6640]"
            />
          </div>
        </div>

        <div className="divide-y divide-neutral-200">
          {loading && !data ? (
            <div className="py-12 text-center text-sm text-neutral-400">Loading escrow ledger...</div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-neutral-400">
              No escrow payouts match your filter.
            </div>
          ) : (
            rows.map((p) => {
              const badge = STATUS_BADGE[p.escrow_status] || {
                label: p.escrow_status,
                cls: 'bg-neutral-100 text-neutral-700 border-neutral-200',
              };
              const destMethod = p.shop_payout_method || p.payout_method || 'Telebirr';
              const destAccount =
                p.shop_payout_account_number || p.payout_account || p.seller_phone || 'Not set';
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
                        Order #{p.order_id} · Item #{p.order_item_id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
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
                        Buyer paid via <strong>{p.buyer_payment_method}</strong>
                        {p.buyer_payment_reference ? (
                          <span className="font-mono"> ({p.buyer_payment_reference})</span>
                        ) : null}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        Payout to:{' '}
                        <strong className="font-mono text-neutral-800">
                          {destMethod} {destAccount}
                        </strong>
                        {destHolder ? ` (${destHolder})` : ''}
                        {destAccount !== 'Not set' && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(destAccount);
                              onToast(`Copied seller ${destMethod}: ${destAccount}`);
                            }}
                            className="text-neutral-400 hover:text-[#0A6640] cursor-pointer"
                            title="Copy seller account"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                    <div className="sm:text-right mr-2">
                      <div className="text-[11px] text-neutral-400">Net Payout</div>
                      <div className="font-mono text-lg font-bold text-[#0A6640] tabular-nums">
                        {formatETB(p.net_payout_amount)}
                      </div>
                    </div>

                    {p.escrow_status === 'ready_for_payout' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={releaseRefs[p.id] || ''}
                          onChange={(e) =>
                            setReleaseRefs((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder={`${destMethod} Transfer Ref`}
                          className="px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white w-44 focus:outline-none focus:border-[#0A6640]"
                        />
                        <input
                          value={releaseNotes[p.id] || ''}
                          onChange={(e) =>
                            setReleaseNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Note (optional)"
                          className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white w-32 focus:outline-none focus:border-[#0A6640]"
                        />
                        <button
                          type="button"
                          disabled={releasingId === p.id}
                          onClick={() => handleRelease(p)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A6640] text-white text-xs font-semibold hover:bg-[#085233] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {releasingId === p.id ? 'Releasing...' : 'Mark Payout Sent'}
                        </button>
                      </div>
                    ) : p.escrow_status === 'paid' ? (
                      <div className="text-xs sm:text-right">
                        <div className="font-mono font-semibold text-neutral-900">
                          Ref: {p.payout_reference}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {p.released_by_name ? `By ${p.released_by_name} · ` : ''}
                          {formatDateTime(p.released_at)}
                        </div>
                      </div>
                    ) : p.escrow_status === 'held' ? (
                      <span className="text-xs text-amber-800 font-medium">
                        Locked until delivery code verified
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400">Refunded on cancellation</span>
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
