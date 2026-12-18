import { useState } from 'react';
import { Phone, Building2, Users, RefreshCw } from 'lucide-react';
import type { DelalawOverviewResponse } from './DelalawView';
import { apiFetch, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useExtraTranslations, tPlace } from '../lib/amharicHelpers';

interface AdminDelalawTabProps {
  data: DelalawOverviewResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export function AdminDelalawTab({
  data,
  loading,
  onRefresh,
  onToast,
}: AdminDelalawTabProps) {
  const { lang } = useI18n();
  const extra = useExtraTranslations();
  const dExtra = extra.delalaw;
  const st = dExtra.adminStatuses;
  const isAm = lang === 'am';
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const patchStatus = async (
    url: string,
    key: string,
    status: string,
    successMsg: string
  ) => {
    setBusyKey(key);
    try {
      await apiFetch(url, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(successMsg);
      onRefresh();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyKey(null);
    }
  };

  if (!data) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-sm text-neutral-500">
        {isAm
          ? 'የደላላው መረጃ እና የደንበኞች ስልክ ቁጥር በመጫን ላይ...'
          : 'Loading Delalaw broker leads and phone records...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 rounded-xl p-4">
        <div>
          <h2 className="font-display text-base font-bold text-neutral-900">
            {isAm
              ? 'የደላላው አስተዳዳሪ ዴስክ · የተከፈቱ የደንበኛ እና የሰራተኛ ስልኮች'
              : 'Delalaw Broker Desk · Unlocked Customer & Worker Phones'}
          </h2>
          <p className="text-xs text-neutral-500">
            {isAm
              ? `የባለቤቶች፣ የሰራተኞች፣ የገዢዎች እና የአሰሪዎች ስልክ ቁጥሮች ለአስተዳዳሪ ብቻ ይታያሉ፤ ስምምነቱ በ ${data.broker_phone} በኩል ይፈጸማል።`
              : `Only Operations Admin sees poster, worker, buyer, and employer phone numbers so commission deals close through ${data.broker_phone}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAm ? 'ዝርዝሩን አድስ' : 'Refresh Broker Desk'}</span>
        </button>
      </div>

      {/* 1. House Inquiries (Buyer/Renter <-> Owner Phone) */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-neutral-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#EA580C]" />
            <span>
              {isAm
                ? `የቤት ገዢ / ተከራይ ጥያቄዎች (${data.house_inquiries.length})`
                : `House Buyer / Renter Inquiries (${data.house_inquiries.length})`}
            </span>
          </h3>
        </div>
        {data.house_inquiries.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">
            {isAm ? 'እስካሁን የቤት ጥያቄ የለም።' : 'No house inquiries yet.'}
          </p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {data.house_inquiries.map((inq) => (
              <div
                key={inq.id}
                className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-neutral-900">
                    <span className="font-mono text-[#C2410C]">{inq.inquiry_code}</span> ·{' '}
                    {inq.inquirer_name}{' '}
                    <a
                      href={`tel:${inq.inquirer_phone}`}
                      className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 hover:underline ml-1"
                    >
                      <Phone className="w-3 h-3" />
                      {inq.inquirer_phone}
                    </a>
                  </div>
                  <div className="text-neutral-600">
                    {inq.inquiry_type === 'buy'
                      ? isAm
                        ? 'መግዛት ይፈልጋል'
                        : 'Wants to Buy'
                      : isAm
                      ? 'መከራየት ይፈልጋል'
                      : 'Wants to Rent'}{' '}
                    ·{' '}
                    {inq.listing_code ? (
                      <>
                        {inq.listing_code} ({tPlace(inq.house_subcity, lang)} · {inq.house_place} ·{' '}
                        {formatETB(inq.house_price_etb || 0, lang)}) ·{' '}
                        {isAm ? 'የባለቤቱ ስልክ፦' : 'Owner Phone:'}{' '}
                        <a
                          href={`tel:${inq.owner_phone || ''}`}
                          className="font-mono font-bold text-emerald-700 hover:underline"
                        >
                          {inq.owner_phone}
                        </a>
                      </>
                    ) : (
                      <>
                        {inq.preferred_subcity
                          ? tPlace(inq.preferred_subcity, lang)
                          : isAm
                          ? 'ማንኛውም ክፍለ ከተማ'
                          : 'Any Subcity'}
                        {inq.max_budget_etb
                          ? ` · ${dExtra.maxPrefix} ${formatETB(inq.max_budget_etb, lang)}`
                          : ''}
                      </>
                    )}
                  </div>
                  {inq.message && <div className="text-neutral-500">{inq.message}</div>}
                </div>
                <select
                  value={inq.status}
                  disabled={busyKey === `inq_${inq.id}`}
                  onChange={(e) =>
                    void patchStatus(
                      `/api/admin/delalaw/inquiries/${inq.id}`,
                      `inq_${inq.id}`,
                      e.target.value,
                      dExtra.toastUpdated
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold shrink-0"
                >
                  <option value="new">{st.new}</option>
                  <option value="contacted">{st.contacted}</option>
                  <option value="closed">{st.closed}</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Home Helper Hire Requests (Employer <-> Matched Worker Phone) */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold text-neutral-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-[#EA580C]" />
          <span>
            {isAm
              ? `የቤት ሰራተኛ ቅጥር ጥያቄዎች (${data.hire_requests.length})`
              : `Home Helper Hiring Requests (${data.hire_requests.length})`}
          </span>
        </h3>
        {data.hire_requests.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">
            {isAm ? 'እስካሁን የቅጥር ጥያቄ የለም።' : 'No hiring requests yet.'}
          </p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {data.hire_requests.map((hr) => (
              <div
                key={hr.id}
                className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-neutral-900">
                    <span className="font-mono text-[#C2410C]">{hr.request_code}</span> ·{' '}
                    {isAm ? 'አሰሪ፦' : 'Employer:'} {hr.employer_name}{' '}
                    <a
                      href={`tel:${hr.employer_phone || ''}`}
                      className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 hover:underline ml-1"
                    >
                      <Phone className="w-3 h-3" />
                      {hr.employer_phone}
                    </a>
                  </div>
                  <div className="text-neutral-600">
                    {isAm ? 'ቦታ፦' : 'Area:'}{' '}
                    <strong>{tPlace(hr.work_subcity, lang)}</strong> · {hr.work_place} ·{' '}
                    {isAm ? 'ከፍተኛ ደመወዝ፦' : 'Max Salary:'}{' '}
                    <span className="font-mono font-bold text-neutral-900 tabular-nums">
                      {formatETB(hr.max_salary_etb, lang)}
                    </span>
                    {hr.helper_name && (
                      <>
                        {' '}
                        · {isAm ? 'የተጠየቀ ሰራተኛ፦' : 'Requested Helper:'}{' '}
                        <strong>{hr.helper_name}</strong> ({hr.helper_code}) ·{' '}
                        {isAm ? 'የሰራተኛ ስልክ፦' : 'Worker Phone:'}{' '}
                        <a
                          href={`tel:${hr.worker_phone || ''}`}
                          className="font-mono font-bold text-emerald-700 hover:underline"
                        >
                          {hr.worker_phone}
                        </a>
                      </>
                    )}
                  </div>
                  {hr.notes && <div className="text-neutral-500">{hr.notes}</div>}
                </div>
                <select
                  value={hr.status}
                  disabled={busyKey === `hire_${hr.id}`}
                  onChange={(e) =>
                    void patchStatus(
                      `/api/admin/delalaw/hire-requests/${hr.id}`,
                      `hire_${hr.id}`,
                      e.target.value,
                      dExtra.toastUpdated
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold shrink-0"
                >
                  <option value="open">{st.open}</option>
                  <option value="matched">{st.matched}</option>
                  <option value="closed">{st.closed}</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Houses Directory + Home Helpers Directory (With Full Phone Numbers) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-neutral-900">
            {isAm ? `የተለጠፉ ቤቶች (${data.houses.length})` : `Posted Houses (${data.houses.length})`}
          </h3>
          {data.houses.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              {isAm ? 'እስካሁን የተለጠፈ ቤት የለም።' : 'No houses posted yet.'}
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.houses.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-neutral-900 truncate">
                      <span className="font-mono text-[#C2410C]">{h.listing_code}</span> · {h.title}
                    </div>
                    <div className="text-neutral-600">
                      {tPlace(h.subcity, lang)} · {h.known_place} · {formatETB(h.price_etb, lang)}
                    </div>
                    <div className="font-mono font-bold text-emerald-700">
                      {isAm ? 'ባለቤት፦' : 'Owner:'} {h.owner_name || dExtra.posterFallback} ·{' '}
                      {h.owner_phone}
                    </div>
                  </div>
                  <select
                    value={h.status}
                    disabled={busyKey === `h_${h.id}`}
                    onChange={(e) =>
                      void patchStatus(
                        `/api/admin/delalaw/houses/${h.id}`,
                        `h_${h.id}`,
                        e.target.value,
                        dExtra.toastUpdated
                      )
                    }
                    className="px-2 py-1 rounded border border-neutral-200 bg-white text-xs shrink-0"
                  >
                    <option value="active">{st.active}</option>
                    <option value="pending">{st.pending}</option>
                    <option value="closed">{st.closed}</option>
                    <option value="delete">{st.delete}</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-neutral-900">
            {isAm
              ? `የተመዘገቡ የቤት ሰራተኞች (${data.helpers.length})`
              : `Posted Home Helpers (${data.helpers.length})`}
          </h3>
          {data.helpers.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              {isAm ? 'እስካሁን የተመዘገበ ሰራተኛ የለም።' : 'No helpers posted yet.'}
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.helpers.map((w) => (
                <div key={w.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-neutral-900 truncate">
                      <span className="font-mono text-[#C2410C]">{w.helper_code}</span> · {w.full_name}
                    </div>
                    <div className="text-neutral-600">
                      {tPlace(w.preferred_subcity, lang)} · {w.preferred_place} ·{' '}
                      {isAm ? 'ዝቅተኛ' : 'Min'} {formatETB(w.min_salary_etb, lang)}
                    </div>
                    <div className="font-mono font-bold text-emerald-700">
                      {isAm ? 'የሰራተኛ ስልክ፦' : 'Worker Phone:'} {w.worker_phone}
                    </div>
                  </div>
                  <select
                    value={w.status}
                    disabled={busyKey === `w_${w.id}`}
                    onChange={(e) =>
                      void patchStatus(
                        `/api/admin/delalaw/helpers/${w.id}`,
                        `w_${w.id}`,
                        e.target.value,
                        dExtra.toastUpdated
                      )
                    }
                    className="px-2 py-1 rounded border border-neutral-200 bg-white text-xs shrink-0"
                  >
                    <option value="available">{st.available}</option>
                    <option value="placed">{st.placed}</option>
                    <option value="paused">{st.paused}</option>
                    <option value="delete">{st.delete}</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
