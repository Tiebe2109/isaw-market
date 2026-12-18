import { useState } from 'react';
import {
  FileText,
  MessageSquare,
  XCircle,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AdminTradeResponse } from '../types';
import { apiFetch, formatDateTime, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { tPlace, tStatus, tUnit, useExtraTranslations } from '../lib/amharicHelpers';

interface AdminTradeTabProps {
  data: AdminTradeResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export function AdminTradeTab({ data, loading, onRefresh, onToast }: AdminTradeTabProps) {
  const { lang, translateCategory } = useI18n();
  const ex = useExtraTranslations();
  const tr = ex.admin.trade;
  const [subTab, setSubTab] = useState<'rfqs' | 'inquiries'>('rfqs');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const summary = data?.summary || {
    total_rfqs: 0,
    open_rfqs: 0,
    accepted_rfqs: 0,
    total_inquiries: 0,
    open_inquiries: 0,
  };

  const rfqs = (data?.rfqs || []).filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [r.title, r.category, r.buyer_name || '', r.destination_city, r.details].some((v) =>
      v.toLowerCase().includes(q)
    );
  });

  const inquiries = (data?.inquiries || []).filter((inq) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [
      inq.subject,
      inq.buyer_name,
      inq.seller_name,
      inq.shop_name || '',
      inq.product_name || '',
    ].some((v) => v.toLowerCase().includes(q));
  });

  const handleCloseRfq = async (rfqId: number) => {
    setBusyId(rfqId);
    try {
      await apiFetch(`/api/rfqs/${rfqId}/close`, { method: 'POST' });
      onToast(tr.rfqClosedToast.replace('{id}', String(rfqId)));
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseInquiry = async (inquiryId: number) => {
    setBusyId(inquiryId);
    try {
      await apiFetch(`/api/admin/inquiries/${inquiryId}/close`, { method: 'POST' });
      onToast(tr.inquiryClosedToast.replace('{id}', String(inquiryId)));
      await onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tr.kpiTotalRfqs}</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.total_rfqs}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{tr.kpiOpenQuoted.replace('{count}', String(summary.open_rfqs))}</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tr.kpiAcceptedDeals}</div>
          <div className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums mt-1">
            {summary.accepted_rfqs}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{tr.kpiAcceptedSub}</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tr.kpiInquiries}</div>
          <div className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.total_inquiries}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{tr.kpiActiveChats.replace('{count}', String(summary.open_inquiries))}</div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">{tr.kpiModeration}</div>
          <div className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
            {summary.open_rfqs + summary.open_inquiries}
          </div>
          <div className="text-xs text-neutral-400 mt-0.5">{tr.kpiOpenNegotiations}</div>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSubTab('rfqs');
                setExpandedId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'rfqs'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              {tr.tabRfqs.replace('{count}', String(rfqs.length))}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('inquiries');
                setExpandedId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'inquiries'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {tr.tabInquiries.replace('{count}', String(inquiries.length))}
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'rfqs' ? tr.searchRfqsPlaceholder : tr.searchInquiriesPlaceholder}
              className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-64 focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        {loading && !data ? (
          <div className="py-12 text-center text-xs text-neutral-500">{tr.loading}</div>
        ) : subTab === 'rfqs' ? (
          rfqs.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500">{tr.noRfqs}</div>
          ) : (
            <div className="divide-y divide-neutral-200">
              {rfqs.map((r) => {
                const isExpanded = expandedId === r.id;
                const quotes = r.quotes || [];
                return (
                  <div key={r.id} className="p-5 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-neutral-900">{tr.rfqPrefix}{r.id}</span>
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                              r.status === 'accepted'
                                ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                                : r.status === 'closed'
                                ? 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {tStatus(r.status, lang)}
                          </span>
                          <span className="text-xs text-neutral-500">
                            {translateCategory(r.category)} · {tPlace(r.destination_city, lang)} · {formatDateTime(r.created_at)}
                          </span>
                        </div>
                        <div className="font-display text-sm font-bold text-neutral-900">{r.title}</div>
                        <div className="text-xs text-neutral-600">
                          {tr.buyerLabel} <strong>{r.buyer_name}</strong>
                          {r.buyer_phone ? ` (${r.buyer_phone})` : ''} · {tr.qtyLabel}{' '}
                          <span className="font-mono font-semibold">
                            {r.quantity} {tUnit(r.unit_label, lang)}
                          </span>
                          {r.target_unit_price ? (
                            <>
                              {' '}
                              · {tr.targetLabel} <span className="font-mono">{formatETB(r.target_unit_price, lang)}</span>{tr.perUnitSuffix}
                            </>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : r.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {tr.quotesBtn.replace('{count}', String(quotes.length))}
                        </button>
                        {r.status !== 'closed' && r.status !== 'accepted' && (
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleCloseRfq(r.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {tr.closeRfqBtn}
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3 text-xs">
                        <p className="text-neutral-700">{r.details}</p>
                        {quotes.length === 0 ? (
                          <p className="text-neutral-500">{tr.noQuotesYet}</p>
                        ) : (
                          <div className="divide-y divide-neutral-200 bg-white border border-neutral-200 rounded-lg overflow-hidden">
                            {quotes.map((q) => (
                              <div key={q.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <strong>{q.shop_name || q.seller_name}</strong> · {tr.moqLabel} {q.moq} · {q.lead_time_days} {tr.leadDaysSuffix}
                                  {q.note ? <span className="text-neutral-500"> — {q.note}</span> : null}
                                </div>
                                <div className="font-mono font-bold text-[#C2410C]">
                                  {formatETB(q.quoted_unit_price, lang)}{tr.perUnitSuffix} ({tStatus(q.status, lang)})
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : inquiries.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">{tr.noInquiries}</div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {inquiries.map((inq) => {
              const isExpanded = expandedId === inq.id;
              return (
                <div key={inq.id} className="p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-neutral-900">{tr.inquiryPrefix}{inq.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                            inq.status === 'open'
                              ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                          }`}
                        >
                          {tStatus(inq.status, lang)}
                        </span>
                        <span className="text-xs text-neutral-500">
                          {tr.updatedLabel} {formatDateTime(inq.updated_at)}
                        </span>
                      </div>
                      <div className="font-display text-sm font-bold text-neutral-900">{inq.subject}</div>
                      <div className="text-xs text-neutral-600">
                        {tr.buyerLabel} <strong>{inq.buyer_name}</strong> {tr.supplierArrow}{' '}
                        <strong>{inq.shop_name || inq.seller_name}</strong>
                        {inq.product_name ? ` · ${tr.productPrefix} ${inq.product_name}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : inq.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {tr.messagesBtn.replace('{count}', String(inq.messages.length))}
                      </button>
                      {inq.status === 'open' && (
                        <button
                          type="button"
                          disabled={busyId === inq.id}
                          onClick={() => handleCloseInquiry(inq.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {tr.closeThreadBtn}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-2 text-xs max-h-64 overflow-y-auto">
                      {inq.messages.map((m) => (
                        <div key={m.id} className="bg-white border border-neutral-200 rounded-lg px-3.5 py-2">
                          <div className="flex items-center justify-between text-[11px] text-neutral-500 mb-0.5">
                            <span>
                              <strong className="text-neutral-800">{m.sender_name}</strong> ({tStatus(m.sender_role, lang)})
                            </span>
                            <span className="font-mono">{formatDateTime(m.created_at)}</span>
                          </div>
                          <p className="text-neutral-800">{m.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
