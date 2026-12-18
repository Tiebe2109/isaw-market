import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  UserPlus,
  AlertTriangle,
  ShieldCheck,
  X,
  ArrowRightLeft,
  Clock,
  Download,
  History,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
  Fingerprint,
  Paintbrush,
} from 'lucide-react';
import type {
  AdminBypassReportsResponse,
  AdminDeliveryRow,
  AdminEscrowResponse,
  AdminOrderAuditResponse,
  AdminOrdersResponse,
  AdminShopsResponse,
  AdminSmsResponse,
  AdminTelegramResponse,
  AdminTradeResponse,
  AdminUsersResponse,
  UnassignedItemRow,
  AgentSummary,
  DeliveryReport,
  DeliveryEvent,
  Order,
  PaymentAuditLog,
  User,
} from '../types';
import {
  apiFetch,
  getStoredToken,
  formatETB,
  formatDateTime,
  statusBadgeStyle,
} from '../lib/api';
import { AdminEscrowTab } from './AdminEscrowTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminShopsTab } from './AdminShopsTab';
import { AdminSmsTab } from './AdminSmsTab';
import { AdminTradeTab } from './AdminTradeTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminDelalawTab } from './AdminDelalawTab';
import type { DelalawOverviewResponse } from './DelalawView';
import { SecureProofImage } from './SecureProofImage';
import { ReceiptAnnotatorModal } from './ReceiptAnnotatorModal';
import { useI18n } from '../lib/i18n';
import {
  useExtraTranslations,
  tPlace,
  tStatus,
  tPaymentMethod,
} from '../lib/amharicHelpers';

interface AdminControlViewProps {
  user: User | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

type AdminTab =
  | 'approvals'
  | 'unassigned'
  | 'payments'
  | 'orders'
  | 'deliveries'
  | 'escrow'
  | 'shops'
  | 'trade'
  | 'users'
  | 'delalaw'
  | 'sms'
  | 'fleet';

export function AdminControlView({
  user,
  syncTick = 0,
  onOpenAccount,
  onToast,
}: AdminControlViewProps) {
  const { t, lang } = useI18n();
  const ex = useExtraTranslations();
  const tw = ex.admin.tower;
  const cm = ex.admin.common;
  const [tab, setTab] = useState<AdminTab>('approvals');
  const [allDeliveries, setAllDeliveries] = useState<AdminDeliveryRow[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<AdminDeliveryRow[]>([]);
  const [unassigned, setUnassigned] = useState<UnassignedItemRow[]>([]);
  const [pendingPayments, setPendingPayments] = useState<Order[]>([]);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [reports, setReports] = useState<DeliveryReport[]>([]);
  const [escrowData, setEscrowData] = useState<AdminEscrowResponse | null>(null);
  const [ordersData, setOrdersData] = useState<AdminOrdersResponse | null>(null);
  const [shopsData, setShopsData] = useState<AdminShopsResponse | null>(null);
  const [usersData, setUsersData] = useState<AdminUsersResponse | null>(null);
  const [tradeData, setTradeData] = useState<AdminTradeResponse | null>(null);
  const [bypassData, setBypassData] = useState<AdminBypassReportsResponse | null>(null);
  const [smsData, setSmsData] = useState<AdminSmsResponse | null>(null);
  const [telegramData, setTelegramData] = useState<AdminTelegramResponse | null>(null);
  const [delalawData, setDelalawData] = useState<DelalawOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Filters & Selections
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [assignSelect, setAssignSelect] = useState<Record<number, number>>({});
  const [reassignItem, setReassignItem] = useState<AdminDeliveryRow | null>(null);
  const [reassignAgentId, setReassignAgentId] = useState<number | ''>('');
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});
  const [revealedPaymentContacts, setRevealedPaymentContacts] = useState<Record<number, boolean>>({});
  const [proofPreview, setProofPreview] = useState<{ order: Order; url: string } | null>(null);
  const [proofLightboxVariant, setProofLightboxVariant] = useState<'proof' | 'rejection_proof'>('proof');
  const [proofAuditLogs, setProofAuditLogs] = useState<PaymentAuditLog[]>([]);
  const [proofAuditLoading, setProofAuditLoading] = useState(false);
  const [annotateRejectOrder, setAnnotateRejectOrder] = useState<Order | null>(null);

  // Guided Payment Verification Modal
  const [verifyModalOrder, setVerifyModalOrder] = useState<Order | null>(null);
  const [verifyAmountInput, setVerifyAmountInput] = useState('');
  const [verifyRefInput, setVerifyRefInput] = useState('');
  const [verifyNoteInput, setVerifyNoteInput] = useState('');
  const [verifyingSubmit, setVerifyingSubmit] = useState(false);
  const [verifyAuditLogs, setVerifyAuditLogs] = useState<PaymentAuditLog[]>([]);
  const [verifyAuditLoading, setVerifyAuditLoading] = useState(false);

