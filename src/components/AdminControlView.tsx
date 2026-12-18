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
  STATUS_LABELS,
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
  const { t } = useI18n();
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
          <h2 className="font-display text-2xl font-bold text-neutral-900">
            Admin Delivery Control Tower
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            Sign in with an Operations Admin account to approve 6-character handoff codes, dispatch unassigned regional orders, verify CBE/Telebirr receipts, reassign agents, and resolve delivery reports.
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer"
          >
            Sign In as Admin
          </button>
        </div>
      </div>
    );
  }

  const handleApproveCode = async (itemId: number) => {
    try {
      await apiFetch(`/api/admin/deliveries/${itemId}/approve`, { method: 'POST' });
      onToast('Delivery approved and marked as Delivered');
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
      onToast('Code rejected — delivery reset to En Route');
      await loadAll();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleAssignAgent = async (itemId: number) => {
    const agentId = assignSelect[itemId];
    if (!agentId) {
      onToast('Choose an agent first', 'err');
      return;
    }
    try {
      await apiFetch('/api/admin/deliveries/assign', {
        method: 'POST',
        body: JSON.stringify({ order_item_id: itemId, agent_id: agentId }),
      });
      onToast('Agent assigned and notified');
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
      onToast(`Auto-dispatched ${res.assigned_count} item(s). ${res.remaining} remaining.`);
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
      onToast('Enter the exact ETB amount confirmed in your Telebirr/CBE statement', 'err');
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
      onToast(`Order #${verifyModalOrder.id} verified & released to dispatch`);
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
      onToast('Enter a rejection reason (at least 5 characters) for the audit log', 'err');
      return;
    }
    try {
      await apiFetch(`/api/admin/orders/${orderId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'reject', reason }),
      });
      onToast(`Order #${orderId} rejected & stock restored`);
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
      onToast('Delivery reassigned');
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
      onToast('Problem report marked resolved');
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
      onToast(`Agent status updated to ${status}`);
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
        `Stale scan complete: ${res.staleAssigned} unpicked >24h, ${res.unassignedAlerts} unassigned >6h`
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
      onToast('Enter agent name, phone number, and initial password', 'err');
      return;
    }
    if (newAgentPassword.length < 6) {
      onToast('Initial password must be at least 6 characters', 'err');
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
      onToast(`Agent ${newAgentName.trim()} created — ready to sign in`);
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
      onToast('New password must be at least 6 characters', 'err');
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
      onToast(`Password updated for ${resetAgentTarget.name}`);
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
      if (!res.ok) throw new Error('SQL export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'isaw-market-backup.sql';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast('SQL backup downloaded');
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
            Export SQL
          </button>
          <button
            type="button"
            onClick={handleScanStale}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            Scan Stale Deliveries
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
          <div className="text-xs font-medium text-neutral-500">Platform GMV</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {formatETB(ordersData?.summary.gross_gmv_etb ?? 0)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {ordersData?.summary.total_orders ?? 0} total orders
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Open Action Queue</div>
          <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums mt-1">
            {openActionQueue}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            proofs, codes, dispatch &amp; reports
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Escrow Held &amp; Ready</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {formatETB(escrowActiveTotal)}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {escrowData?.summary.ready_count ?? 0} ready to release
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Users &amp; Active Shops</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {usersData?.summary.total ?? 0}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {shopsData?.summary.active_shops ?? 0} active shops · {usersData?.summary.telegram_linked ?? 0} Telegram
          </div>
        </div>
      </div>

      {/* Workspace Tab Selector */}
      <div className="flex items-center gap-1.5 p-1 bg-neutral-100 rounded-xl overflow-x-auto w-fit max-w-full">
        {(
          [
            { id: 'approvals', label: `Code Approvals (${pendingApprovals.length})` },
            { id: 'unassigned', label: `Unassigned (${unassigned.length})` },
            { id: 'payments', label: `Payments (${pendingPayments.length})` },
            { id: 'orders', label: `Orders (${ordersData?.summary.total_orders ?? 0})` },
            { id: 'deliveries', label: `Deliveries (${allDeliveries.length})` },
            { id: 'escrow', label: `Escrow (${escrowData?.summary.ready_count ?? 0})` },
            {
              id: 'shops',
              label: `Shops (${shopsData?.summary.total_shops ?? 0})${
                bypassData?.summary.open ? ` · ${bypassData.summary.open} Alerts` : ''
              }`,
            },
            { id: 'trade', label: `RFQs & Trade (${tradeData?.summary.open_rfqs ?? 0})` },
            { id: 'users', label: `Users (${usersData?.summary.total ?? 0})` },
            {
              id: 'delalaw',
              label: `Delalaw (${
                (delalawData?.house_inquiries.length ?? 0) +
                (delalawData?.hire_requests.length ?? 0)
              })`,
            },
            {
              id: 'sms',
              label: `SMS & Telegram (${(smsData?.summary.total ?? 0) + (telegramData?.summary.total ?? 0)})`,
            },
            { id: 'fleet', label: `Fleet (${openReportsCount})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CODE APPROVALS */}
      {tab === 'approvals' && (
        <div className="space-y-4">
          {pendingApprovals.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              <ShieldCheck className="w-9 h-9 text-[#C2410C] mx-auto mb-2" />
              No pending handoff code approvals.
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
                        Order #{p.order_id} · Item #{p.order_item_id} · Buyer:{' '}
                        <strong className="text-neutral-800">{p.buyer_name}</strong> ({p.buyer_phone}) · Agent:{' '}
                        <strong className="text-neutral-800">{p.agent_name}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="px-4 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                        <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                          Buyer Secret Code
                        </div>
                        <div className="font-mono text-xl font-bold tracking-[0.2em] text-blue-700 mt-0.5">
                          {p.secret_code || '—'}
                        </div>
                      </div>
                      <span className="text-neutral-400 text-sm">→</span>
                      <div className="px-4 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                        <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                          Agent Submitted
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
                            Exact match verified
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            Mismatch — reject submission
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
                      Approve & Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectCode(p.order_item_id)}
                      className="px-5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                    >
                      Reject Submission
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
            <p className="text-xs text-neutral-500">
              Platform items waiting for an online agent in their delivery zone.
            </p>
            {unassigned.length > 0 && (
              <button
                type="button"
                onClick={handleAutoDispatchAll}
                className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                Auto-Dispatch Available
              </button>
            )}
          </div>

          {unassigned.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              All approved platform deliveries are assigned to agents.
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
                      Order #{item.order_id} · {item.product_name}
                    </div>
                    <div className="text-xs text-neutral-600">
                      Pickup:{' '}
                      <strong>
                        {item.pickup_source === 'seller'
                          ? `Seller (${item.seller_name || 'Partner'}) — ${item.seller_pickup_address || 'Storefront'}`
                          : 'iSaw market Central Hub'}
                      </strong>
                    </div>
                    <div className="text-xs text-neutral-600">
                      Destination: <strong>{item.city}</strong>
                      {item.subcity_region ? ` (${item.subcity_region})` : ''} — {item.specific_address}
                    </div>
                    <div className="text-xs text-neutral-500">
                      Buyer: {item.buyer_name} ({item.buyer_phone}) · Fee:{' '}
                      <span className="font-mono font-semibold text-neutral-800">
                        {formatETB(item.delivery_fee)}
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
                      <option value="">Select agent...</option>
                      {agents
                        .filter((a) => a.status === 'active')
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} · {a.region || 'Any'} ({a.is_online ? 'Online' : 'Offline'},{' '}
                            {a.active_count} active)
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssignAgent(item.order_item_id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Assign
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
                <strong className="text-neutral-900">Protected Verification Queue:</strong> Receipts are stored privately outside web roots, buyer phone numbers are masked by default, and every receipt view or decision is logged.
              </span>
            </div>
            <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
              {pendingPayments.length} pending review
            </span>
          </div>

          {pendingPayments.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              No pending Telebirr or CBE transfer proofs.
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
                        title="Open secure receipt & audit trail"
                      >
                        <SecureProofImage
                          src={ord.proof_image}
                          alt={`Receipt for Order #${ord.id}`}
                          compact
                        />
                        <span className="absolute inset-x-0 bottom-0 py-0.5 bg-black/70 text-white text-[10px] font-semibold text-center">
                          Zoom / Inspect
                        </span>
                      </button>
                    ) : (
                      <div className="w-24 h-24 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 shrink-0 flex flex-col items-center justify-center text-[11px] text-neutral-400 text-center px-2">
                        No image
                      </div>
                    )}

                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-neutral-900">
                          Order #{ord.id} · {ord.payment_method} Transfer
                        </span>
                        <span className="font-mono text-[11px] text-neutral-400">
                          · {formatDateTime(ord.created_at)}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          Buyer: <strong className="text-neutral-900">{ord.buyer_name}</strong>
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
                              Hide PII
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              Reveal PII
                            </>
                          )}
                        </button>
                        <span>·</span>
                        <span>
                          {ord.city}
                          {ord.subcity_region ? `, ${ord.subcity_region}` : ''}
                          {contactRevealed && ord.specific_address ? ` — ${ord.specific_address}` : ''}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          Ref:{' '}
                          <span className="font-mono font-bold text-neutral-900">
                            {ord.payment_reference || '—'}
                          </span>
                        </span>
                        <span>·</span>
                        <span>
                          Expected Total:{' '}
                          <span className="font-mono font-bold text-[#C2410C] tabular-nums">
                            {formatETB(ord.total_amount)}
                          </span>
                        </span>
                        {ord.proof_sha256_short && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500 tabular-nums">
                              <Fingerprint className="w-3 h-3 text-neutral-400" />
                              SHA-256 {ord.proof_sha256_short}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="text-xs text-neutral-500">
                        Items: {ord.items.map((i) => `${i.product_name} (×${i.quantity})`).join(', ')}
                      </div>

                      {hasDuplicateFlag && (
                        <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <div className="font-semibold">Duplicate Fraud Alert</div>
                            {dupRefs.length > 0 && (
                              <div>
                                Same reference matches order(s):{' '}
                                <span className="font-mono font-semibold">
                                  {dupRefs.map((id) => `#${id}`).join(', ')}
                                </span>
                              </div>
                            )}
                            {dupProofs.length > 0 && (
                              <div>
                                Identical receipt image matches order(s):{' '}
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
                      {[
                        'Amount mismatch',
                        'Reference not found',
                        'Blurry / altered receipt',
                      ].map((preset) => (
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
                      placeholder="Rejection reason (min 5 chars if rejecting)"
                      className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white w-full focus:outline-none focus:border-[#EA580C]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openApproveModal(ord)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Review &amp; Approve
                      </button>
                      {ord.proof_image && (
                        <button
                          type="button"
                          onClick={() => setAnnotateRejectOrder(ord)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
                          title="Paint error marks on screenshot and reject"
                        >
                          <Paintbrush className="w-3.5 h-3.5" />
                          Paint &amp; Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRejectPayment(ord.id)}
                        className="px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Reject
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
                  {st === 'all' ? 'All' : st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order, buyer, agent..."
                className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-56 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">Order / Item</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Buyer & Location</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {filteredTable.map((row) => (
                  <tr key={row.delivery_id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-neutral-900">
                      #{row.order_id}
                      <div className="text-[11px] font-normal text-neutral-400">
                        item #{row.order_item_id}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="font-medium text-neutral-900 truncate">{row.product_name}</div>
                      <div className="text-[11px] text-neutral-500 truncate">
                        {row.pickup_source === 'seller'
                          ? `Pickup: ${row.seller_name || 'Seller'}`
                          : 'Pickup: Central Hub'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-neutral-800">{row.buyer_name}</div>
                      <div className="text-neutral-500">
                        {row.city}
                        {row.subcity_region ? `, ${row.subcity_region}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-neutral-700">
                      {row.agent_name || <span className="text-red-600 font-semibold">Unassigned</span>}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold tabular-nums">
                      {formatETB(row.delivery_fee)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border font-semibold ${statusBadgeStyle(
                          row.delivery_status
                        )}`}
                      >
                        {STATUS_LABELS[row.delivery_status] || row.delivery_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenTimeline(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                          title="Inspect delivery audit log"
                        >
                          <History className="w-3 h-3" />
                          Audit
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
                            Reassign
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredTable.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-neutral-500">
                      No matching deliveries found.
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
              Agent Problem Reports ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <p className="text-xs text-neutral-500 py-8 text-center">No problem reports.</p>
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
                        Order #{rep.order_id} · {rep.reason.replace(/_/g, ' ')}
                      </div>
                      <span className="font-mono text-[11px] text-neutral-500">
                        {formatDateTime(rep.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1">
                      {rep.product_name} · Agent: {rep.agent_name} · Buyer: {rep.buyer_name} ({rep.buyer_phone})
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
                          placeholder="Resolution note..."
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                        >
                          Resolve
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 text-xs font-semibold text-[#C2410C]">
                        Resolved: {rep.resolution_note}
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
                Delivery Fleet Roster ({agents.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAgent(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Agent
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
                      <span className="font-mono">{ag.phone}</span> · Zone:{' '}
                      <strong>{ag.region || 'Unassigned'}</strong> ·{' '}
                      <span className={ag.is_online ? 'text-[#C2410C] font-semibold' : 'text-neutral-400'}>
                        {ag.is_online ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right font-mono text-xs mr-1">
                      <div className="font-bold text-neutral-800">{ag.active_count} active</div>
                      <div className="text-neutral-400">{ag.delivered_count} done</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResetAgentTarget({ id: ag.id, name: ag.name });
                        setResetAgentPassword('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                      title="Set new password for agent"
                    >
                      <KeyRound className="w-3 h-3" />
                      Reset Password
                    </button>
                    <select
                      value={ag.status}
                      onChange={(e) => handleAgentStatus(ag.id, e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="inactive">Inactive</option>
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
                Reassign Delivery #{reassignItem.order_id}
              </h3>
              <button
                type="button"
                onClick={() => setReassignItem(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">
              Reassigning resets delivery status to Assigned and notifies both the previous and newly assigned agent.
            </p>
            <select
              value={reassignAgentId}
              onChange={(e) => setReassignAgentId(Number(e.target.value))}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white"
            >
              <option value="">Select new active agent...</option>
              {agents
                .filter((a) => a.status === 'active')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {a.region || 'Any'} ({a.is_online ? 'Online' : 'Offline'},{' '}
                    {a.active_count} active)
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignItem(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReassign}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
              >
                Confirm Reassign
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
                  Order #{proofPreview.order.id} · {proofPreview.order.payment_method} Receipt
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                  <span className="font-mono font-semibold text-neutral-700">
                    Ref {proofPreview.order.payment_reference || '—'}
                  </span>
                  <span>·</span>
                  <span className="font-mono tabular-nums text-[#C2410C] font-semibold">
                    {formatETB(proofPreview.order.total_amount)}
                  </span>
                  {proofPreview.order.proof_sha256_short && (
                    <>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        SHA-256 {proofPreview.order.proof_sha256_short}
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
                      Paint Error &amp; Reject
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
                <span className="text-neutral-500 font-medium">View:</span>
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
                    Original Receipt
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
                    Marked Rejection Error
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
                alt={`Payment proof for Order #${proofPreview.order.id}`}
                zoomable
                viewportClassName="h-[46vh] min-h-[280px]"
              />

              <div className="p-5 border-t border-neutral-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#C2410C]" />
                    Payment Verification Audit Log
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
                    Refresh Log
                  </button>
                </div>

                {proofAuditLoading ? (
                  <p className="text-xs text-neutral-500 py-3">Loading audit history...</p>
                ) : proofAuditLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-3">No audit entries recorded yet.</p>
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
                            <span className="text-neutral-400 font-normal">({log.actor_role})</span>
                          </div>
                          {log.note && (
                            <div className="text-neutral-600">{log.note}</div>
                          )}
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
                  Verify &amp; Approve Order #{verifyModalOrder.id}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Confirm the bank statement amount &amp; reference before releasing escrow to fulfillment.
                </p>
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
                  <strong>Duplicate Warning:</strong> This transaction reference or screenshot matches another order. Verify your statement carefully before approving.
                </div>
              </div>
            )}

            {verifyModalOrder.proof_image && (
              <div className="rounded-xl overflow-hidden border border-neutral-200">
                <SecureProofImage
                  src={verifyModalOrder.proof_image}
                  alt={`Receipt for Order #${verifyModalOrder.id}`}
                  zoomable
                  viewportClassName="h-56"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <div className="text-neutral-500">Expected Order Total</div>
                <div className="font-mono text-sm font-bold text-[#C2410C] tabular-nums mt-0.5">
                  {formatETB(verifyModalOrder.total_amount)}
                </div>
              </div>
              <div>
                <div className="text-neutral-500">Buyer Submitted Ref ({verifyModalOrder.payment_method})</div>
                <div className="font-mono text-sm font-bold text-neutral-900 mt-0.5 break-all">
                  {verifyModalOrder.payment_reference || '—'}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Confirmed Received Amount (ETB) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={verifyAmountInput}
                  onChange={(e) => setVerifyAmountInput(e.target.value)}
                  placeholder={`Enter exact ETB received (e.g. ${verifyModalOrder.total_amount})`}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Confirmed Transaction Reference *
                </label>
                <input
                  value={verifyRefInput}
                  onChange={(e) => setVerifyRefInput(e.target.value)}
                  placeholder="Confirm reference from Telebirr / CBE statement"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Audit Note (optional)
                </label>
                <input
                  value={verifyNoteInput}
                  onChange={(e) => setVerifyNoteInput(e.target.value)}
                  placeholder="e.g. Confirmed in CBE corporate app SMS"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            {verifyAuditLoading ? (
              <div className="text-[11px] text-neutral-400">Checking audit log...</div>
            ) : verifyAuditLogs.length > 0 ? (
              <div className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-2.5 space-y-1">
                <div className="font-semibold text-neutral-700">Recent Audit Activity</div>
                {verifyAuditLogs.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2">
                    <span className="capitalize">
                      {ev.action.replace('_', ' ')} by {ev.actor_name}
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
                Cancel
              </button>
              <button
                type="button"
                disabled={verifyingSubmit}
                onClick={handleConfirmApprove}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {verifyingSubmit ? 'Verifying...' : 'Confirm & Release to Dispatch'}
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
                  Delivery Audit Log · Order #{timelineRow.order_id}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Item #{timelineRow.order_item_id} · {timelineRow.product_name}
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
                <p className="text-xs text-neutral-500 py-6 text-center">Loading events...</p>
              ) : timelineEvents.length === 0 ? (
                <p className="text-xs text-neutral-500 py-6 text-center">No logged events.</p>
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
                        {ev.actor_role} · {ev.actor_name} ({ev.event_type})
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
                Register Delivery Agent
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
                placeholder="Agent Full Name"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
              <input
                value={newAgentPhone}
                onChange={(e) => setNewAgentPhone(e.target.value)}
                placeholder="Phone (09xxxxxxxx or 07xxxxxxxx)"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200"
              />
              <input
                type="email"
                value={newAgentEmail}
                onChange={(e) => setNewAgentEmail(e.target.value)}
                placeholder="Email (optional)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
              />
              <input
                type="password"
                value={newAgentPassword}
                onChange={(e) => setNewAgentPassword(e.target.value)}
                placeholder="Initial Password (min 6 chars)"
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
                    {r}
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
                Cancel
              </button>
              <button
                type="button"
                disabled={addingAgent}
                onClick={handleCreateAgent}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {addingAgent ? 'Registering...' : 'Create Agent'}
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
                Reset Password · {resetAgentTarget.name}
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
              placeholder="New password (min 6 characters)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetAgentTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resettingAgentPwd}
                onClick={handleResetAgentPassword}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {resettingAgentPwd ? 'Saving...' : 'Update Password'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
