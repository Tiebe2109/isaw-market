import { useState, useEffect, useCallback } from 'react';
import {
  Check,
  AlertTriangle,
  Flag,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  X,
  ArrowRight,
  Clock,
  Store,
} from 'lucide-react';
import type { AgentDelivery, User } from '../types';
import { apiFetch, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface AgentProfile {
  id: number;
  name: string;
  phone: string;
  region: string | null;
  is_online: number;
  stats: {
    active: number;
    delivered: number;
    total: number;
    total_fees: number;
  };
}

interface AgentConsoleViewProps {
  user: User | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const STEPS = ['assigned', 'picked_up', 'on_the_way', 'pending_approval', 'delivered'];
const STEP_LABELS: Record<string, string> = {
  assigned: 'Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'En Route',
  pending_approval: 'Code Sent',
  delivered: 'Delivered',
};

const REGIONS = [
  'Addis Ketema',
  'Akaky Kaliti',
  'Arada',
  'Bole',
  'Gulele',
  'Kirkos',
  'Kolfe Keranio',
  'Lemi Kura',
  'Lideta',
  'Nifas Silk-Lafto',
  'Yeka',
  'Adama',
  'Bahir Dar',
  'Dessie',
  'Dire Dawa',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Mekelle',
];

export function AgentConsoleView({
  user,
  syncTick = 0,
  onOpenAccount,
  onToast,
}: AgentConsoleViewProps) {
  const { t } = useI18n();
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [deliveries, setDeliveries] = useState<AgentDelivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [codeInputs, setCodeInputs] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  // Flag / Report Modal
  const [flagItemId, setFlagItemId] = useState<number | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagNote, setFlagNote] = useState('');
  const [flagBusy, setFlagBusy] = useState(false);

  const isAuthorized = user && (user.role === 'agent' || user.role === 'admin');

  const loadData = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const [prof, list] = await Promise.all([
        apiFetch<AgentProfile>('/api/agent/profile'),
        apiFetch<AgentDelivery[]>('/api/agent/deliveries'),
      ]);
      setProfile(prof);
      setDeliveries(list);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, onToast]);

  useEffect(() => {
    loadData();
  }, [loadData, syncTick]);

  if (!isAuthorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-neutral-900">
            Agent Fleet Console
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            Sign in with a Delivery Agent account to toggle availability, advance pickups, submit buyer handoff codes, and file delivery reports.
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer"
          >
            Sign In as Agent
          </button>
        </div>
      </div>
    );
  }

  const handleToggleOnline = async () => {
    if (!profile) return;
    const nextOnline = profile.is_online ? 0 : 1;
    try {
      await apiFetch('/api/agent/status', {
        method: 'PATCH',
        body: JSON.stringify({ is_online: !!nextOnline }),
      });
      setProfile((prev) => (prev ? { ...prev, is_online: nextOnline } : prev));
      onToast(nextOnline ? 'You are now Online for auto-dispatch' : 'You are now Offline');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleRegionChange = async (region: string) => {
    if (!profile) return;
    try {
      await apiFetch('/api/agent/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profile.name, region }),
      });
      setProfile((prev) => (prev ? { ...prev, region } : prev));
      onToast(`Assigned zone updated to ${region}`);
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleAdvance = async (itemId: number, nextStatus: 'picked_up' | 'on_the_way') => {
    setBusyId(itemId);
    try {
      await apiFetch(`/api/deliveries/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      onToast(`Delivery marked ${nextStatus.replace(/_/g, ' ')}`);
      await loadData();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitCode = async (itemId: number) => {
    const code = (codeInputs[itemId] || '').trim().toUpperCase();
    if (code.length < 4) {
      onToast('Enter the full 6-character code from the buyer', 'err');
      return;
    }
    setBusyId(itemId);
    try {
      await apiFetch(`/api/deliveries/${itemId}/submit-code`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      onToast('Code verified & sent to Admin for final approval');
      await loadData();
    } catch (err) {
      onToast((err as Error).message, 'err');
      setCodeInputs((prev) => ({ ...prev, [itemId]: '' }));
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitFlag = async () => {
    if (!flagItemId || !flagReason) {
      onToast('Select a problem category', 'err');
      return;
    }
    setFlagBusy(true);
    try {
      await apiFetch(`/api/deliveries/${flagItemId}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: flagReason, note: flagNote }),
      });
      onToast('Problem report sent to Operations Admin');
      setFlagItemId(null);
      setFlagReason('');
      setFlagNote('');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setFlagBusy(false);
    }
  };

  const needCodeCount = deliveries.filter((d) => d.delivery_status === 'on_the_way').length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Agent Header & Availability Controls */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-neutral-900">
            {t('agent.title')}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {profile?.name || user.name} · {profile?.phone || user.phone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500">{t('agent.zone')}</span>
            <select
              value={profile?.region || ''}
              onChange={(e) => handleRegionChange(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="">{t('agent.allZones')}</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleToggleOnline}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              profile?.is_online
                ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                : 'bg-neutral-100 border-neutral-300 text-neutral-700'
            }`}
          >
            {profile?.is_online ? t('agent.online') : t('agent.offline')}
          </button>

          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-xs text-neutral-500 font-medium">Active Tasks</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {profile?.stats.active ?? 0}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-xs text-neutral-500 font-medium">Need Buyer Code</div>
          <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums mt-1">
            {needCodeCount}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-xs text-neutral-500 font-medium">Completed</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {profile?.stats.delivered ?? 0}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-xs text-neutral-500 font-medium">Fees Credited</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {formatETB(profile?.stats.total_fees ?? 0)}
          </div>
        </div>
      </div>

      {/* Deliveries List */}
      {deliveries.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
          No deliveries assigned to you right now. Keep your status Online to receive zone-matched dispatches.
        </div>
      ) : (
        <div className="space-y-4">
          {deliveries.map((d) => {
            const st = d.delivery_status;
            const ci = STEPS.indexOf(st);
            const isEnRoute = st === 'on_the_way';
            const isPendingApproval = st === 'pending_approval';
            const isDelivered = st === 'delivered';
            const buyerReady = !!d.buyer_accepted;

            return (
              <div
                key={d.delivery_id}
                className={`bg-white border rounded-xl overflow-hidden ${
                  isEnRoute
                    ? 'border-[#EA580C]'
                    : isDelivered
                    ? 'border-neutral-200 opacity-75'
                    : 'border-neutral-200'
                }`}
              >
                {/* Header */}
                <div className="px-5 py-4 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-display text-base font-bold text-neutral-900">
                      Item #{d.order_item_id} · Order #{d.order_id} — {d.product_name}
                    </div>
                    <div className="text-xs text-neutral-600 flex items-center gap-3 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                        {d.city}
                        {d.subcity_region ? `, ${d.subcity_region}` : ''} — {d.specific_address}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3.5 h-3.5 text-[#C2410C]" />
                        {d.buyer_name} ({d.buyer_phone})
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                        Delivery Fee
                      </div>
                      <div className="font-mono text-lg font-bold text-[#C2410C] tabular-nums">
                        {formatETB(d.delivery_fee)}
                      </div>
                    </div>
                    <div className="font-mono text-xs font-semibold tabular-nums">
                      {d.collect_amount > 0 ? (
                        <span className="text-amber-700">Collect COD: {formatETB(d.collect_amount)}</span>
                      ) : (
                        <span className="text-neutral-500">Prepaid · Collect ETB 0</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                  {/* 2-Stop Pickup -> Drop-off Route */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div
                      className={`p-3.5 rounded-xl border ${
                        d.pickup_source === 'seller'
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-neutral-50 border-neutral-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-amber-700" />
                        {d.pickup_source === 'seller' ? 'Leg 1 · Pickup from Seller' : 'Leg 1 · Pickup from Hub'}
                      </div>
                      <div className="font-semibold text-neutral-900 mt-1">
                        {d.pickup_source === 'seller'
                          ? d.seller_name || 'Partner Seller'
                          : 'iSaw market Central Hub'}
                      </div>
                      <div className="text-neutral-700 mt-0.5">
                        {d.seller_pickup_address || 'iSaw market Bole Hub'}
                      </div>
                      {d.pickup_source === 'seller' && d.seller_phone && (
                        <div className="font-mono text-neutral-700 mt-1">
                          Seller Phone: {d.seller_phone}
                        </div>
                      )}
                      {d.seller_pickup_note && (
                        <div className="mt-1.5 text-amber-900 bg-white/80 px-2.5 py-1.5 rounded border border-amber-200/80">
                          Note: {d.seller_pickup_note}
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 rounded-xl border bg-neutral-50 border-neutral-200">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                        Leg 2 · Deliver to Buyer
                      </div>
                      <div className="font-semibold text-neutral-900 mt-1">
                        {d.buyer_name} · <span className="font-mono">{d.buyer_phone}</span>
                      </div>
                      <div className="text-neutral-700 mt-0.5">
                        {d.city}
                        {d.subcity_region ? `, ${d.subcity_region}` : ''} — {d.specific_address}
                      </div>
                      {d.landmark && (
                        <div className="text-neutral-500 mt-0.5">Landmark: {d.landmark}</div>
                      )}
                    </div>
                  </div>

                  {/* Pipeline */}
                  <div className="grid grid-cols-5 gap-2">
                    {STEPS.map((step, idx) => {
                      const done = isDelivered ? true : idx < ci;
                      const current = !isDelivered && idx === ci;
                      return (
                        <div key={step} className="flex flex-col items-center text-center">
                          <div
                            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold ${
                              done
                                ? 'bg-[#EA580C] border-[#EA580C] text-white'
                                : current
                                ? 'bg-amber-500 border-amber-500 text-white'
                                : 'bg-white border-neutral-300 text-neutral-400'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </div>
                          <span
                            className={`mt-1.5 text-[11px] font-medium ${
                              done
                                ? 'text-[#C2410C]'
                                : current
                                ? 'text-amber-700 font-semibold'
                                : 'text-neutral-400'
                            }`}
                          >
                            {STEP_LABELS[step]}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Step Actions */}
                  {st === 'assigned' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busyId === d.order_item_id}
                        onClick={() => handleAdvance(d.order_item_id, 'picked_up')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                      >
                        {d.pickup_source === 'seller' ? 'Picked Up from Seller' : 'Picked Up from Hub'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlagItemId(d.order_item_id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-red-500 hover:text-red-600 cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Report Problem
                      </button>
                    </div>
                  )}

                  {st === 'picked_up' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busyId === d.order_item_id}
                        onClick={() => handleAdvance(d.order_item_id, 'on_the_way')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                      >
                        Mark as En Route
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlagItemId(d.order_item_id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-red-500 hover:text-red-600 cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Report Problem
                      </button>
                    </div>
                  )}

                  {isEnRoute && (
                    <div className="space-y-3">
                      {d.reject_reason === 'admin_rejected' && (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">Previous code submission rejected by Admin</p>
                            <p className="mt-0.5 text-amber-800">
                              {d.reject_note || 'Please re-confirm the 6-character verification code with the buyer.'}
                            </p>
                          </div>
                        </div>
                      )}

                      {!buyerReady && (
                        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">Buyer has not accepted delivery yet</p>
                            <p className="mt-0.5 text-red-800">
                              Ask {d.buyer_name} to open Track Delivery and tap &ldquo;I Accept This Delivery&rdquo; so their 6-character code unlocks.
                            </p>
                          </div>
                        </div>
                      )}

                      <div
                        className={`p-4 rounded-xl border ${
                          buyerReady
                            ? 'bg-[#FFF7ED]/60 border-[#FED7AA]'
                            : 'bg-neutral-50 border-neutral-200 opacity-60 pointer-events-none'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-[#C2410C] flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4" />
                            Enter Buyer&apos;s 6-Character Verification Code
                          </span>
                          {d.failed_code_attempts > 0 && (
                            <span className="text-xs font-semibold text-red-600">
                              {d.failed_code_attempts} failed attempt(s)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            value={codeInputs[d.order_item_id] || ''}
                            onChange={(e) =>
                              setCodeInputs((prev) => ({
                                ...prev,
                                [d.order_item_id]: e.target.value.toUpperCase(),
                              }))
                            }
                            maxLength={6}
                            placeholder="XXXXXX"
                            className="flex-1 px-4 py-2.5 rounded-lg border-2 border-neutral-300 bg-white text-center font-mono text-xl font-bold tracking-[0.35em] uppercase focus:outline-none focus:border-[#EA580C]"
                          />
                          <button
                            type="button"
                            disabled={!buyerReady || busyId === d.order_item_id}
                            onClick={() => handleSubmitCode(d.order_item_id)}
                            className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {busyId === d.order_item_id ? 'Verifying...' : 'Submit Code'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() => setFlagItemId(d.order_item_id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-red-500 hover:text-red-600 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Report Problem
                        </button>
                      </div>
                    </div>
                  )}

                  {isPendingApproval && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-700" />
                      Code {d.agent_submitted_code} submitted — awaiting final Admin sign-off.
                    </div>
                  )}

                  {isDelivered && (
                    <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" />
                      Delivery verified and completed.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report Problem Modal */}
      {flagItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                Report Delivery Issue
              </h3>
              <button
                type="button"
                onClick={() => setFlagItemId(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">
              Submit an issue report directly to Operations Admin so they can coordinate with the buyer or reassign.
            </p>
            <div className="space-y-3">
              <select
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white"
              >
                <option value="">Select problem type...</option>
                <option value="buyer_not_responding">Buyer not responding</option>
                <option value="buyer_not_accepting">Buyer refuses to accept delivery</option>
                <option value="wrong_address">Wrong or unclear address</option>
                <option value="buyer_not_home">Buyer not home / unreachable</option>
                <option value="item_damaged">Package appears damaged</option>
                <option value="other">Other issue</option>
              </select>
              <textarea
                value={flagNote}
                onChange={(e) => setFlagNote(e.target.value)}
                rows={3}
                placeholder="Additional details for Admin..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagItemId(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={flagBusy}
                onClick={handleSubmitFlag}
                className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
              >
                {flagBusy ? 'Sending...' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