  // Audit Timeline Modal
  const [timelineRow, setTimelineRow] = useState<AdminDeliveryRow | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<DeliveryEvent[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  // Add Agent Modal
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [newAgentEmail, setNewAgentEmail] = useState('');
  const [newAgentPassword, setNewAgentPassword] = useState('');
  const [newAgentRegion, setNewAgentRegion] = useState('Bole');
  const [addingAgent, setAddingAgent] = useState(false);

  // Reset Agent Password Modal
  const [resetAgentTarget, setResetAgentTarget] = useState<{ id: number; name: string } | null>(null);
  const [resetAgentPassword, setResetAgentPassword] = useState('');
  const [resettingAgentPwd, setResettingAgentPwd] = useState(false);

  const isAdmin = user?.role === 'admin';

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [all, pend, unass, pay, ag, rep, esc, ords, sh, usr, trd, byp, sms, tg, del] = await Promise.all([
        apiFetch<AdminDeliveryRow[]>('/api/admin/deliveries'),
        apiFetch<AdminDeliveryRow[]>('/api/admin/deliveries/pending'),
        apiFetch<UnassignedItemRow[]>('/api/admin/deliveries/unassigned'),
        apiFetch<Order[]>('/api/admin/orders/pending-payments'),
        apiFetch<AgentSummary[]>('/api/admin/agents'),
        apiFetch<DeliveryReport[]>('/api/admin/reports'),
        apiFetch<AdminEscrowResponse>('/api/admin/escrow'),
        apiFetch<AdminOrdersResponse>('/api/admin/orders'),
        apiFetch<AdminShopsResponse>('/api/admin/shops'),
        apiFetch<AdminUsersResponse>('/api/admin/users'),
        apiFetch<AdminTradeResponse>('/api/admin/trade'),
        apiFetch<AdminBypassReportsResponse>('/api/admin/bypass-reports'),
        apiFetch<AdminSmsResponse>('/api/admin/sms'),
        apiFetch<AdminTelegramResponse>('/api/admin/telegram'),
        apiFetch<DelalawOverviewResponse>('/api/delalaw/overview'),
      ]);
      setAllDeliveries(all);
      setPendingApprovals(pend);
      setUnassigned(unass);
      setPendingPayments(pay);
      setAgents(ag);
      setReports(rep);
      setEscrowData(esc);
      setOrdersData(ords);
      setShopsData(sh);
      setUsersData(usr);
      setTradeData(trd);
      setBypassData(byp);
      setSmsData(sms);
      setTelegramData(tg);
      setDelalawData(del);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll, syncTick]);

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-neutral-900">{tw.gateTitle}</h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">{tw.gateDesc}</p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer"
          >
            {tw.signInBtn}
          </button>
        </div>
      </div>
    );
  }

  const handleApproveCode = async (itemId: number) => {
    try {
      await apiFetch(`/api/admin/deliveries/${itemId}/approve`, { method: 'POST' });
      onToast(tw.toasts.deliveryApproved);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleRejectCode = async (itemId: number) => {
    try {
      await apiFetch(`/api/admin/deliveries/${itemId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin rejected code submission' }),
      });
      onToast(tw.toasts.codeRejected);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleAssignAgent = async (itemId: number) => {
    const agentId = assignSelect[itemId];
    if (!agentId) {
      onToast(tw.toasts.chooseAgent, 'err');
      return;
    }
    try {
      await apiFetch('/api/admin/deliveries/assign', {
        method: 'POST',
        body: JSON.stringify({ order_item_id: itemId, agent_id: agentId }),
      });
      onToast(tw.toasts.agentAssigned);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleAutoDispatchAll = async () => {
    try {
      const res = await apiFetch<{ assigned_count: number; remaining: number }>(
        '/api/admin/deliveries/auto-dispatch',
        { method: 'POST' }
      );
      onToast(
        tw.toasts.autoDispatched
          .replace('{assigned}', String(res.assigned_count))
          .replace('{remaining}', String(res.remaining))
      );
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const loadOrderPaymentAudit = async (
    orderId: number,
    setLogs: (logs: PaymentAuditLog[]) => void,
    setBusy: (busy: boolean) => void
  ) => {
    setBusy(true);
    try {
      const res = await apiFetch<AdminOrderAuditResponse>(`/api/admin/orders/${orderId}/payment-audit`);
      setLogs(res.logs || []);
    } catch {
      setLogs([]);
    } finally {
      setBusy(false);
    }
  };

  const openProofPreview = (order: Order) => {
    const initialUrl = order.proof_image || order.rejection_proof_image;
    if (!initialUrl) return;
    setProofLightboxVariant(order.proof_image ? 'proof' : 'rejection_proof');
    setProofPreview({ order, url: initialUrl });
    setProofAuditLogs([]);
    void loadOrderPaymentAudit(order.id, setProofAuditLogs, setProofAuditLoading);
  };

  const openApproveModal = (order: Order) => {
    setVerifyModalOrder(order);
    setVerifyAmountInput('');
    setVerifyRefInput(order.payment_reference || '');
    setVerifyNoteInput('');
    setVerifyAuditLogs([]);
    void loadOrderPaymentAudit(order.id, setVerifyAuditLogs, setVerifyAuditLoading);
  };

  const handleConfirmApprove = async () => {
    if (!verifyModalOrder) return;
    const parsedAmt = Number(verifyAmountInput);
    if (!verifyAmountInput.trim() || !Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      onToast(tw.toasts.enterExactEtb, 'err');
      return;
    }
    setVerifyingSubmit(true);
    try {
      await apiFetch(`/api/admin/orders/${verifyModalOrder.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'approve',
          verified_amount: parsedAmt,
          verified_reference: verifyRefInput.trim() || undefined,
          verification_note: verifyNoteInput.trim() || undefined,
        }),
      });
      onToast(tw.toasts.orderVerified.replace('{id}', String(verifyModalOrder.id)));
      setVerifyModalOrder(null);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setVerifyingSubmit(false);
    }
  };

  const handleRejectPayment = async (orderId: number) => {
    const reason = (rejectReasons[orderId] || '').trim();
    if (reason.length < 5) {
      onToast(tw.toasts.enterRejectReason, 'err');
      return;
    }
    try {
      await apiFetch(`/api/admin/orders/${orderId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'reject', reason }),
      });
      onToast(tw.toasts.orderRejected.replace('{id}', String(orderId)));
      setRejectReasons((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignItem || !reassignAgentId) return;
    try {
      await apiFetch(`/api/admin/deliveries/${reassignItem.order_item_id}/reassign`, {
        method: 'PATCH',
        body: JSON.stringify({ agent_id: reassignAgentId }),
      });
      onToast(tw.toasts.reassigned);
      setReassignItem(null);
      setReassignAgentId('');
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleResolveReport = async (reportId: number) => {
    try {
      await apiFetch(`/api/admin/reports/${reportId}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({
          resolution_note: resolutionNotes[reportId] || 'Resolved by operations admin',
        }),
      });
      onToast(tw.toasts.reportResolved);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleAgentStatus = async (agentId: number, status: string) => {
    try {
      await apiFetch(`/api/admin/agents/${agentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`${tw.toasts.agentStatusUpdated} ${tStatus(status, lang)}`);
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleScanStale = async () => {
    try {
      const res = await apiFetch<{ staleAssigned: number; unassignedAlerts: number }>(
        '/api/admin/scan-stale',
        { method: 'POST' }
      );
      onToast(
        tw.toasts.staleScanDone
          .replace('{stale}', String(res.staleAssigned))
          .replace('{unassigned}', String(res.unassignedAlerts))
      );
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleOpenTimeline = async (row: AdminDeliveryRow) => {
    setTimelineRow(row);
    setTimelineEvents([]);
    setTimelineLoading(true);
    try {
      const events = await apiFetch<DeliveryEvent[]>(
        `/api/admin/deliveries/${row.order_item_id}/events`
      );
      setTimelineEvents(events);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleCreateAgent = async () => {
    if (!newAgentName.trim() || !newAgentPhone.trim() || !newAgentPassword) {
      onToast(tw.toasts.enterAgentFields, 'err');
      return;
    }
    if (newAgentPassword.length < 6) {
      onToast(tw.toasts.minPwd6, 'err');
      return;
    }
    setAddingAgent(true);
    try {
      await apiFetch<{ success: boolean }>('/api/admin/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: newAgentName.trim(),
          phone: newAgentPhone.trim(),
          email: newAgentEmail.trim() || undefined,
          password: newAgentPassword,
          region: newAgentRegion,
        }),
      });
      onToast(tw.toasts.agentCreated.replace('{name}', newAgentName.trim()));
      setShowAddAgent(false);
      setNewAgentName('');
      setNewAgentPhone('');
      setNewAgentEmail('');
      setNewAgentPassword('');
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setAddingAgent(false);
    }
  };

  const handleResetAgentPassword = async () => {
    if (!resetAgentTarget) return;
    if (!resetAgentPassword || resetAgentPassword.length < 6) {
      onToast(tw.toasts.minPwd6, 'err');
      return;
    }
    setResettingAgentPwd(true);
    try {
      await apiFetch<{ success: boolean }>(
        `/api/admin/agents/${resetAgentTarget.id}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({ password: resetAgentPassword }),
        }
      );
      onToast(tw.toasts.pwdUpdated.replace('{name}', resetAgentTarget.name));
      setResetAgentTarget(null);
      setResetAgentPassword('');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setResettingAgentPwd(false);
    }
  };

  const handleExportSql = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/admin/export-sql', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tw.toasts.sqlExportFailed);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'isaw-market-backup.sql';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast(tw.toasts.sqlDownloaded);
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const openReportsCount = reports.filter((r) => !r.resolved).length;
  const openActionQueue =
    pendingPayments.length +
    pendingApprovals.length +
    unassigned.length +
    (bypassData?.summary.open ?? 0) +
    openReportsCount;
  const escrowActiveTotal =
    (escrowData?.summary.held_amount ?? 0) + (escrowData?.summary.ready_amount ?? 0);

  const filteredTable = allDeliveries.filter((d) => {
    if (statusFilter !== 'all' && d.delivery_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [d.product_name, d.buyer_name, d.agent_name || '', String(d.order_id), d.city]
        .some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-neutral-900">
            {t('admin.title')}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {t('admin.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportSql}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {tw.exportSql}
          </button>
          <button
            type="button"
            onClick={handleScanStale}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            {tw.scanStale}
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tw.kpiGmv}</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {formatETB(ordersData?.summary.gross_gmv_etb ?? 0, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {ordersData?.summary.total_orders ?? 0} {tw.kpiTotalOrdersSuffix}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tw.kpiActionQueue}</div>
          <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums mt-1">
            {openActionQueue}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{tw.kpiActionQueueSub}</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tw.kpiEscrow}</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {formatETB(escrowActiveTotal, lang)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {escrowData?.summary.ready_count ?? 0} {tw.kpiReadyRelease}
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tw.kpiUsersShops}</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {usersData?.summary.total ?? 0}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {shopsData?.summary.active_shops ?? 0} {tw.kpiActiveShopsSuffix} ·{' '}
            {usersData?.summary.telegram_linked ?? 0} {tw.kpiTelegramSuffix}
          </div>
        </div>
      </div>

      {/* Workspace Tab Selector */}
      <div className="flex items-center gap-1.5 p-1 bg-neutral-100 rounded-xl overflow-x-auto w-fit max-w-full">
        {(
          [
            { id: 'approvals', label: `${tw.tabs.approvals} (${pendingApprovals.length})` },
            { id: 'unassigned', label: `${tw.tabs.unassigned} (${unassigned.length})` },
            { id: 'payments', label: `${tw.tabs.payments} (${pendingPayments.length})` },
            { id: 'orders', label: `${tw.tabs.orders} (${ordersData?.summary.total_orders ?? 0})` },
            { id: 'deliveries', label: `${tw.tabs.deliveries} (${allDeliveries.length})` },
            { id: 'escrow', label: `${tw.tabs.escrow} (${escrowData?.summary.ready_count ?? 0})` },
            {
              id: 'shops',
              label: `${tw.tabs.shops} (${shopsData?.summary.total_shops ?? 0})${
                bypassData?.summary.open ? ` · ${bypassData.summary.open} ${tw.tabs.alertsSuffix}` : ''
              }`,
            },
            { id: 'trade', label: `${tw.tabs.trade} (${tradeData?.summary.open_rfqs ?? 0})` },
            { id: 'users', label: `${tw.tabs.users} (${usersData?.summary.total ?? 0})` },
            {
              id: 'delalaw',
              label: `${tw.tabs.delalaw} (${
                (delalawData?.house_inquiries.length ?? 0) +
                (delalawData?.hire_requests.length ?? 0)
              })`,
            },
            {
              id: 'sms',
              label: `${tw.tabs.sms} (${(smsData?.summary.total ?? 0) + (telegramData?.summary.total ?? 0)})`,
            },
            { id: 'fleet', label: `${tw.tabs.fleet} (${openReportsCount})` },
          ] as const
        ).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setTab(tabItem.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === tabItem.id ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CODE APPROVALS */}
      {tab === 'approvals' && (
        <div className="space-y-4">
          {pendingApprovals.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              <ShieldCheck className="w-9 h-9 text-[#C2410C] mx-auto mb-2" />
              {tw.noPendingApprovals}
            </div>
          ) : (
            pendingApprovals.map((p) => {
              const isMatch =
                !!p.agent_submitted_code &&
                !!p.secret_code &&
                p.agent_submitted_code.toUpperCase() === p.secret_code.toUpperCase();
              return (
                <div
                  key={p.order_item_id}
                  className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="font-display text-base font-bold text-neutral-900">
                        {p.product_name}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {cm.orderPrefix}
                        {p.order_id} · {cm.itemPrefix}
                        {p.order_item_id} · {cm.buyer}:{' '}
                        <strong className="text-neutral-800">{p.buyer_name}</strong> ({p.buyer_phone}) ·{' '}
                        {cm.agent}: <strong className="text-neutral-800">{p.agent_name}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="px-4 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                        <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                          {tw.buyerSecretCode}
                        </div>
                        <div className="font-mono text-xl font-bold tracking-[0.2em] text-blue-700 mt-0.5">
                          {p.secret_code || '—'}
                        </div>
                      </div>
                      <span className="text-neutral-400 text-sm">→</span>
                      <div className="px-4 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                        <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                          {tw.agentSubmittedCode}
                        </div>
                        <div className="font-mono text-xl font-bold tracking-[0.2em] text-amber-600 mt-0.5">
                          {p.agent_submitted_code || '—'}
                        </div>
                      </div>

                      <div
                        className={`text-xs font-semibold flex items-center gap-1.5 ${
                          isMatch ? 'text-[#C2410C]' : 'text-red-600'
                        }`}
                      >
                        {isMatch ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            {tw.exactMatchVerified}
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            {tw.mismatchReject}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isMatch}
                      onClick={() => handleApproveCode(p.order_item_id)}
                      className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {tw.approveComplete}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectCode(p.order_item_id)}
                      className="px-5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                    >
                      {tw.rejectSubmission}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: UNASSIGNED QUEUE */}
      {tab === 'unassigned' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-neutral-500">{tw.unassignedHint}</p>
            {unassigned.length > 0 && (
              <button
                type="button"
                onClick={handleAutoDispatchAll}
                className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                {tw.autoDispatchBtn}
              </button>
            )}
          </div>

          {unassigned.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              {tw.noUnassigned}
            </div>
          ) : (
            <div className="space-y-3">
              {unassigned.map((item) => (
                <div
                  key={item.order_item_id}
                  className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="font-display font-bold text-base text-neutral-900">
                      {cm.orderPrefix}
                      {item.order_id} · {item.product_name}
                    </div>
                    <div className="text-xs text-neutral-600">
                      {tw.pickupLabel}{' '}
                      <strong>
                        {item.pickup_source === 'seller'
                          ? `${cm.seller} (${item.seller_name || tw.partnerWord}) — ${tPlace(item.seller_pickup_address, lang) || tw.storefrontWord}`
                          : ex.brand.centralHub}
                      </strong>
                    </div>
                    <div className="text-xs text-neutral-600">
                      {tw.destinationLabel} <strong>{tPlace(item.city, lang)}</strong>
                      {item.subcity_region ? ` (${tPlace(item.subcity_region, lang)})` : ''} —{' '}
                      {item.specific_address}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {cm.buyer}: {item.buyer_name} ({item.buyer_phone}) · {tw.feeLabel}{' '}
                      <span className="font-mono font-semibold text-neutral-800">
                        {formatETB(item.delivery_fee, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <select
                      value={assignSelect[item.order_item_id] || ''}
                      onChange={(e) =>
                        setAssignSelect((prev) => ({
                          ...prev,
                          [item.order_item_id]: Number(e.target.value),
                        }))
                      }
                      className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                    >
                      <option value="">{tw.selectAgentOption}</option>
                      {agents
                        .filter((a) => a.status === 'active')
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} · {tPlace(a.region, lang) || tw.anyZone} (
                            {tStatus(a.is_online ? 'Online' : 'Offline', lang)}, {a.active_count}{' '}
                            {tw.activeCountSuffix})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssignAgent(item.order_item_id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {tw.assignBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAYMENT VERIFICATION */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C2410C] shrink-0" />
              <span>
                <strong className="text-neutral-900">{tw.protectedQueueTitle}</strong>{' '}
                {tw.protectedQueueBody}
              </span>
            </div>
            <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
              {pendingPayments.length} {tw.pendingReviewSuffix}
            </span>
          </div>

          {pendingPayments.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              {tw.noPendingPayments}
            </div>
          ) : (
            pendingPayments.map((ord) => {
              const contactRevealed = Boolean(revealedPaymentContacts[ord.id]);
              const dupRefs = ord.duplicate_reference_orders || [];
              const dupProofs = ord.duplicate_proof_orders || [];
              const hasDuplicateFlag = dupRefs.length > 0 || dupProofs.length > 0;
              return (
                <div
                  key={ord.id}
                  className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col xl:flex-row xl:items-start justify-between gap-6"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    {ord.proof_image ? (
                      <button
                        type="button"
                        onClick={() => openProofPreview(ord)}
                        className="w-24 h-24 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 shrink-0 cursor-pointer hover:opacity-90 relative group"
                        title={tw.openReceiptTitle}
                      >
                        <SecureProofImage
                          src={ord.proof_image}
                          alt={`${cm.orderPrefix}${ord.id}`}
                          compact
                        />
                        <span className="absolute inset-x-0 bottom-0 py-0.5 bg-black/70 text-white text-[10px] font-semibold text-center">
                          {tw.zoomInspect}
                        </span>
                      </button>
                    ) : (
                      <div className="w-24 h-24 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 shrink-0 flex flex-col items-center justify-center text-[11px] text-neutral-400 text-center px-2">
                        {tw.noImage}
                      </div>
                    )}

                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-neutral-900">
                          {cm.orderPrefix}
                          {ord.id} · {tPaymentMethod(ord.payment_method, lang)} {tw.transferSuffix}
                        </span>
                        <span className="font-mono text-[11px] text-neutral-400">
                          · {formatDateTime(ord.created_at)}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          {cm.buyer}: <strong className="text-neutral-900">{ord.buyer_name}</strong>
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {contactRevealed
                            ? ord.buyer_phone
                            : ord.buyer_phone_masked || ord.buyer_phone}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPaymentContacts((prev) => ({
                              ...prev,
                              [ord.id]: !prev[ord.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {contactRevealed ? (
                            <>
                              <EyeOff className="w-3 h-3" />
                              {tw.hidePii}
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              {tw.revealPii}
                            </>
                          )}
                        </button>
                        <span>·</span>
                        <span>
                          {tPlace(ord.city, lang)}
                          {ord.subcity_region ? `, ${tPlace(ord.subcity_region, lang)}` : ''}
                          {contactRevealed && ord.specific_address ? ` — ${ord.specific_address}` : ''}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          {cm.refPrefix}{' '}
                          <span className="font-mono font-bold text-neutral-900">
                            {ord.payment_reference || '—'}
                          </span>
                        </span>
                        <span>·</span>
                        <span>
                          {tw.expectedTotal}{' '}
                          <span className="font-mono font-bold text-[#C2410C] tabular-nums">
                            {formatETB(ord.total_amount, lang)}
                          </span>
                        </span>
                        {ord.proof_sha256_short && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500 tabular-nums">
                              <Fingerprint className="w-3 h-3 text-neutral-400" />
                              {cm.hashPrefix} {ord.proof_sha256_short}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="text-xs text-neutral-500">
                        {tw.itemsLabel}{' '}
                        {ord.items.map((i) => `${i.product_name} (×${i.quantity})`).join(', ')}
                      </div>

                      {hasDuplicateFlag && (
                        <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <div className="font-semibold">{tw.duplicateFraudAlert}</div>
                            {dupRefs.length > 0 && (
                              <div>
                                {tw.dupRefMatches}{' '}
                                <span className="font-mono font-semibold">
                                  {dupRefs.map((id) => `#${id}`).join(', ')}
                                </span>
                              </div>
                            )}
                            {dupProofs.length > 0 && (
                              <div>
                                {tw.dupProofMatches}{' '}
                                <span className="font-mono font-semibold">
                                  {dupProofs.map((id) => `#${id}`).join(', ')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 shrink-0 xl:w-80">
                    <div className="flex flex-wrap gap-1.5">
                      {tw.rejectPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setRejectReasons((prev) => ({ ...prev, [ord.id]: preset }))
                          }
                          className="px-2 py-1 rounded border border-neutral-200 bg-neutral-50 text-[11px] font-medium text-neutral-600 hover:border-neutral-400 cursor-pointer whitespace-nowrap"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      value={rejectReasons[ord.id] || ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder={tw.rejectPlaceholder}
                      className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white w-full focus:outline-none focus:border-[#EA580C]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openApproveModal(ord)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {tw.reviewApprove}
                      </button>
                      {ord.proof_image && (
                        <button
                          type="button"
                          onClick={() => setAnnotateRejectOrder(ord)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
                          title={tw.paintRejectTitle}
                        >
                          <Paintbrush className="w-3.5 h-3.5" />
                          {tw.paintRejectBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRejectPayment(ord.id)}
                        className="px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {tw.rejectBtn}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: ALL DELIVERIES */}
      {tab === 'deliveries' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                'all',
                'unassigned',
                'assigned',
                'picked_up',
                'on_the_way',
                'pending_approval',
                'delivered',
              ].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    statusFilter === st
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {st === 'all' ? cm.all : tStatus(st, lang)}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tw.searchDeliveriesPlaceholder}
                className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-56 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">{tw.colOrderItem}</th>
                  <th className="py-3 px-4">{tw.colProduct}</th>
                  <th className="py-3 px-4">{tw.colBuyerLoc}</th>
                  <th className="py-3 px-4">{tw.colAgent}</th>
                  <th className="py-3 px-4">{tw.colFee}</th>
                  <th className="py-3 px-4">{tw.colStatus}</th>
                  <th className="py-3 px-4 text-right">{tw.colAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {filteredTable.map((row) => (
                  <tr key={row.delivery_id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-neutral-900">
                      #{row.order_id}
                      <div className="text-[11px] font-normal text-neutral-400">
                        {cm.itemPrefix}
                        {row.order_item_id}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="font-medium text-neutral-900 truncate">{row.product_name}</div>
                      <div className="text-[11px] text-neutral-500 truncate">
                        {row.pickup_source === 'seller'
                          ? `${tw.pickupSellerPrefix} ${row.seller_name || cm.seller}`
                          : tw.pickupHub}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-neutral-800">{row.buyer_name}</div>
                      <div className="text-neutral-500">
                        {tPlace(row.city, lang)}
                        {row.subcity_region ? `, ${tPlace(row.subcity_region, lang)}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-neutral-700">
                      {row.agent_name || (
                        <span className="text-red-600 font-semibold">{tw.unassignedLabel}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold tabular-nums">
                      {formatETB(row.delivery_fee, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border font-semibold ${statusBadgeStyle(
                          row.delivery_status
                        )}`}
                      >
                        {tStatus(row.delivery_status, lang)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenTimeline(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                          title={tw.auditTitle}
                        >
                          <History className="w-3 h-3" />
                          {tw.auditBtn}
                        </button>
                        {!['delivered', 'cancelled'].includes(row.delivery_status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setReassignItem(row);
                              setReassignAgentId(row.agent_id || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            {tw.reassignBtn}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredTable.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-neutral-500">
                      {tw.noMatchingDeliveries}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: FLEET & REPORTS */}
      {tab === 'fleet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Problem Reports */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              {tw.problemReportsHeading.replace('{count}', String(reports.length))}
            </h3>
            {reports.length === 0 ? (
              <p className="text-xs text-neutral-500 py-8 text-center">{tw.noProblemReports}</p>
            ) : (
              <div className="space-y-3">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`p-4 rounded-xl border ${
                      rep.resolved
                        ? 'bg-neutral-50 border-neutral-200 opacity-75'
                        : 'bg-red-50/50 border-red-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-neutral-900">
                        {cm.orderPrefix}
                        {rep.order_id} · {rep.reason.replace(/_/g, ' ')}
                      </div>
                      <span className="font-mono text-[11px] text-neutral-500">
                        {formatDateTime(rep.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1">
                      {rep.product_name} · {cm.agent}: {rep.agent_name} · {cm.buyer}:{' '}
                      {rep.buyer_name} ({rep.buyer_phone})
                    </p>
                    {rep.note && (
                      <p className="text-xs text-neutral-800 mt-2 bg-white p-2.5 rounded-lg border border-neutral-200">
                        {rep.note}
                      </p>
                    )}

                    {!rep.resolved ? (
                      <div className="mt-3 flex gap-2">
                        <input
                          value={resolutionNotes[rep.id] || ''}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({
                              ...prev,
                              [rep.id]: e.target.value,
                            }))
                          }
                          placeholder={tw.resolutionNotePlaceholder}
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                        >
                          {tw.resolveBtn}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 text-xs font-semibold text-[#C2410C]">
                        {tw.resolvedPrefix} {rep.resolution_note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Fleet Roster */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-neutral-900">
                {tw.fleetRosterHeading.replace('{count}', String(agents.length))}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAgent(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {tw.addAgentBtn}
              </button>
            </div>
            <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
              {agents.map((ag) => (
                <div
                  key={ag.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white"
                >
                  <div>
                    <div className="text-sm font-semibold text-neutral-900">{ag.name}</div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      <span className="font-mono">{ag.phone}</span> · {tw.zoneColon}{' '}
                      <strong>{tPlace(ag.region, lang) || tw.unassignedLabel}</strong> ·{' '}
                      <span className={ag.is_online ? 'text-[#C2410C] font-semibold' : 'text-neutral-400'}>
                        {tStatus(ag.is_online ? 'Online' : 'Offline', lang)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right font-mono text-xs mr-1">
                      <div className="font-bold text-neutral-800">
                        {ag.active_count} {tw.activeCountSuffix}
                      </div>
                      <div className="text-neutral-400">
                        {ag.delivered_count} {tw.doneCountSuffix}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResetAgentTarget({ id: ag.id, name: ag.name });
                        setResetAgentPassword('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                      title={tw.resetPasswordTitle}
                    >
                      <KeyRound className="w-3 h-3" />
                      {tw.resetPasswordBtn}
                    </button>
                    <select
                      value={ag.status}
                      onChange={(e) => handleAgentStatus(ag.id, e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                    >
                      <option value="active">{tw.statusActive}</option>
                      <option value="suspended">{tw.statusSuspended}</option>
                      <option value="inactive">{tw.statusInactive}</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: ESCROW & SELLER PAYOUTS */}
      {tab === 'escrow' && (
        <AdminEscrowTab
          data={escrowData}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* TAB 7: SHOP MODERATION */}
      {tab === 'shops' && (
        <AdminShopsTab
          data={shopsData}
          bypassData={bypassData}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* TAB 8: SMS & TELEGRAM AUTOMATION */}
      {tab === 'sms' && (
        <AdminSmsTab
          data={smsData}
          telegramData={telegramData}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* TAB 9: PLATFORM ORDERS & REFUNDS */}
      {tab === 'orders' && (
        <AdminOrdersTab
          data={ordersData}
          loading={loading}
          onRefresh={loadAll}
          onPreviewProof={(ord) => openProofPreview(ord)}
          onToast={onToast}
        />
      )}

      {/* TAB 10: WHOLESALE RFQS & TRADE */}
      {tab === 'trade' && (
        <AdminTradeTab
          data={tradeData}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* TAB 11: USERS & ROLE GOVERNANCE */}
      {tab === 'users' && (
        <AdminUsersTab
          data={usersData}
          currentAdminId={user.id}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* TAB 12: DELALAW BROKER LEADS & PHONES */}
      {tab === 'delalaw' && (
        <AdminDelalawTab
          data={delalawData}
          loading={loading}
          onRefresh={loadAll}
          onToast={onToast}
        />
      )}

      {/* Reassign Modal */}
      {reassignItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                {tw.reassignModalTitle.replace('{id}', String(reassignItem.order_id))}
              </h3>
              <button
                type="button"
                onClick={() => setReassignItem(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">{tw.reassignModalDesc}</p>
            <select
              value={reassignAgentId}
              onChange={(e) => setReassignAgentId(Number(e.target.value))}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white"
            >
              <option value="">{tw.selectNewAgent}</option>
              {agents
                .filter((a) => a.status === 'active')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {tPlace(a.region, lang) || tw.anyZone} (
                    {tStatus(a.is_online ? 'Online' : 'Offline', lang)}, {a.active_count}{' '}
                    {tw.activeCountSuffix})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignItem(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmReassign}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                {tw.confirmReassignBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Proof Lightbox + Immutable Payment Audit Trail */}
      {proofPreview && (
        <div
          onClick={() => setProofPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 max-h-[92vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#C2410C] shrink-0" />
                  {cm.orderPrefix}
                  {proofPreview.order.id} · {tPaymentMethod(proofPreview.order.payment_method, lang)}{' '}
                  {tw.receiptSuffix}
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                  <span className="font-mono font-semibold text-neutral-700">
                    {cm.refPrefix} {proofPreview.order.payment_reference || '—'}
                  </span>
                  <span>·</span>
                  <span className="font-mono tabular-nums text-[#C2410C] font-semibold">
                    {formatETB(proofPreview.order.total_amount, lang)}
                  </span>
                  {proofPreview.order.proof_sha256_short && (
                    <>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {cm.hashPrefix} {proofPreview.order.proof_sha256_short}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {proofPreview.order.proof_image &&
                  ['Pending Verification', 'Unpaid'].includes(proofPreview.order.payment_status) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = proofPreview.order;
                        setProofPreview(null);
                        setAnnotateRejectOrder(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Paintbrush className="w-3.5 h-3.5" />
                      {tw.paintErrorRejectBtn}
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setProofPreview(null)}
                  className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {proofPreview.order.proof_image && proofPreview.order.rejection_proof_image && (
              <div className="px-5 py-2 bg-neutral-50 border-b border-neutral-200 flex items-center gap-2 text-xs">
                <span className="text-neutral-500 font-medium">{tw.viewSwitchLabel}</span>
                <div className="inline-flex p-0.5 rounded-lg bg-neutral-200/80">
                  <button
                    type="button"
                    onClick={() => setProofLightboxVariant('proof')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      proofLightboxVariant === 'proof'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {tw.originalReceiptBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProofLightboxVariant('rejection_proof')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      proofLightboxVariant === 'rejection_proof'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {tw.markedRejectionBtn}
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-y-auto flex-1">
              <SecureProofImage
                src={
                  proofLightboxVariant === 'rejection_proof' && proofPreview.order.rejection_proof_image
                    ? proofPreview.order.rejection_proof_image
                    : proofPreview.url
                }
                alt={`${cm.orderPrefix}${proofPreview.order.id}`}
                zoomable
                viewportClassName="h-[46vh] min-h-[280px]"
              />

              <div className="p-5 border-t border-neutral-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#C2410C]" />
                    {tw.auditLogTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      loadOrderPaymentAudit(
                        proofPreview.order.id,
                        setProofAuditLogs,
                        setProofAuditLoading
                      )
                    }
                    className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer"
                  >
                    {tw.refreshLogBtn}
                  </button>
                </div>

                {proofAuditLoading ? (
                  <p className="text-xs text-neutral-500 py-3">{tw.loadingAudit}</p>
                ) : proofAuditLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-3">{tw.noAuditEntries}</p>
                ) : (
                  <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                    {proofAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs bg-white"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-neutral-900 capitalize">
                            {log.action.replace('_', ' ')} · {log.actor_name}{' '}
                            <span className="text-neutral-400 font-normal">
                              ({tStatus(log.actor_role, lang)})
                            </span>
                          </div>
                          {log.note && <div className="text-neutral-600">{log.note}</div>}
                        </div>
                        <div className="text-right shrink-0 font-mono text-[11px] text-neutral-400 tabular-nums">
                          <div>{formatDateTime(log.created_at)}</div>
                          {log.ip_address && <div>{log.ip_address}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Guided Payment Approval Confirmation Modal */}
      {verifyModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {tw.verifyModalTitle.replace('{id}', String(verifyModalOrder.id))}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">{tw.verifyModalDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalOrder(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {((verifyModalOrder.duplicate_reference_orders?.length ?? 0) > 0 ||
              (verifyModalOrder.duplicate_proof_orders?.length ?? 0) > 0) && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <strong>{tw.dupWarningStrong}</strong> {tw.dupWarningBody}
                </div>
              </div>
            )}

            {verifyModalOrder.proof_image && (
              <div className="rounded-xl overflow-hidden border border-neutral-200">
                <SecureProofImage
                  src={verifyModalOrder.proof_image}
                  alt={`${cm.orderPrefix}${verifyModalOrder.id}`}
                  zoomable
                  viewportClassName="h-56"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <div className="text-neutral-500">{tw.expectedOrderTotal}</div>
                <div className="font-mono text-sm font-bold text-[#C2410C] tabular-nums mt-0.5">
                  {formatETB(verifyModalOrder.total_amount, lang)}
                </div>
              </div>
              <div>
                <div className="text-neutral-500">
                  {tw.buyerSubmittedRef.replace(
                    '{method}',
                    tPaymentMethod(verifyModalOrder.payment_method, lang)
                  )}
                </div>
                <div className="font-mono text-sm font-bold text-neutral-900 mt-0.5 break-all">
                  {verifyModalOrder.payment_reference || '—'}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {tw.confirmedAmountLabel}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={verifyAmountInput}
                  onChange={(e) => setVerifyAmountInput(e.target.value)}
                  placeholder={tw.confirmedAmountPlaceholder.replace(
                    '{amount}',
                    String(verifyModalOrder.total_amount)
                  )}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {tw.confirmedRefLabel}
                </label>
                <input
                  value={verifyRefInput}
                  onChange={(e) => setVerifyRefInput(e.target.value)}
                  placeholder={tw.confirmedRefPlaceholder}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {tw.auditNoteLabel}
                </label>
                <input
                  value={verifyNoteInput}
                  onChange={(e) => setVerifyNoteInput(e.target.value)}
                  placeholder={tw.auditNotePlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            {verifyAuditLoading ? (
              <div className="text-[11px] text-neutral-400">{tw.checkingAudit}</div>
            ) : verifyAuditLogs.length > 0 ? (
              <div className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-2.5 space-y-1">
                <div className="font-semibold text-neutral-700">{tw.recentAuditActivity}</div>
                {verifyAuditLogs.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2">
                    <span className="capitalize">
                      {ev.action.replace('_', ' ')} {tw.byWord} {ev.actor_name}
                    </span>
                    <span className="font-mono text-neutral-400 tabular-nums">
                      {formatDateTime(ev.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVerifyModalOrder(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                disabled={verifyingSubmit}
                onClick={handleConfirmApprove}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {verifyingSubmit ? tw.verifyingBtn : tw.confirmReleaseDispatch}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Painting / Annotation Rejection Modal */}
      {annotateRejectOrder && (
        <ReceiptAnnotatorModal
          order={annotateRejectOrder}
          initialReason={rejectReasons[annotateRejectOrder.id] || ''}
          onClose={() => setAnnotateRejectOrder(null)}
          onRejected={async () => {
            setRejectReasons((prev) => {
              const next = { ...prev };
              delete next[annotateRejectOrder.id];
              return next;
            });
            await loadAll();
          }}
          onToast={onToast}
        />
      )}

      {/* Delivery Event Audit Modal */}
      {timelineRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {tw.deliveryAuditTitle.replace('{id}', String(timelineRow.order_id))}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {cm.itemPrefix}
                  {timelineRow.order_item_id} · {timelineRow.product_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTimelineRow(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
              {timelineLoading ? (
                <p className="text-xs text-neutral-500 py-6 text-center">{tw.loadingEvents}</p>
              ) : timelineEvents.length === 0 ? (
                <p className="text-xs text-neutral-500 py-6 text-center">{tw.noLoggedEvents}</p>
              ) : (
                <div className="pl-3 border-l border-neutral-200 space-y-3">
                  {timelineEvents.map((ev) => (
                    <div key={ev.id} className="text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-neutral-900">{ev.message}</span>
                        <span className="font-mono text-[11px] text-neutral-400 shrink-0">
                          {formatDateTime(ev.created_at)}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 capitalize">
                        {tStatus(ev.actor_role, lang)} · {ev.actor_name} ({ev.event_type})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Fleet Agent Modal */}
      {showAddAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                {tw.registerAgentTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAgent(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                value={newAgentName}
                onChange={(e) => setNewAgentName(e.target.value)}
                placeholder={tw.agentNamePlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
              <input
                value={newAgentPhone}
                onChange={(e) => setNewAgentPhone(e.target.value)}
                placeholder={tw.agentPhonePlaceholder}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200"
              />
              <input
                type="email"
                value={newAgentEmail}
                onChange={(e) => setNewAgentEmail(e.target.value)}
                placeholder={tw.agentEmailPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
              <input
                type="password"
                value={newAgentPassword}
                onChange={(e) => setNewAgentPassword(e.target.value)}
                placeholder={tw.agentPwdPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
              <select
                value={newAgentRegion}
                onChange={(e) => setNewAgentRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white"
              >
                {[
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
                ].map((r) => (
                  <option key={r} value={r}>
                    {tPlace(r, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddAgent(false)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                disabled={addingAgent}
                onClick={handleCreateAgent}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {addingAgent ? tw.registeringBtn : tw.createAgentBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Agent Password Modal */}
      {resetAgentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                {tw.resetPwdModalTitle.replace('{name}', resetAgentTarget.name)}
              </h3>
              <button
                type="button"
                onClick={() => setResetAgentTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="password"
              value={resetAgentPassword}
              onChange={(e) => setResetAgentPassword(e.target.value)}
              placeholder={tw.newPwdPlaceholder}
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetAgentTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {cm.cancel}
              </button>
              <button
                type="button"
                disabled={resettingAgentPwd}
                onClick={handleResetAgentPassword}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {resettingAgentPwd ? cm.saving : tw.updatePwdBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
