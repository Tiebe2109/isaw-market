import { useState, useEffect, useCallback } from 'react';
import {
  Check,
  ShieldCheck,
  Truck,
  Store,
  Clock,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  MapPin,
  Phone,
  Copy,
  XCircle,
  MessageSquare,
  Lock,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import type { Order, OrderItem, User } from '../types';
import {
  apiFetch,
  formatETB,
  formatDateTime,
  STATUS_LABELS,
  statusBadgeStyle,
} from '../lib/api';
import { SecureProofImage } from './SecureProofImage';
import { useI18n } from '../lib/i18n';

interface BuyerTrackerViewProps {
  user: User | null;
  initialOrderId: number | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const PLATFORM_STEPS = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'on_the_way', label: 'En Route' },
  { key: 'pending_approval', label: 'Verifying' },
  { key: 'delivered', label: 'Delivered' },
];

const SELLER_FLEET_STEPS = [
  { key: 'waiting_seller_shipment', label: 'Seller Packing' },
  { key: 'assigned', label: 'Fleet Assigned' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'on_the_way', label: 'En Route' },
  { key: 'pending_approval', label: 'Verifying' },
  { key: 'delivered', label: 'Delivered' },
];

const LEGACY_SELLER_STEPS = [
  { key: 'waiting_seller_shipment', label: 'Awaiting Seller' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Received' },
];

export function BuyerTrackerView({
  user,
  initialOrderId,
  syncTick = 0,
  onOpenAccount,
  onToast,
}: BuyerTrackerViewProps) {
  const { t } = useI18n();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<number | ''>(initialOrderId || '');
  const [loading, setLoading] = useState(false);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [expandedTimeline, setExpandedTimeline] = useState<Record<number, boolean>>({});
  const [showReceipt, setShowReceipt] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await apiFetch<Order[]>('/api/user/orders');
      setOrders(list);
      setSelectedOrderId((prev) => {
        if (prev && list.some((o) => o.id === prev)) return prev;
        return list.length > 0 ? list[0].id : '';
      });
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoading(false);
    }
  }, [user, onToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, syncTick]);

  useEffect(() => {
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  useEffect(() => {
    setShowReceipt(false);
  }, [selectedOrderId]);

  const handleAcceptDelivery = async (itemId: number) => {
    setBusyItemId(itemId);
    try {
      const res = await apiFetch<{ success: boolean; secret_code: string }>(
        `/api/order-items/${itemId}/accept`,
        { method: 'POST' }
      );
      onToast(`Handoff code generated: ${res.secret_code}`);
      await loadOrders();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleConfirmSellerReceipt = async (itemId: number) => {
    setBusyItemId(itemId);
    try {
      await apiFetch(`/api/order-items/${itemId}/confirm-receipt`, { method: 'POST' });
      onToast('Delivery receipt confirmed');
      await loadOrders();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    setCancelling(true);
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      onToast(`Order #${orderId} cancelled and stock restored`);
      setConfirmCancelId(null);
      await loadOrders();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onToast(`Copied code ${code}`);
    } catch {
      onToast(`Code: ${code}`);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-neutral-900">
            {t('track.signInTitle')}
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            {t('track.signInDesc')}
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer"
          >
            {t('store.signInRegister')}
          </button>
        </div>
      </div>
    );
  }

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-neutral-900">
            {t('track.heading')}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {t('track.subheading', { name: user.name })}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={activeOrder?.id || ''}
            onChange={(e) => setSelectedOrderId(Number(e.target.value))}
            className="px-3.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white font-medium text-neutral-800 focus:outline-none focus:border-[#EA580C]"
          >
            {orders.length === 0 && <option value="">{t('track.noOrders')}</option>}
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                Order #{o.id} · {formatETB(o.total_amount)} · {o.status}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
            title="Refresh tracking status"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!activeOrder ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-neutral-800">{t('track.noOrders')}</p>
          <p className="text-sm text-neutral-500 mt-1">
            {t('track.noOrdersHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Order Summary Header */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-display text-lg font-bold text-neutral-900">
                  Order #{activeOrder.id}
                </span>
                <span className="text-xs text-neutral-500">·</span>
                <span className="text-xs font-semibold text-neutral-700 capitalize">
                  {activeOrder.status.replace(/_/g, ' ')}
                </span>
                <span className="text-xs text-neutral-500">·</span>
                <span className="text-xs font-medium text-neutral-600">
                  {activeOrder.payment_method} ({activeOrder.payment_status})
                </span>
              </div>
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                <span>
                  {activeOrder.city}
                  {activeOrder.subcity_region ? `, ${activeOrder.subcity_region}` : ''} —{' '}
                  {activeOrder.specific_address}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {activeOrder.status !== 'Cancelled' &&
                activeOrder.status !== 'completed' &&
                activeOrder.items.every((i) =>
                  ['awaiting_payment', 'unassigned', 'assigned', 'waiting_seller_shipment'].includes(
                    i.item_status
                  )
                ) && (
                  <div>
                    {confirmCancelId === activeOrder.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={cancelling}
                          onClick={() => handleCancelOrder(activeOrder.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-600 cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(activeOrder.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {t('track.cancelOrder')}
                      </button>
                    )}
                  </div>
                )}

              <div className="text-right">
                <div className="text-xs text-neutral-500">{t('track.orderTotal')}</div>
                <div className="font-mono text-lg font-bold text-[#C2410C] tabular-nums">
                  {formatETB(activeOrder.total_amount)}
                </div>
              </div>
            </div>
          </div>

          {activeOrder.payment_status === 'Pending Verification' && activeOrder.status !== 'Cancelled' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Waiting for Admin Payment Verification ({activeOrder.payment_method} Ref:{' '}
                  <span className="font-mono">{activeOrder.payment_reference}</span>)
                </p>
                <p className="mt-1 text-amber-800">
                  To protect buyers and sellers, agent dispatch starts immediately after Admin verifies your transfer receipt.
                </p>
              </div>
            </div>
          )}

          {activeOrder.payment_status === 'Rejected' && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3 text-xs text-red-900">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-red-900">
                    Payment Receipt Rejected ({activeOrder.payment_method} Ref:{' '}
                    <span className="font-mono">{activeOrder.payment_reference || '—'}</span>)
                  </p>
                  {activeOrder.verification_note && (
                    <p className="text-red-800 leading-relaxed">
                      <strong>Admin Feedback:</strong> {activeOrder.verification_note}
                    </p>
                  )}
                </div>
              </div>
              {activeOrder.rejection_proof_image && (
                <div className="space-y-1.5 pt-1">
                  <div className="font-semibold text-red-900">
                    {t('track.markedErrorTitle')}
                  </div>
                  <div className="rounded-xl overflow-hidden border border-red-200 max-w-xl">
                    <SecureProofImage
                      src={activeOrder.rejection_proof_image}
                      alt={`Marked rejection error for Order #${activeOrder.id}`}
                      zoomable
                      viewportClassName="h-72"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeOrder.proof_image && (
            <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-neutral-700">
                  <Lock className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                  <span className="font-semibold text-neutral-900">
                    {t('track.privateReceipt')}
                  </span>
                  {activeOrder.proof_sha256_short && (
                    <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                      · SHA-256 {activeOrder.proof_sha256_short}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowReceipt((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {showReceipt ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      {t('track.hideReceipt')}
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      {t('track.viewReceipt')}
                    </>
                  )}
                </button>
              </div>
              {showReceipt && (
                <div className="rounded-xl overflow-hidden border border-neutral-200 max-w-xl">
                  <SecureProofImage
                    src={activeOrder.proof_image}
                    alt={`Transfer receipt for Order #${activeOrder.id}`}
                    zoomable
                    viewportClassName="h-72"
                  />
                </div>
              )}
            </div>
          )}

          {activeOrder.sms_logs && activeOrder.sms_logs.length > 0 && (
            <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-neutral-900 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#C2410C]" />
                  Order SMS Updates
                </span>
                <span className="font-mono text-neutral-500">
                  {activeOrder.sms_logs[0].recipient_phone}
                </span>
              </div>
              <div className="divide-y divide-neutral-100">
                {activeOrder.sms_logs.slice(0, 3).map((sms) => (
                  <div key={sms.id} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
                    <p className="text-neutral-700 leading-relaxed">{sms.message}</p>
                    <div className="text-right shrink-0">
                      <span className="font-semibold text-[#C2410C]">
                        {sms.status === 'sent' ? 'Sent' : sms.status === 'logged_only' ? 'Dispatched' : sms.status}
                      </span>
                      <div className="font-mono text-[11px] text-neutral-400">
                        {formatDateTime(sms.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Item Cards */}
          {activeOrder.items.map((item: OrderItem) => {
            const isPlatform = item.delivery_handler === 'platform';
            const isSellerPickup = item.pickup_source === 'seller';
            const isLegacyShipped = item.item_status === 'shipped';
            const steps = isLegacyShipped
              ? LEGACY_SELLER_STEPS
              : isSellerPickup || !isPlatform
              ? SELLER_FLEET_STEPS
              : PLATFORM_STEPS;
            const rawIdx = steps.findIndex((s) => s.key === item.item_status);
            const currentIdx =
              rawIdx >= 0
                ? rawIdx
                : item.item_status === 'unassigned' && (isSellerPickup || !isPlatform)
                ? 1
                : rawIdx;
            const canAccept =
              isPlatform &&
              ['assigned', 'picked_up', 'on_the_way'].includes(item.item_status) &&
              !item.buyer_accepted;
            const timelineOpen = !!expandedTimeline[item.id];

            return (
              <div
                key={item.id}
                className="bg-white border border-neutral-200 rounded-xl overflow-hidden"
              >
                {/* Item Header */}
                <div className="p-5 bg-neutral-50/70 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={item.main_image}
                      alt={item.product_name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover border border-neutral-200 bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-neutral-900 truncate">
                        {item.product_name}
                      </h3>
                      <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>Qty {item.quantity}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
                          {isPlatform ? (
                            <>
                              <Truck className="w-3.5 h-3.5 text-[#C2410C]" />
                              {isSellerPickup
                                ? `Fleet Pickup (${item.seller_name || 'Seller'})`
                                : 'Platform Fleet'}
                            </>
                          ) : (
                            <>
                              <Store className="w-3.5 h-3.5 text-amber-700" />
                              {isSellerPickup
                                ? `Seller Packing → Fleet (${item.seller_name})`
                                : `Seller Direct (${item.seller_name})`}
                            </>
                          )}
                        </span>
                        <span>·</span>
                        <span>
                          {item.delivery_region === 'INSIDE_ADDIS'
                            ? 'Inside Addis'
                            : 'Outside Addis'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                      {formatETB(item.price_at_purchase * item.quantity)}
                    </div>
                    <div className="font-mono text-xs text-neutral-500 mt-0.5">
                      {item.delivery_fee === 0
                        ? 'Free delivery'
                        : `+ ${formatETB(item.delivery_fee)} delivery`}
                    </div>
                  </div>
                </div>

                {/* Progress Body */}
                <div className="p-5 space-y-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-neutral-500">
                      Item #{item.id} Status
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${statusBadgeStyle(
                        item.item_status
                      )}`}
                    >
                      {STATUS_LABELS[item.item_status] || item.item_status}
                    </span>
                  </div>

                  {/* Visual Stepper */}
                  {item.item_status !== 'awaiting_payment' &&
                    item.item_status !== 'cancelled' && (
                      <div className="relative pt-1">
                        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
                          {steps.map((step, idx) => {
                            const done =
                              item.item_status === 'delivered' ? true : idx < currentIdx;
                            const active =
                              item.item_status !== 'delivered' && idx === currentIdx;
                            return (
                              <div key={step.key} className="flex flex-col items-center text-center">
                                <div
                                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-colors ${
                                    done
                                      ? 'bg-[#EA580C] border-[#EA580C] text-white'
                                      : active
                                      ? 'bg-amber-500 border-amber-500 text-white'
                                      : 'bg-white border-neutral-300 text-neutral-400'
                                  }`}
                                >
                                  {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                                </div>
                                <span
                                  className={`mt-1.5 text-[11px] font-medium leading-tight ${
                                    done
                                      ? 'text-[#C2410C]'
                                      : active
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-neutral-400'
                                  }`}
                                >
                                  {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Unassigned Notice */}
                  {item.item_status === 'unassigned' && (
                    <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
                      All agents in your zone are currently offline or at capacity. Operations Admin has been alerted to assign an agent manually.
                    </div>
                  )}

                  {/* Agent Strip */}
                  {isPlatform && item.agent_name && (
                    <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#EA580C] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                          {item.agent_name[0]}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-neutral-900">
                            {item.agent_name}
                          </div>
                          <div className="text-xs text-neutral-500">Assigned Fleet Agent</div>
                        </div>
                      </div>
                      {item.agent_phone && (
                        <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-neutral-700">
                          <Phone className="w-3.5 h-3.5 text-[#C2410C]" />
                          {item.agent_phone}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Accept & Secret Code Generation */}
                  {canAccept && (
                    <div className="p-4 rounded-xl bg-[#FFF7ED]/60 border border-[#FED7AA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-xs text-neutral-700 leading-relaxed">
                        <p className="font-semibold text-neutral-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#C2410C]" />
                          {t('track.handoffPromptTitle')}
                        </p>
                        <p className="mt-1">
                          When your agent arrives or is en route, tap &ldquo;{t('track.acceptDelivery')}&rdquo; to generate your 6-character verification code.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyItemId === item.id}
                        onClick={() => handleAcceptDelivery(item.id)}
                        className="px-4 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {busyItemId === item.id ? 'Generating...' : t('track.acceptDelivery')}
                      </button>
                    </div>
                  )}

                  {/* Secret Code Display */}
                  {item.buyer_accepted === 1 &&
                    item.secret_code &&
                    item.item_status !== 'delivered' &&
                    item.item_status !== 'cancelled' && (
                      <div className="rounded-xl bg-neutral-900 text-white p-6 text-center space-y-2.5">
                        <div className="text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                          Verification Code — Read to Your Agent
                        </div>
                        <div className="flex items-center justify-center gap-3">
                          <div className="font-mono text-4xl font-bold tracking-[0.3em] text-amber-400">
                            {item.secret_code}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.secret_code!)}
                            className="p-2 rounded-lg bg-white/10 text-neutral-300 hover:bg-white/20 hover:text-white cursor-pointer"
                            title="Copy code"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-neutral-400">
                          Your agent submits this code upon handoff, and Admin verifies the match to complete delivery.
                        </p>
                      </div>
                    )}

                  {/* Seller Shipped Info & Confirm Receipt */}
                  {!isPlatform && item.item_status === 'shipped' && (
                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-xs text-blue-950 space-y-1">
                        <div className="font-semibold">
                          Shipped via {item.carrier_name || 'Seller Courier'}
                        </div>
                        <div className="font-mono text-[11px] text-blue-800">
                          Tracking: {item.tracking_number || 'N/A'} · ETA:{' '}
                          {item.estimated_days || '1-3 days'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyItemId === item.id}
                        onClick={() => handleConfirmSellerReceipt(item.id)}
                        className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
                      >
                        Confirm Package Received
                      </button>
                    </div>
                  )}

                  {/* Escrow Protection Strip */}
                  {item.escrow_status && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        item.escrow_status === 'paid'
                          ? 'bg-[#FFF7ED]/70 border-[#FED7AA] text-[#C2410C]'
                          : item.escrow_status === 'ready_for_payout'
                          ? 'bg-blue-50 border-blue-200 text-blue-900'
                          : item.escrow_status === 'refunded'
                          ? 'bg-neutral-50 border-neutral-200 text-neutral-600'
                          : 'bg-amber-50/70 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {item.escrow_status === 'held' && (
                            <>
                              <strong>Trade Assurance Protected:</strong> Payment is held safely in iSaw market Escrow until verified delivery.
                            </>
                          )}
                          {item.escrow_status === 'ready_for_payout' && (
                            <>
                              <strong>Delivery Verified:</strong> Escrow unlocked and seller payout queued for disbursement.
                            </>
                          )}
                          {item.escrow_status === 'paid' && (
                            <>
                              <strong>Escrow Settled:</strong> Seller payout released by Admin
                              {item.payout_reference ? (
                                <span className="font-mono ml-1">(Ref: {item.payout_reference})</span>
                              ) : null}
                              .
                            </>
                          )}
                          {item.escrow_status === 'refunded' && (
                            <>
                              <strong>Escrow Refunded:</strong> Order was cancelled before pickup/shipment.
                            </>
                          )}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] opacity-80 shrink-0">
                        {item.escrow_status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* Timeline Toggle */}
                  {item.events && item.events.length > 0 && (
                    <div className="pt-2 border-t border-neutral-100">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTimeline((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer"
                      >
                        {timelineOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        Delivery Event Timeline ({item.events.length})
                      </button>

                      {timelineOpen && (
                        <div className="mt-3 space-y-2.5 pl-3 border-l border-neutral-200">
                          {item.events.map((ev) => (
                            <div key={ev.id} className="text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-neutral-800">
                                  {ev.message}
                                </span>
                                <span className="font-mono text-[11px] text-neutral-400 shrink-0">
                                  {formatDateTime(ev.created_at)}
                                </span>
                              </div>
                              <div className="text-[11px] text-neutral-500 capitalize">
                                {ev.actor_role} · {ev.actor_name}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Order Receipt when all items are delivered */}
          {activeOrder.items.length > 0 &&
            activeOrder.items.every((i) => i.item_status === 'delivered') && (
              <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
                <div className="font-display text-sm font-bold text-[#C2410C]">
                  Final Order Receipt · All Items Delivered
                </div>
                <div className="divide-y divide-neutral-100 text-xs">
                  {activeOrder.items.map((i) => (
                    <div key={i.id} className="py-2 flex justify-between">
                      <span className="text-neutral-700">
                        {i.product_name} × {i.quantity} (Delivery:{' '}
                        {i.delivery_fee === 0 ? 'Free' : formatETB(i.delivery_fee)})
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatETB(i.price_at_purchase * i.quantity + i.delivery_fee)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-3 flex justify-between text-sm font-bold text-neutral-900">
                    <span>Total Settled</span>
                    <span className="font-mono text-[#C2410C] tabular-nums">
                      {formatETB(activeOrder.total_amount)}
                    </span>
                  </div>
                </div>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
