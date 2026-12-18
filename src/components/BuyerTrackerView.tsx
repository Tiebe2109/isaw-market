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
import {
  tPaymentMethod,
  tPlace,
  tStatus,
  useExtraTranslations,
} from '../lib/amharicHelpers';

interface BuyerTrackerViewProps {
  user: User | null;
  initialOrderId: number | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export function BuyerTrackerView({
  user,
  initialOrderId,
  syncTick = 0,
  onOpenAccount,
  onToast,
}: BuyerTrackerViewProps) {
  const { t, lang } = useI18n();
  const ex = useExtraTranslations();
  const tx = ex.trackerExtra;

  const platformSteps = [
    { key: 'assigned', label: tx.platformSteps.assigned },
    { key: 'picked_up', label: tx.platformSteps.picked_up },
    { key: 'on_the_way', label: tx.platformSteps.on_the_way },
    { key: 'pending_approval', label: tx.platformSteps.pending_approval },
    { key: 'delivered', label: tx.platformSteps.delivered },
  ];

  const sellerFleetSteps = [
    { key: 'waiting_seller_shipment', label: tx.sellerFleetSteps.waiting_seller_shipment },
    { key: 'assigned', label: tx.sellerFleetSteps.assigned },
    { key: 'picked_up', label: tx.sellerFleetSteps.picked_up },
    { key: 'on_the_way', label: tx.sellerFleetSteps.on_the_way },
    { key: 'pending_approval', label: tx.sellerFleetSteps.pending_approval },
    { key: 'delivered', label: tx.sellerFleetSteps.delivered },
  ];

  const legacySellerSteps = [
    { key: 'waiting_seller_shipment', label: tx.legacySellerSteps.waiting_seller_shipment },
    { key: 'shipped', label: tx.legacySellerSteps.shipped },
    { key: 'delivered', label: tx.legacySellerSteps.delivered },
  ];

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
      onToast(`${tx.handoffGeneratedToast} ${res.secret_code}`);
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
      onToast(tx.receiptConfirmedToast);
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
      onToast(tx.orderCancelledToast.replace('{id}', String(orderId)));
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
      onToast(`${tx.copiedCodeToast} ${code}`);
    } catch {
      onToast(`${tx.codePrefixToast} ${code}`);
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
                {tx.orderNumber.replace('{id}', String(o.id))} · {formatETB(o.total_amount, lang)} ·{' '}
                {tStatus(o.status, lang)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
            title={tx.refreshTitle}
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
                  {tx.orderNumber.replace('{id}', String(activeOrder.id))}
                </span>
                <span className="text-xs text-neutral-500">·</span>
                <span className="text-xs font-semibold text-neutral-700 capitalize">
                  {tStatus(activeOrder.status, lang).replace(/_/g, ' ')}
                </span>
                <span className="text-xs text-neutral-500">·</span>
                <span className="text-xs font-medium text-neutral-600">
                  {tPaymentMethod(activeOrder.payment_method, lang)} ({tStatus(activeOrder.payment_status, lang)})
                </span>
              </div>
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                <span>
                  {tPlace(activeOrder.city, lang)}
                  {activeOrder.subcity_region ? `, ${tPlace(activeOrder.subcity_region, lang)}` : ''} —{' '}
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
                          {cancelling ? tx.cancellingBtn : tx.confirmCancelBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-600 cursor-pointer"
                        >
                          {tx.keepBtn}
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
                  {formatETB(activeOrder.total_amount, lang)}
                </div>
              </div>
            </div>
          </div>

          {activeOrder.payment_status === 'Pending Verification' && activeOrder.status !== 'Cancelled' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {tx.waitingAdminVerify.replace(
                    '{method}',
                    tPaymentMethod(activeOrder.payment_method, lang)
                  )}
                  <span className="font-mono">{activeOrder.payment_reference}</span>)
                </p>
                <p className="mt-1 text-amber-800">
                  {tx.waitingAdminVerifyDesc}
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
                    {tx.receiptRejectedTitle.replace(
                      '{method}',
                      tPaymentMethod(activeOrder.payment_method, lang)
                    )}
                    <span className="font-mono">{activeOrder.payment_reference || '—'}</span>)
                  </p>
                  {activeOrder.verification_note && (
                    <p className="text-red-800 leading-relaxed">
                      <strong>{tx.adminFeedback}</strong> {activeOrder.verification_note}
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
                      alt={tx.markedRejectionAlt.replace('{id}', String(activeOrder.id))}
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
                      · {tx.hashPrefix} {activeOrder.proof_sha256_short}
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
                    alt={tx.transferReceiptAlt.replace('{id}', String(activeOrder.id))}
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
                  {tx.orderSmsUpdates}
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
                        {sms.status === 'sent'
                          ? tx.smsSent
                          : sms.status === 'logged_only'
                          ? tx.smsDispatched
                          : tStatus(sms.status, lang)}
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
              ? legacySellerSteps
              : isSellerPickup || !isPlatform
              ? sellerFleetSteps
              : platformSteps;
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
            const sellerLabel = item.seller_name || tx.sellerFallback;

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
                        <span>{tx.qtyWord} {item.quantity}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
                          {isPlatform ? (
                            <>
                              <Truck className="w-3.5 h-3.5 text-[#C2410C]" />
                              {isSellerPickup
                                ? tx.fleetPickupSeller.replace('{seller}', sellerLabel)
                                : tx.platformFleet}
                            </>
                          ) : (
                            <>
                              <Store className="w-3.5 h-3.5 text-amber-700" />
                              {isSellerPickup
                                ? tx.sellerPackingFleet.replace('{seller}', sellerLabel)
                                : tx.sellerDirect.replace('{seller}', sellerLabel)}
                            </>
                          )}
                        </span>
                        <span>·</span>
                        <span>
                          {item.delivery_region === 'INSIDE_ADDIS'
                            ? tx.insideAddis
                            : tx.outsideAddis}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                      {formatETB(item.price_at_purchase * item.quantity, lang)}
                    </div>
                    <div className="font-mono text-xs text-neutral-500 mt-0.5">
                      {item.delivery_fee === 0
                        ? tx.freeDelivery
                        : tx.deliveryFeePlus.replace('{fee}', formatETB(item.delivery_fee, lang))}
                    </div>
                  </div>
                </div>

                {/* Progress Body */}
                <div className="p-5 space-y-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-neutral-500">
                      {tx.itemStatusLabel.replace('{id}', String(item.id))}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${statusBadgeStyle(
                        item.item_status
                      )}`}
                    >
                      {lang === 'am'
                        ? tStatus(item.item_status, lang)
                        : STATUS_LABELS[item.item_status] || item.item_status}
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
                      {tx.unassignedNotice}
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
                          <div className="text-xs text-neutral-500">{tx.assignedFleetAgent}</div>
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
                          {tx.acceptInstructionBefore}
                          {t('track.acceptDelivery')}
                          {tx.acceptInstructionAfter}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyItemId === item.id}
                        onClick={() => handleAcceptDelivery(item.id)}
                        className="px-4 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {busyItemId === item.id ? ex.tracker.generatingCode : t('track.acceptDelivery')}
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
                          {tx.verificationCodeBanner}
                        </div>
                        <div className="flex items-center justify-center gap-3">
                          <div className="font-mono text-4xl font-bold tracking-[0.3em] text-amber-400">
                            {item.secret_code}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.secret_code!)}
                            className="p-2 rounded-lg bg-white/10 text-neutral-300 hover:bg-white/20 hover:text-white cursor-pointer"
                            title={tx.copyCodeTitle}
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-neutral-400">
                          {tx.codeSubmitExplain}
                        </p>
                      </div>
                    )}

                  {/* Seller Shipped Info & Confirm Receipt */}
                  {!isPlatform && item.item_status === 'shipped' && (
                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-xs text-blue-950 space-y-1">
                        <div className="font-semibold">
                          {tx.shippedVia} {item.carrier_name || tx.sellerCourierFallback}
                        </div>
                        <div className="font-mono text-[11px] text-blue-800">
                          {tx.trackingLabel} {item.tracking_number || tx.naLabel} · {tx.etaLabel}{' '}
                          {item.estimated_days || tx.defaultEta}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyItemId === item.id}
                        onClick={() => handleConfirmSellerReceipt(item.id)}
                        className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
                      >
                        {tx.confirmPackageReceived}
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
                              <strong>{tx.escrowHeldStrong}</strong> {tx.escrowHeldBody}
                            </>
                          )}
                          {item.escrow_status === 'ready_for_payout' && (
                            <>
                              <strong>{tx.escrowReadyStrong}</strong> {tx.escrowReadyBody}
                            </>
                          )}
                          {item.escrow_status === 'paid' && (
                            <>
                              <strong>{tx.escrowPaidStrong}</strong> {tx.escrowPaidBody}
                              {item.payout_reference ? (
                                <span className="font-mono ml-1">
                                  ({tx.refPrefix} {item.payout_reference})
                                </span>
                              ) : null}
                            </>
                          )}
                          {item.escrow_status === 'refunded' && (
                            <>
                              <strong>{tx.escrowRefundedStrong}</strong> {tx.escrowRefundedBody}
                            </>
                          )}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] opacity-80 shrink-0">
                        {lang === 'am'
                          ? tStatus(item.escrow_status, lang)
                          : item.escrow_status.replace(/_/g, ' ').toUpperCase()}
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
                        {tx.eventTimelineCount.replace('{count}', String(item.events.length))}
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
                                {tStatus(ev.actor_role, lang)} · {ev.actor_name}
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
                  {tx.finalReceiptTitle}
                </div>
                <div className="divide-y divide-neutral-100 text-xs">
                  {activeOrder.items.map((i) => (
                    <div key={i.id} className="py-2 flex justify-between">
                      <span className="text-neutral-700">
                        {i.product_name} × {i.quantity} ({tx.deliveryColon}{' '}
                        {i.delivery_fee === 0 ? tx.freeWord : formatETB(i.delivery_fee, lang)})
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatETB(i.price_at_purchase * i.quantity + i.delivery_fee, lang)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-3 flex justify-between text-sm font-bold text-neutral-900">
                    <span>{tx.totalSettled}</span>
                    <span className="font-mono text-[#C2410C] tabular-nums">
                      {formatETB(activeOrder.total_amount, lang)}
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
