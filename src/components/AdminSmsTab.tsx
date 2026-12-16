import { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Phone,
  Save,
  Users,
  Copy,
  Bot,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AdminSmsResponse,
  AdminSmsBroadcastResponse,
  AdminTelegramResponse,
  Product,
  SmsLogRow,
  TelegramLinkTokenResponse,
} from '../types';
import { apiFetch, formatDateTime, formatETB } from '../lib/api';

interface AdminSmsTabProps {
  data: AdminSmsResponse | null;
  telegramData: AdminTelegramResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  sent: { label: 'Sent to Handset', cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]' },
  logged_only: { label: 'Outbox Logged', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  queued: { label: 'Queued', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  failed: { label: 'Failed', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const ROLE_LABEL: Record<string, string> = {
  customer: 'Buyer',
  admin: 'Admin',
  seller: 'Seller',
  agent: 'Agent',
  test: 'Test',
};

function parseRecipientList(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const t of tokens) {
    const cleaned = t.replace(/[\s()-]+/g, '');
    let e164: string | null = null;
    if (/^\+251[97]\d{8}$/.test(cleaned)) e164 = cleaned;
    else if (/^251[97]\d{8}$/.test(cleaned)) e164 = `+${cleaned}`;
    else if (/^0[97]\d{8}$/.test(cleaned)) e164 = `+251${cleaned.slice(1)}`;
    else if (/^[97]\d{8}$/.test(cleaned)) e164 = `+251${cleaned}`;

    if (!e164) {
      if (!invalid.includes(t)) invalid.push(t);
    } else if (!seen.has(e164)) {
      seen.add(e164);
      valid.push(e164);
    }
  }
  return { valid, invalid };
}

export function AdminSmsTab({
  data,
  telegramData,
  loading,
  onRefresh,
  onToast,
}: AdminSmsTabProps) {
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [adminPhones, setAdminPhones] = useState('');
  const [notifyAdminOrder, setNotifyAdminOrder] = useState(true);
  const [notifyBuyerOrder, setNotifyBuyerOrder] = useState(true);
  const [notifyBuyerStatus, setNotifyBuyerStatus] = useState(true);
  const [notifySellerOrder, setNotifySellerOrder] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [applyingBulkPreset, setApplyingBulkPreset] = useState(false);

  // Telegram Bot State
  const [tgEnabled, setTgEnabled] = useState(true);
  const [tgAdminChatIds, setTgAdminChatIds] = useState('');
  const [tgNotifyAdmin, setTgNotifyAdmin] = useState(true);
  const [tgNotifyBuyer, setTgNotifyBuyer] = useState(true);
  const [tgNotifySeller, setTgNotifySeller] = useState(true);
  const [savingTg, setSavingTg] = useState(false);
  const [sendingTgTest, setSendingTgTest] = useState(false);
  const [tgTestChatId, setTgTestChatId] = useState('');
  const [tgLinkInfo, setTgLinkInfo] = useState<TelegramLinkTokenResponse | null>(null);
  const [generatingTgLink, setGeneratingTgLink] = useState(false);

  const [testPhone, setTestPhone] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [retryingId, setRetryingId] = useState<number | null>(null);

  const [roleFilter, setRoleFilter] = useState<
    'all' | 'broadcast' | 'admin' | 'customer' | 'seller' | 'failed'
  >('all');
  const [search, setSearch] = useState('');

  // Bulk Broadcast Composer State
  const storeUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const defaultInviteMessage = `Hello! Shop wholesale or retail directly on iSaw market with fast Addis Ababa & regional delivery: ${storeUrl}`;
  const [broadcastPhonesRaw, setBroadcastPhonesRaw] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState(defaultInviteMessage);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastOutcome, setBroadcastOutcome] = useState<AdminSmsBroadcastResponse | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  useEffect(() => {
    apiFetch<Product[]>('/api/products')
      .then((list) => setCatalogProducts(list.slice(0, 30)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!data?.config) return;
    setSmsEnabled(data.config.sms_enabled);
    setAdminPhones(data.config.sms_admin_phones);
    setNotifyAdminOrder(data.config.sms_notify_admin_on_order);
    setNotifyBuyerOrder(data.config.sms_notify_buyer_on_order);
    setNotifyBuyerStatus(data.config.sms_notify_buyer_on_status);
    setNotifySellerOrder(data.config.sms_notify_seller_on_order);
    if (!testPhone) {
      const firstCustom = data.config.sms_admin_phones.split(',')[0]?.trim();
      setTestPhone(firstCustom || data.config.fallback_admin_phones[0] || '');
    }
  }, [data?.config, testPhone]);

  useEffect(() => {
    if (!telegramData?.config) return;
    setTgEnabled(telegramData.config.telegram_enabled);
    setTgAdminChatIds(telegramData.config.telegram_admin_chat_id);
    setTgNotifyAdmin(telegramData.config.telegram_notify_admin_orders);
    setTgNotifyBuyer(telegramData.config.telegram_notify_buyer_updates);
    setTgNotifySeller(telegramData.config.telegram_notify_seller_updates);
    if (!tgTestChatId && telegramData.config.telegram_admin_chat_id) {
      setTgTestChatId(telegramData.config.telegram_admin_chat_id.split(',')[0]?.trim() || '');
    }
  }, [telegramData?.config, tgTestChatId]);

  const parsedRecipients = useMemo(
    () => parseRecipientList(broadcastPhonesRaw),
    [broadcastPhonesRaw]
  );

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await apiFetch('/api/admin/sms/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          sms_enabled: smsEnabled,
          sms_admin_phones: adminPhones.trim(),
          sms_notify_admin_on_order: notifyAdminOrder,
          sms_notify_buyer_on_order: notifyBuyerOrder,
          sms_notify_buyer_on_status: notifyBuyerStatus,
          sms_notify_seller_on_order: notifySellerOrder,
        }),
      });
      onToast('SMS notification rules saved');
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleBulkSmsOnlyPreset = async () => {
    setApplyingBulkPreset(true);
    try {
      await apiFetch('/api/admin/sms/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          sms_enabled: true,
          sms_notify_admin_on_order: false,
          sms_notify_buyer_on_order: false,
          sms_notify_buyer_on_status: false,
          sms_notify_seller_on_order: false,
        }),
      });
      setSmsEnabled(true);
      setNotifyAdminOrder(false);
      setNotifyBuyerOrder(false);
      setNotifyBuyerStatus(false);
      setNotifySellerOrder(false);
      onToast('SMS switched to Bulk Broadcasts Only — repetitive alerts routed to Telegram Bot');
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setApplyingBulkPreset(false);
    }
  };

  const handleSaveTelegramSettings = async () => {
    setSavingTg(true);
    try {
      await apiFetch('/api/admin/telegram/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          telegram_enabled: tgEnabled,
          telegram_admin_chat_id: tgAdminChatIds.trim(),
          telegram_notify_admin_orders: tgNotifyAdmin,
          telegram_notify_buyer_updates: tgNotifyBuyer,
          telegram_notify_seller_updates: tgNotifySeller,
        }),
      });
      onToast('Telegram Bot automation rules saved');
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSavingTg(false);
    }
  };

  const handleGenerateTgLink = async () => {
    setGeneratingTgLink(true);
    try {
      const res = await apiFetch<TelegramLinkTokenResponse>('/api/telegram/link-token', {
        method: 'POST',
      });
      setTgLinkInfo(res);
      onToast('Telegram link token generated (valid 30 mins)');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setGeneratingTgLink(false);
    }
  };

  const handleSendTelegramTest = async () => {
    setSendingTgTest(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        log: { status: string; chat_id: string; error_message: string | null };
      }>('/api/admin/telegram/test', {
        method: 'POST',
        body: JSON.stringify({
          chat_id: tgTestChatId.trim() || undefined,
        }),
      });
      if (res.log.status === 'sent') {
        onToast(`Test Telegram alert pushed to chat ${res.log.chat_id}`);
      } else if (res.log.status === 'logged_only') {
        onToast(`Telegram test logged for chat ${res.log.chat_id} (add TELEGRAM_BOT_TOKEN in Secrets)`);
      } else {
        onToast(res.log.error_message || 'Telegram test failed', 'err');
      }
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSendingTgTest(false);
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await apiFetch<{ success: boolean; log: SmsLogRow }>('/api/admin/sms/test', {
        method: 'POST',
        body: JSON.stringify({ phone: testPhone.trim() || undefined }),
      });
      if (res.log.status === 'sent') {
        onToast(`Test SMS sent to ${res.log.recipient_phone}`);
      } else if (res.log.status === 'logged_only') {
        onToast(`Test SMS logged in Outbox for ${res.log.recipient_phone}`);
      } else {
        onToast(res.log.error_message || 'Test SMS failed', 'err');
      }
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetry = async (logId: number) => {
    setRetryingId(logId);
    try {
      const res = await apiFetch<{ success: boolean; log: SmsLogRow }>(
        `/api/admin/sms/${logId}/retry`,
        { method: 'POST' }
      );
      if (res.log.status === 'sent') {
        onToast(`SMS #${logId} delivered to ${res.log.recipient_phone}`);
      } else if (res.log.status === 'logged_only') {
        onToast('No live SMS gateway configured yet — kept in Outbox', 'err');
      } else {
        onToast(res.log.error_message || 'Retry failed', 'err');
      }
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setRetryingId(null);
    }
  };

  const handleSendBroadcast = async () => {
    if (parsedRecipients.valid.length === 0) {
      onToast('Paste at least one valid Ethiopian phone number (09... or 07...)', 'err');
      return;
    }
    if (parsedRecipients.valid.length > 200) {
      onToast('Limit bulk SMS broadcasts to 200 recipients at a time', 'err');
      return;
    }
    if (broadcastMessage.trim().length < 5) {
      onToast('Enter a broadcast message of at least 5 characters', 'err');
      return;
    }

    setSendingBroadcast(true);
    setBroadcastOutcome(null);
    try {
      const res = await apiFetch<AdminSmsBroadcastResponse>('/api/admin/sms/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          recipients: parsedRecipients.valid,
          message: broadcastMessage.trim(),
        }),
      });
      setBroadcastOutcome(res);
      if (res.sent > 0) {
        onToast(`Bulk SMS sent to ${res.sent} of ${res.total_valid} recipients`);
      } else if (res.logged_only > 0) {
        onToast(`Logged ${res.logged_only} invite SMS in Outbox (connect SMS gateway to send live)`);
      } else {
        onToast('Bulk SMS finished with delivery errors — check Outbox', 'err');
      }
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleInsertProduct = (productIdStr: string) => {
    const pid = Number(productIdStr);
    const prod = catalogProducts.find((p) => p.id === pid);
    if (!prod) return;
    const promo = `Hello! Check out ${prod.name_en} (${formatETB(prod.base_price)}) now available on iSaw market. Order online: ${storeUrl}`;
    setBroadcastMessage(promo.slice(0, 480));
  };

  const summary = data?.summary || { total: 0, sent: 0, logged_only: 0, failed: 0 };
  const config = data?.config;
  const logs = data?.logs || [];

  const tgConfig = telegramData?.config;
  const tgSummary = telegramData?.summary || { total: 0, sent: 0, logged_only: 0, failed: 0 };
  const tgLogs = telegramData?.logs || [];

  const isBulkSmsOnly =
    Boolean(config?.sms_enabled) &&
    !config?.sms_notify_admin_on_order &&
    !config?.sms_notify_buyer_on_order &&
    !config?.sms_notify_buyer_on_status &&
    !config?.sms_notify_seller_on_order;

  const filteredLogs = logs.filter((l) => {
    if (roleFilter === 'failed' && l.status !== 'failed') return false;
    if (roleFilter === 'broadcast' && l.event_type !== 'admin_broadcast') return false;
    if (['admin', 'customer', 'seller'].includes(roleFilter) && l.recipient_role !== roleFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        l.recipient_phone,
        l.message,
        l.event_type,
        l.order_id ? String(l.order_id) : '',
      ].some((v) => v.toLowerCase().includes(q));
    }
    return true;
  });

  const segmentCount = Math.max(1, Math.ceil(broadcastMessage.length / 160));

  return (
    <div className="space-y-5">
      {/* Channel Routing Strategy Bar */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-bold text-neutral-900">
            <SlidersHorizontal className="w-4 h-4 text-[#C2410C]" />
            Channel Routing: Bulk SMS vs. Telegram Bot Automation
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Keep paid SMS strictly for one-off bulk announcements and store invites, while routing repetitive order alerts, payment proof approvals, 6-character handoff codes, and seller pack alerts through your free Telegram Bot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isBulkSmsOnly ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Bulk SMS Only Active
            </span>
          ) : (
            <button
              type="button"
              disabled={applyingBulkPreset}
              onClick={handleBulkSmsOnlyPreset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {applyingBulkPreset ? 'Applying...' : 'Set SMS to Bulk Broadcasts Only'}
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">SMS Broadcasts &amp; Logs</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.total}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {summary.sent} sent · {summary.logged_only} outbox
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Telegram Bot Pushes</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {tgSummary.total}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">
            {tgSummary.sent} pushed · {tgSummary.logged_only} logged
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Linked Telegram Users</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {telegramData?.linked_users_count ?? 0}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">buyers, sellers &amp; admins</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Failed Dispatches</div>
          <div className="font-mono text-2xl font-bold text-red-600 tabular-nums mt-1">
            {summary.failed + tgSummary.failed}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">SMS + Telegram errors</div>
        </div>
      </div>

      {/* Bulk Share & SMS Broadcast to Friends / Customers */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C2410C]" />
              Bulk Share &amp; SMS Broadcast
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Share your store link or featured products with friends, family, and customers in a single bulk SMS dispatch.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-600">
            <span className="tabular-nums font-semibold text-[#C2410C]">
              {parsedRecipients.valid.length}
            </span>
            <span>valid recipient{parsedRecipients.valid.length === 1 ? '' : 's'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-neutral-700">
                Recipient Mobile Numbers (comma, semicolon, or new line)
              </label>
              {broadcastPhonesRaw.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setBroadcastPhonesRaw('');
                    setBroadcastOutcome(null);
                  }}
                  className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              rows={5}
              value={broadcastPhonesRaw}
              onChange={(e) => setBroadcastPhonesRaw(e.target.value)}
              placeholder={'0911223344\n0922334455, 0711223344\n+251933445566'}
              className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-neutral-200 focus:outline-none focus:border-[#EA580C] resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-neutral-500">
                Accepts <span className="font-mono">09...</span>, <span className="font-mono">07...</span>, or{' '}
                <span className="font-mono">+251...</span> · Duplicates removed automatically (max 200)
              </span>
              {parsedRecipients.invalid.length > 0 && (
                <span className="text-red-600 font-medium">
                  Unrecognized: {parsedRecipients.invalid.slice(0, 3).join(', ')}
                  {parsedRecipients.invalid.length > 3
                    ? ` (+${parsedRecipients.invalid.length - 3} more)`
                    : ''}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-neutral-700">
                Invite Message &amp; Store Link
              </label>
              <div className="flex items-center gap-2">
                {catalogProducts.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleInsertProduct(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-neutral-200 bg-white text-neutral-700 focus:outline-none focus:border-[#EA580C]"
                  >
                    <option value="">Insert product highlight...</option>
                    {catalogProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name_en} ({formatETB(p.base_price)})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setBroadcastMessage(defaultInviteMessage)}
                  className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Reset link
                </button>
              </div>
            </div>

            <textarea
              rows={5}
              maxLength={480}
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#EA580C] resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
              <span className="font-mono tabular-nums">
                {broadcastMessage.length} / 480 chars · {segmentCount} SMS segment
                {segmentCount === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(broadcastMessage);
                    onToast('Invite message copied for WhatsApp / Telegram');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Text
                </button>
                <button
                  type="button"
                  disabled={sendingBroadcast || parsedRecipients.valid.length === 0}
                  onClick={handleSendBroadcast}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingBroadcast
                    ? 'Sending...'
                    : `Send Bulk SMS (${parsedRecipients.valid.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>

        {broadcastOutcome && (
          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-semibold text-neutral-900">
              Broadcast Complete ({broadcastOutcome.total_valid} valid recipients)
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <span className="text-[#C2410C] font-semibold">
                Sent: {broadcastOutcome.sent}
              </span>
              <span className="text-amber-700 font-semibold">
                Outbox Logged: {broadcastOutcome.logged_only}
              </span>
              <span className="text-red-600 font-semibold">
                Failed: {broadcastOutcome.failed}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Telegram Bot Automation (Repetitive Tasks) */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#C2410C]" />
              Telegram Bot Automation (Repetitive Operational Tasks)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Handles order verification alerts, buyer 6-character handoff codes, seller packing alerts, and interactive bot commands at zero per-message cost.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
              tgConfig?.bot_configured
                ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {tgConfig?.bot_configured ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            {tgConfig?.bot_configured
              ? tgConfig.bot_username
                ? `Bot Active (@${tgConfig.bot_username})`
                : 'Bot Token Active'
              : 'Add TELEGRAM_BOT_TOKEN in Secrets'}
          </span>
        </div>

        {!tgConfig?.bot_configured && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              Connect Your Telegram Bot Token
            </div>
            <p className="text-amber-800 leading-relaxed">
              Create a bot with <span className="font-mono font-semibold">@BotFather</span> on Telegram, copy the token, and add{' '}
              <span className="font-mono font-semibold">TELEGRAM_BOT_TOKEN</span> (and optional{' '}
              <span className="font-mono font-semibold">TELEGRAM_BOT_USERNAME</span>) in your environment Secrets. Polling starts automatically.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Admin Telegram Chat ID(s) (optional extra IDs, comma-separated)
              </label>
              <input
                value={tgAdminChatIds}
                onChange={(e) => setTgAdminChatIds(e.target.value)}
                placeholder="e.g. 123456789, -1001234567890 (group or personal chat ID)"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
              <p className="text-[11px] text-neutral-500 mt-1">
                Any Admin who links their account in Profile (or below) automatically receives Admin bot alerts and can run <span className="font-mono">/pending</span> and <span className="font-mono">/verify</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={tgEnabled}
                  onChange={(e) => setTgEnabled(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Enable Telegram Bot Alerts</div>
                  <div className="text-neutral-500">Push automated workflow updates via Telegram</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={tgNotifyAdmin}
                  onChange={(e) => setTgNotifyAdmin(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Admin Order, RFQ &amp; Bypass Alerts</div>
                  <div className="text-neutral-500">Alert Admin on new orders, payment proofs &amp; bypass flags</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={tgNotifyBuyer}
                  onChange={(e) => setTgNotifyBuyer(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Buyer Updates &amp; 6-Char Codes</div>
                  <div className="text-neutral-500">Send order milestones and handoff codes to linked buyers</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={tgNotifySeller}
                  onChange={(e) => setTgNotifySeller(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Seller Pack, Inquiry &amp; Payout Alerts</div>
                  <div className="text-neutral-500">Notify linked sellers on Escrow funding, inquiries &amp; payouts</div>
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-neutral-500 font-mono">
                Bot commands: /pending · /verify &lt;orderId&gt; · /myorders · /track &lt;orderId&gt; · /sellerorders
              </div>
              <button
                type="button"
                disabled={savingTg}
                onClick={handleSaveTelegramSettings}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingTg ? 'Saving...' : 'Save Telegram Rules'}
              </button>
            </div>
          </div>

          {/* Link Admin Telegram & Send Test */}
          <div className="border border-neutral-200 rounded-xl p-4 bg-neutral-50/70 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-xs font-bold text-neutral-900">Link Admin Telegram &amp; Test</div>
              <p className="text-[11px] text-neutral-600 leading-relaxed">
                Generate a 30-minute link token to connect your Telegram chat with Admin commands, or test delivery to a chat ID.
              </p>

              <button
                type="button"
                disabled={generatingTgLink}
                onClick={handleGenerateTgLink}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-neutral-200 text-xs font-semibold text-neutral-800 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                <Bot className="w-3.5 h-3.5" />
                {generatingTgLink ? 'Generating...' : 'Generate Admin Link Token'}
              </button>

              {tgLinkInfo && (
                <div className="p-2.5 rounded-lg bg-white border border-neutral-200 text-[11px] space-y-1.5">
                  {tgLinkInfo.deep_link && (
                    <a
                      href={tgLinkInfo.deep_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#C2410C] hover:underline"
                    >
                      Open in Telegram <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <div className="flex items-center justify-between gap-2 bg-neutral-50 px-2 py-1 rounded border border-neutral-200">
                    <code className="font-mono text-neutral-800 truncate">/start {tgLinkInfo.token}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`/start ${tgLinkInfo.token}`);
                        onToast('Copied /start command');
                      }}
                      className="text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                  Test Chat ID (optional if linked)
                </label>
                <input
                  value={tgTestChatId}
                  onChange={(e) => setTgTestChatId(e.target.value)}
                  placeholder="Uses your linked chat if blank"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={sendingTgTest}
              onClick={handleSendTelegramTest}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#EA580C] bg-[#FFF7ED] text-[#C2410C] text-xs font-semibold hover:bg-[#FFF7ED] cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingTgTest ? 'Sending...' : 'Send Test Telegram'}
            </button>
          </div>
        </div>

        {/* Recent Telegram Bot Activity Log */}
        <div className="border-t border-neutral-100 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-neutral-800">
              Recent Telegram Bot Activity ({tgLogs.length})
            </h3>
          </div>
          {tgLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
              No Telegram bot events recorded yet. Link your Telegram or place an order to see automated pushes.
            </div>
          ) : (
            <div className="overflow-x-auto border border-neutral-200 rounded-xl max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-semibold sticky top-0">
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3">Chat ID / Role</th>
                    <th className="py-2 px-3">Event</th>
                    <th className="py-2 px-3">Message</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {tgLogs.slice(0, 25).map((tl) => {
                    const st = STATUS_STYLE[tl.status] || STATUS_STYLE.logged_only;
                    return (
                      <tr key={tl.id} className="hover:bg-neutral-50/70">
                        <td className="py-2.5 px-3 font-mono text-neutral-500 whitespace-nowrap">
                          {formatDateTime(tl.created_at)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-neutral-900">{tl.chat_id}</div>
                          <div className="text-[11px] text-neutral-500">
                            {ROLE_LABEL[tl.recipient_role] || tl.recipient_role}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-700 whitespace-nowrap">
                          {tl.order_id ? `Order #${tl.order_id} · ` : ''}
                          {tl.event_type}
                        </td>
                        <td className="py-2.5 px-3 max-w-md">
                          <p className="text-neutral-800 whitespace-pre-line line-clamp-2">
                            {tl.message}
                          </p>
                          {tl.error_message && tl.status !== 'sent' && (
                            <p className="text-[11px] text-amber-700 mt-0.5">{tl.error_message}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.cls}`}
                          >
                            {tl.status === 'sent' ? 'Pushed' : st.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Gateway Status & Routing Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#C2410C]" />
                Order SMS Alert Rules
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Automatically notify Admin when orders arrive and confirm order updates to Buyers.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                config?.gateway_configured
                  ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {config?.gateway_configured ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              {config?.gateway_label || 'Checking Gateway...'}
            </span>
          </div>

          {!config?.gateway_configured && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                Live Mobile Carrier Delivery Setup
              </div>
              <p className="text-amber-800 leading-relaxed">
                Every order SMS is recorded in the Outbox below. To deliver live SMS messages to Ethiopian phones, add server secrets for{' '}
                <span className="font-mono font-semibold">AFROMESSAGE_API_KEY</span> (or{' '}
                <span className="font-mono font-semibold">GEEZSMS_TOKEN</span> /{' '}
                <span className="font-mono font-semibold">TWILIO_ACCOUNT_SID</span> +{' '}
                <span className="font-mono font-semibold">TWILIO_AUTH_TOKEN</span> +{' '}
                <span className="font-mono font-semibold">TWILIO_FROM_NUMBER</span>) in your environment Secrets.
              </p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Admin Alert Phone Number(s)
              </label>
              <input
                value={adminPhones}
                onChange={(e) => setAdminPhones(e.target.value)}
                placeholder={
                  config?.fallback_admin_phones.length
                    ? `Default: ${config.fallback_admin_phones.join(', ')} (or enter 0949497301)`
                    : 'e.g. 0949497301, 0911000001'
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
              <p className="text-[11px] text-neutral-500 mt-1">
                Leave blank to alert active Operations Admin phone(s):{' '}
                <span className="font-mono text-neutral-700">
                  {config?.fallback_admin_phones.join(', ') || 'None configured'}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={smsEnabled}
                  onChange={(e) => setSmsEnabled(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Master SMS Switch</div>
                  <div className="text-neutral-500">Enable automated SMS alerts across the platform</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={notifyAdminOrder}
                  onChange={(e) => setNotifyAdminOrder(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Admin SMS on New Order</div>
                  <div className="text-neutral-500">Alert Admin immediately when a customer orders</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={notifyBuyerOrder}
                  onChange={(e) => setNotifyBuyerOrder(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Buyer Order Confirmation</div>
                  <div className="text-neutral-500">Send order summary SMS to buyer on checkout</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={notifyBuyerStatus}
                  onChange={(e) => setNotifyBuyerStatus(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Buyer Delivery Milestones</div>
                  <div className="text-neutral-500">SMS when payment verifies, courier leaves, or delivers</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer hover:border-neutral-300 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={notifySellerOrder}
                  onChange={(e) => setNotifySellerOrder(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <div>
                  <div className="font-semibold text-neutral-900">Merchant SMS on Verified Orders</div>
                  <div className="text-neutral-500">Alert shop owners to pack items and request Fleet Pickup once payment clears</div>
                </div>
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSettings ? 'Saving...' : 'Save SMS Settings'}
              </button>
            </div>
          </div>
        </div>

        {/* Test SMS Panel */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#C2410C]" />
              Send Test SMS
            </h3>
            <p className="text-xs text-neutral-500">
              Verify Ethiopian phone formatting (+251) and test your active SMS provider or Outbox logging.
            </p>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Recipient Phone
              </label>
              <input
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="0949497301 or +2519..."
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={sendingTest}
            onClick={handleSendTest}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#EA580C] bg-[#FFF7ED] text-[#C2410C] text-xs font-semibold hover:bg-[#FFF7ED] cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingTest ? 'Dispatching...' : 'Send Test SMS'}
          </button>
        </div>
      </div>

      {/* SMS Outbox & Dispatch Log */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${logs.length})` },
                {
                  id: 'broadcast',
                  label: `Broadcasts (${logs.filter((l) => l.event_type === 'admin_broadcast').length})`,
                },
                { id: 'admin', label: 'Admin Alerts' },
                { id: 'customer', label: 'Buyer Confirmations' },
                { id: 'seller', label: 'Seller Alerts' },
                { id: 'failed', label: `Failed (${summary.failed})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  roleFilter === f.id
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone, order #, message..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        {loading && logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">Loading SMS outbox...</div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
            No SMS alerts recorded yet. Place an order, send a Broadcast, or click Send Test SMS.
          </div>
        ) : (
          <div className="overflow-x-auto border border-neutral-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-semibold">
                  <th className="py-2.5 px-3.5">Time</th>
                  <th className="py-2.5 px-3.5">Recipient</th>
                  <th className="py-2.5 px-3.5">Role / Event</th>
                  <th className="py-2.5 px-3.5">SMS Content</th>
                  <th className="py-2.5 px-3.5">Delivery Status</th>
                  <th className="py-2.5 px-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredLogs.map((log) => {
                  const st = STATUS_STYLE[log.status] || STATUS_STYLE.logged_only;
                  return (
                    <tr key={log.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-3.5 font-mono text-neutral-500 whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3 px-3.5 font-mono font-semibold text-neutral-900 whitespace-nowrap">
                        {log.recipient_phone}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold text-neutral-800">
                          {log.event_type === 'admin_broadcast'
                            ? 'Bulk Invite'
                            : ROLE_LABEL[log.recipient_role] || log.recipient_role}
                        </div>
                        <div className="text-[11px] text-neutral-500 font-mono">
                          {log.order_id ? `Order #${log.order_id}` : log.event_type}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 max-w-md">
                        <p className="text-neutral-800 leading-relaxed">{log.message}</p>
                        {log.error_message && log.status !== 'sent' && (
                          <p className="text-[11px] text-amber-700 mt-0.5">{log.error_message}</p>
                        )}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.cls}`}
                        >
                          {st.label}
                        </span>
                        <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                          {log.provider}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        {log.status !== 'sent' && (
                          <button
                            type="button"
                            disabled={retryingId === log.id}
                            onClick={() => handleRetry(log.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${retryingId === log.id ? 'animate-spin' : ''}`}
                            />
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
