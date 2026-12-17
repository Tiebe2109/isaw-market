import { useState } from 'react';
import {
  Search,
  KeyRound,
  Ban,
  CheckCircle2,
  X,
  Users,
  Bot,
} from 'lucide-react';
import type { AdminUserRow, AdminUsersResponse, UserRole } from '../types';
import { apiFetch, formatDateTime } from '../lib/api';

interface AdminUsersTabProps {
  data: AdminUsersResponse | null;
  currentAdminId: number;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ROLE_CLS: Record<UserRole, string> = {
  admin: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  seller: 'bg-amber-50 text-amber-800 border-amber-200',
  agent: 'bg-blue-50 text-blue-800 border-blue-200',
  customer: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

export function AdminUsersTab({
  data,
  currentAdminId,
  loading,
  onRefresh,
  onToast,
}: AdminUsersTabProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole | 'suspended'>('all');
  const [search, setSearch] = useState('');
  const [busyUserId, setBusyUserId] = useState<number | null>(null);

  // Suspend modal
  const [suspendTarget, setSuspendTarget] = useState<AdminUserRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Reset Password modal
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const summary = data?.summary || {
    total: 0,
    admins: 0,
    sellers: 0,
    agents: 0,
    customers: 0,
    suspended: 0,
    telegram_linked: 0,
  };

  const users = data?.users || [];
  const filtered = users.filter((u) => {
    if (roleFilter === 'suspended' && u.status !== 'suspended') return false;
    if (['admin', 'seller', 'agent', 'customer'].includes(roleFilter) && u.role !== roleFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        u.name,
        u.phone,
        u.email || '',
        u.shop_name || '',
        u.telegram_username || '',
        u.region || '',
      ].some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  const handleUpdateUser = async (
    userId: number,
    payload: { role?: UserRole; status?: 'active' | 'suspended' | 'inactive'; suspend_reason?: string | null },
    successMsg: string
  ) => {
    setBusyUserId(userId);
    try {
      await apiFetch(`/api/admin/users/${userId}/moderate`, {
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
      setBusyUserId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    if (suspendReason.trim().length < 4) {
      onToast('Enter a suspension reason (at least 4 characters)', 'err');
      return;
    }
    const ok = await handleUpdateUser(
      suspendTarget.id,
      { status: 'suspended', suspend_reason: suspendReason.trim() },
      `${suspendTarget.name} suspended`
    );
    if (ok) {
      setSuspendTarget(null);
      setSuspendReason('');
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    if (newPassword.length < 6) {
      onToast('Password must be at least 6 characters', 'err');
      return;
    }
    setResetting(true);
    try {
      await apiFetch(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password: newPassword }),
      });
      onToast(`Password updated for ${resetTarget.name}`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Registered Accounts</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.total}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.admins} admin · {summary.agents} fleet agents
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Buyers &amp; Storefronts</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {summary.customers + summary.sellers}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{summary.sellers} with seller shops</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Telegram Linked</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.telegram_linked}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">receiving automated bot alerts</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Suspended Accounts</div>
          <div className="font-mono text-2xl font-bold text-red-600 tabular-nums mt-1">
            {summary.suspended}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">blocked from sign-in</div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${users.length})` },
                { id: 'customer', label: `Buyers (${summary.customers})` },
                { id: 'seller', label: 'Sellers' },
                { id: 'agent', label: `Agents (${summary.agents})` },
                { id: 'admin', label: `Admins (${summary.admins})` },
                { id: 'suspended', label: `Suspended (${summary.suspended})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  roleFilter === f.id
                    ? 'bg-[#EA580C] text-white'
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
              placeholder="Search name, phone, email, shop..."
              className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-64 focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        {loading && users.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">Loading accounts...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">
            <Users className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            No accounts match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role &amp; Shop</th>
                  <th className="py-3 px-4">Activity &amp; Telegram</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  return (
                    <tr key={u.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-neutral-900">
                          {u.name} {isSelf && <span className="text-[#C2410C]">(You)</span>}
                        </div>
                        <div className="text-neutral-500">
                          <span className="font-mono">
                            {u.phone && !u.phone.startsWith('google:') && !u.phone.startsWith('firebase:')
                              ? u.phone
                              : u.phone?.startsWith('firebase:')
                              ? 'Firebase Email'
                              : 'Google Sign-In'}
                          </span>
                          {u.email ? ` · ${u.email}` : ''}
                        </div>
                        <div className="font-mono text-[11px] text-neutral-400">
                          Joined {formatDateTime(u.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                            ROLE_CLS[u.role]
                          }`}
                        >
                          {u.role}
                        </span>
                        {u.shop_name && (
                          <div className="text-[11px] text-neutral-600 mt-1">
                            Shop: <strong>{u.shop_name}</strong> ({u.shop_status})
                          </div>
                        )}
                        {u.region && (
                          <div className="text-[11px] text-neutral-400">Zone: {u.region}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-neutral-800 tabular-nums">
                          {u.orders_count} order{u.orders_count === 1 ? '' : 's'}
                        </div>
                        <div className="text-[11px] mt-0.5 inline-flex items-center gap-1 text-neutral-500">
                          <Bot className="w-3 h-3" />
                          {u.telegram_linked
                            ? u.telegram_username
                              ? `@${u.telegram_username}`
                              : 'Telegram Linked'
                            : 'Not linked'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                            u.status === 'active'
                              ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                              : u.status === 'suspended'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                          }`}
                        >
                          {u.status}
                        </span>
                        {u.suspend_reason && u.status === 'suspended' && (
                          <div className="text-[11px] text-red-700 mt-0.5 max-w-[200px] truncate">
                            {u.suspend_reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            disabled={busyUserId === u.id || isSelf}
                            value={u.role}
                            onChange={(e) =>
                              void handleUpdateUser(
                                u.id,
                                { role: e.target.value as UserRole },
                                `Updated ${u.name} role to ${e.target.value}`
                              )
                            }
                            className="px-2 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white disabled:opacity-50"
                            title={isSelf ? 'Cannot change your own role' : 'Change account role'}
                          >
                            <option value="customer">customer</option>
                            <option value="seller">seller</option>
                            <option value="agent">agent</option>
                            <option value="admin">admin</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u);
                              setNewPassword('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                          >
                            <KeyRound className="w-3 h-3" />
                            Reset Pwd
                          </button>

                          {!isSelf &&
                            (u.status === 'active' ? (
                              <button
                                type="button"
                                disabled={busyUserId === u.id}
                                onClick={() => {
                                  setSuspendTarget(u);
                                  setSuspendReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                              >
                                <Ban className="w-3 h-3" />
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyUserId === u.id}
                                onClick={() =>
                                  void handleUpdateUser(
                                    u.id,
                                    { status: 'active', suspend_reason: null },
                                    `${u.name} reactivated`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Reactivate
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Suspend Account Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                Suspend {suspendTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">
              Suspended accounts cannot sign in or place orders until reactivated by an Operations Admin.
            </p>
            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason for suspension (required)..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyUserId === suspendTarget.id}
                onClick={handleConfirmSuspend}
                className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                Confirm Suspend
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-900">
                Reset Password · {resetTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 characters)"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmResetPassword}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {resetting ? 'Updating...' : 'Save Password'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
