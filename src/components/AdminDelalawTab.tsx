import { useState } from 'react';
import { Phone, Building2, Users, RefreshCw } from 'lucide-react';
import type { DelalawOverviewResponse } from './DelalawView';
import { apiFetch, formatETB } from '../lib/api';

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
        Loading Delalaw broker leads and phone records...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 rounded-xl p-4">
        <div>
          <h2 className="font-display text-base font-bold text-neutral-900">
            Delalaw Broker Desk · Unlocked Customer &amp; Worker Phones
          </h2>
          <p className="text-xs text-neutral-500">
            Only Operations Admin sees poster, worker, buyer, and employer phone numbers so commission deals close through {data.broker_phone}.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Broker Desk</span>
        </button>
      </div>

      {/* 1. House Inquiries (Buyer/Renter <-> Owner Phone) */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-neutral-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#EA580C]" />
            <span>House Buyer / Renter Inquiries ({data.house_inquiries.length})</span>
          </h3>
        </div>
        {data.house_inquiries.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">No house inquiries yet.</p>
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
                    {inq.inquiry_type === 'buy' ? 'Wants to Buy' : 'Wants to Rent'} ·{' '}
                    {inq.listing_code ? (
                      <>
                        {inq.listing_code} ({inq.house_subcity} · {inq.house_place} ·{' '}
                        {formatETB(inq.house_price_etb || 0)}) · Owner Phone:{' '}
                        <a
                          href={`tel:${inq.owner_phone || ''}`}
                          className="font-mono font-bold text-emerald-700 hover:underline"
                        >
                          {inq.owner_phone}
                        </a>
                      </>
                    ) : (
                      <>
                        {inq.preferred_subcity || 'Any Subcity'}
                        {inq.max_budget_etb ? ` · Max ${formatETB(inq.max_budget_etb)}` : ''}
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
                      'Inquiry status updated'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold shrink-0"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="closed">Closed</option>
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
          <span>Home Helper Hiring Requests ({data.hire_requests.length})</span>
        </h3>
        {data.hire_requests.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">No hiring requests yet.</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {data.hire_requests.map((hr) => (
              <div
                key={hr.id}
                className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-neutral-900">
                    <span className="font-mono text-[#C2410C]">{hr.request_code}</span> · Employer:{' '}
                    {hr.employer_name}{' '}
                    <a
                      href={`tel:${hr.employer_phone || ''}`}
                      className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 hover:underline ml-1"
                    >
                      <Phone className="w-3 h-3" />
                      {hr.employer_phone}
                    </a>
                  </div>
                  <div className="text-neutral-600">
                    Area: <strong>{hr.work_subcity}</strong> · {hr.work_place} · Max Salary:{' '}
                    <span className="font-mono font-bold text-neutral-900 tabular-nums">
                      {formatETB(hr.max_salary_etb)}
                    </span>
                    {hr.helper_name && (
                      <>
                        {' '}
                        · Requested Helper: <strong>{hr.helper_name}</strong> ({hr.helper_code}) ·
                        Worker Phone:{' '}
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
                      'Hire request status updated'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold shrink-0"
                >
                  <option value="open">Open</option>
                  <option value="matched">Matched</option>
                  <option value="closed">Closed</option>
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
            Posted Houses ({data.houses.length})
          </h3>
          {data.houses.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">No houses posted yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.houses.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-neutral-900 truncate">
                      <span className="font-mono text-[#C2410C]">{h.listing_code}</span> · {h.title}
                    </div>
                    <div className="text-neutral-600">
                      {h.subcity} · {h.known_place} · {formatETB(h.price_etb)}
                    </div>
                    <div className="font-mono font-bold text-emerald-700">
                      Owner: {h.owner_name || 'Owner'} · {h.owner_phone}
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
                        'House status updated'
                      )
                    }
                    className="px-2 py-1 rounded border border-neutral-200 bg-white text-xs shrink-0"
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="closed">Closed</option>
                    <option value="delete">Delete</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-neutral-900">
            Posted Home Helpers ({data.helpers.length})
          </h3>
          {data.helpers.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">No helpers posted yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.helpers.map((w) => (
                <div key={w.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-neutral-900 truncate">
                      <span className="font-mono text-[#C2410C]">{w.helper_code}</span> · {w.full_name}
                    </div>
                    <div className="text-neutral-600">
                      {w.preferred_subcity} · {w.preferred_place} · Min {formatETB(w.min_salary_etb)}
                    </div>
                    <div className="font-mono font-bold text-emerald-700">
                      Worker Phone: {w.worker_phone}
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
                        'Helper status updated'
                      )
                    }
                    className="px-2 py-1 rounded border border-neutral-200 bg-white text-xs shrink-0"
                  >
                    <option value="available">Available</option>
                    <option value="placed">Placed</option>
                    <option value="paused">Paused</option>
                    <option value="delete">Delete</option>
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
