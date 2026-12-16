import { Fragment, useState } from 'react';
import {
  Search,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  X,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import type { AdminOrderRow, AdminOrdersResponse } from '../types';
import { apiFetch, formatETB, formatDateTime, STATUS_LABELS } from '../lib/api';

interface AdminOrdersTabProps {
  data: AdminOrdersResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onPreviewProof: (order: AdminOrderRow) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ORDER_STATUS_CLS: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-blue-50 text-blue-800 border-blue-200',
  completed: 'bg-[#E6F4EE] text-[#0A6640] border-[#B7E1CD]',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const PAY_STATUS_CLS: Record<string, string> = {
  Paid: 'text-[#0A6640]',
  'Pending Verification': 'text-amber-700',
  COD: 'text-blue-700',
  Refunded: 'text-neutral-600',
  Rejected: 'text-red-700',
  Cancelled: 'text-red-700',
};

export function AdminOrdersTab({
  data,
  loading,
  onRefresh,
  onPreviewProof,
  onToast,
}: AdminOrdersTabProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'pending_pay' | 'completed' | 'cancelled'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [revealedContacts, setRevealedContacts] = useState<Record<number, boolean>>({});
  const [cancelTarget, setCancelTarget] = useState<AdminOrderRow | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const summary = data?.summary || {
    total_orders: 0,
    active_orders: 0,
    delivered_orders: 0,
    cancelled_orders: 0,
    pending_verification_count: 0,
    gross_gmv_etb: 0,
  };

  const orders = data?.orders || [];
  const filtered = orders.filter((o) => {
    if (filter === 'active' && (o.status === 'Cancelled' || o.status === 'completed')) return false;
    if (filter === 'pending_pay' && o.payment_status !== 'Pending Verification') return false;
    if (filter === 'completed' && o.status !== 'completed') return false;
    if (filter === 'cancelled' && o.status !== 'Cancelled') return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        String(o.id),
        o.buyer_name || '',
        o.buyer_phone || '',
        o.payment_reference || '',
        o.city || '',
        ...o.items.map((i) => `${i.product_name} ${i.seller_name || ''}`),
      ].some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  const handleConfirmCancelRefund = async () => {
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 4) {
      onToast('Enter a cancellation/refund reason (min 4 characters)', 'err');
      return;
    }
    setSubmittingCancel(true);
    try {
      await apiFetch(`/api/admin/orders/${cancelTarget.id}/cancel-refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      onToast(`Order #${cancelTarget.id} cancelled and escrow refunded`);
      setCancelTarget(null);
      setCancelReason('');
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSubmittingCancel(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Total Platform GMV</div>
          <div className="font-mono text-2xl font-bold text-[#0A6640] tabular-nums mt-1">
            {formatETB(summary.gross_gmv_etb)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">verified &amp; completed orders</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Active Orders</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.active_orders}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.pending_verification_count} awaiting proof check
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Completed Orders</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.delivered_orders}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">all items verified delivered</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Cancelled / Refunded</div>
          <div className="font-mono text-2xl font-bold text-red-600 tabular-nums mt-1">
            {summary.cancelled_orders}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">stock restored</div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${orders.length})` },
                { id: 'active', label: `Active (${summary.active_orders})` },
                { id: 'pending_pay', label: `Awaiting Verification (${summary.pending_verification_count})` },
                { id: 'completed', label: `Completed (${summary.delivered_orders})` },
                { id: 'cancelled', label: `Cancelled (${summary.cancelled_orders})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === f.id
                    ? 'bg-[#0A6640] text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, buyer, phone, ref..."
              className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-64 focus:outline-none focus:border-[#0A6640]"
            />
          </div>
        </div>

        {loading && orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">Loading platform orders...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">
            <Receipt className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            No orders match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Buyer &amp; Destination</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Order Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((ord) => {
                  const isExpanded = expandedId === ord.id;
                  const canCancel =
                    ord.status !== 'Cancelled' &&
                    ord.status !== 'completed' &&
                    !ord.items.some((i) => i.item_status === 'delivered' || i.escrow_status === 'paid');
                  return (
                    <Fragment key={ord.id}>
                      <tr className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-neutral-900">#{ord.id}</div>
                          <div className="font-mono text-[11px] text-neutral-400">
                            {formatDateTime(ord.created_at)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-neutral-900">{ord.buyer_name}</div>
                          <div className="text-neutral-500 flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono tabular-nums">
                              {revealedContacts[ord.id]
                                ? ord.buyer_phone
                                : ord.buyer_phone_masked || ord.buyer_phone}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedContacts((prev) => ({
                                  ...prev,
                                  [ord.id]: !prev[ord.id],
                                }))
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0A6640] hover:underline cursor-pointer whitespace-nowrap"
                              title={revealedContacts[ord.id] ? 'Hide phone number' : 'Reveal full phone number'}
                            >
                              {revealedContacts[ord.id] ? (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" />
                                  Reveal
                                </>
                              )}
                            </button>
                            <span>
                              · {ord.city}
                              {ord.subcity_region ? `, ${ord.subcity_region}` : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-neutral-800">{ord.payment_method}</div>
                          <div className={`font-semibold ${PAY_STATUS_CLS[ord.payment_status] || 'text-neutral-600'}`}>
                            {ord.payment_status}
                            {ord.payment_reference ? (
                              <span className="font-mono text-neutral-500 font-normal">
                                {' '}
                                ({ord.payment_reference})
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-neutral-900 whitespace-nowrap">
                          {formatETB(ord.total_amount)}
                          <div className="text-[11px] font-normal text-neutral-400">
                            {ord.items.length} item{ord.items.length === 1 ? '' : 's'}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${
                              ORDER_STATUS_CLS[ord.status] || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                            }`}
                          >
                            {ord.status === 'completed' ? 'Completed' : ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {(ord.proof_image || ord.rejection_proof_image) && (
                              <button
                                type="button"
                                onClick={() => onPreviewProof(ord)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#0A6640] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Eye className="w-3 h-3" />
                                {ord.rejection_proof_image ? 'Receipt & Error' : 'Receipt'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : ord.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                              Items
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(ord);
                                  setCancelReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Cancel / Refund
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${ord.id}-detail`} className="bg-neutral-50/70">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
                                <span>
                                  Delivery Address:{' '}
                                  <span className="text-neutral-800">
                                    {revealedContacts[ord.id]
                                      ? ord.specific_address
                                      : `${ord.city}${ord.subcity_region ? `, ${ord.subcity_region}` : ''} (Street hidden — click Reveal above)`}
                                  </span>
                                </span>
                                {(ord.verified_by_admin_name || ord.proof_sha256_short) && (
                                  <span className="inline-flex items-center gap-1.5 text-neutral-600">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#0A6640]" />
                                    {ord.verified_by_admin_name && (
                                      <span>
                                        Checked by <strong>{ord.verified_by_admin_name}</strong>
                                        {ord.verified_at ? ` · ${formatDateTime(ord.verified_at)}` : ''}
                                      </span>
                                    )}
                                    {ord.proof_sha256_short && (
                                      <span className="font-mono tabular-nums text-neutral-400">
                                        · Hash {ord.proof_sha256_short}
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>
                              {ord.verification_note && (
                                <div className="text-[11px] text-neutral-600">
                                  Verification Note: <span className="text-neutral-800">{ord.verification_note}</span>
                                </div>
                              )}
                              <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-lg bg-white overflow-hidden">
                                {ord.items.map((it) => (
                                  <div
                                    key={it.id}
                                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                                  >
                                    <div>
                                      <span className="font-semibold text-neutral-900">{it.product_name}</span>
                                      <span className="text-neutral-500">
                                        {' '}
                                        × {it.quantity} · Seller: {it.seller_name || 'Platform'} · Status:{' '}
                                        <strong>{STATUS_LABELS[it.item_status] || it.item_status}</strong>
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-4 font-mono tabular-nums text-[11px]">
                                      {it.secret_code && (
                                        <span className="text-blue-700 font-bold">
                                          Handoff Code: {it.secret_code}
                                        </span>
                                      )}
                                      {it.escrow_status && (
                                        <span className="text-neutral-600">
                                          Escrow: {it.escrow_status}
                                        </span>
                                      )}
                                      <span className="font-bold text-neutral-900">
                                        {formatETB(it.price_at_purchase * it.quantity)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cancel & Refund Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                Cancel &amp; Refund Order #{cancelTarget.id}
              </h3>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              This cancels all pending items in Order #{cancelTarget.id} ({formatETB(cancelTarget.total_amount)}), restores product stock, marks held Trade Assurance Escrow funds as Refunded, and notifies the buyer and seller.
            </p>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Reason for Cancellation / Refund *
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Seller out of stock / Buyer requested refund before pickup"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0A6640]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={submittingCancel}
                onClick={handleConfirmCancelRefund}
                className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {submittingCancel ? 'Processing...' : 'Confirm Cancel & Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
