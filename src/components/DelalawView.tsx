import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Building2,
  Home,
  Users,
  Phone,
  Send,
  Lock,
  Search,
  MapPin,
  Plus,
  CheckCircle2,
  ShieldCheck,
  Briefcase,
  UserPlus,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import type { User } from '../types';
import { apiFetch, formatETB } from '../lib/api';
import houseHeroImg from '../assets/images/delalaw_addis_homes_1797566379875.jpg';
import homeCareImg from '../assets/images/delalaw_home_care_1797566382159.jpg';

const BROKER_PHONE = '0949497301';
const BROKER_TELEGRAM_URL = 'https://t.me/+5ac4KFKKo_xlZDI8';

const DELALAW_SUBCITIES = [
  'Bole',
  'Yeka',
  'Kirkos',
  'Arada',
  'Lemi Kura',
  'Nifas Silk-Lafto',
  'Lideta',
  'Kolfe Keranio',
  'Gulele',
  'Akaky Kaliti',
  'Addis Ketema',
  'Adama',
  'Hawassa',
  'Other / Surrounding',
] as const;

export interface DelalawHouse {
  id: number;
  listing_code: string;
  listing_type: 'sell' | 'rent';
  title: string;
  subcity: string;
  known_place: string;
  price_etb: number;
  bedrooms: number | null;
  area_sqm: number | null;
  description: string | null;
  status: 'active' | 'pending' | 'closed';
  created_at: string;
  phone_hidden: boolean;
  broker_phone: string;
  broker_telegram: string;
  owner_name?: string | null;
  owner_phone?: string;
}

export interface DelalawHelper {
  id: number;
  helper_code: string;
  full_name: string;
  preferred_subcity: string;
  preferred_place: string;
  min_salary_etb: number;
  work_arrangement: 'live_in' | 'daily_commute' | 'flexible';
  skills_note: string | null;
  status: 'available' | 'placed' | 'paused';
  created_at: string;
  phone_hidden: boolean;
  broker_phone: string;
  broker_telegram: string;
  worker_phone?: string;
}

export interface DelalawHireRequest {
  id: number;
  request_code: string;
  helper_id: number | null;
  work_subcity: string;
  work_place: string;
  max_salary_etb: number;
  notes: string | null;
  status: 'open' | 'matched' | 'closed';
  created_at: string;
  phone_hidden: boolean;
  broker_phone: string;
  employer_name?: string;
  employer_phone?: string;
  helper_name?: string | null;
  helper_code?: string | null;
  worker_phone?: string | null;
}

export interface DelalawHouseInquiry {
  id: number;
  inquiry_code: string;
  house_id: number | null;
  inquiry_type: 'buy' | 'rent';
  inquirer_name: string;
  inquirer_phone: string;
  preferred_subcity: string | null;
  max_budget_etb: number | null;
  message: string | null;
  status: 'new' | 'contacted' | 'closed';
  created_at: string;
  listing_code?: string | null;
  house_title?: string | null;
  house_subcity?: string | null;
  house_place?: string | null;
  house_price_etb?: number | null;
  owner_name?: string | null;
  owner_phone?: string | null;
}

export interface DelalawOverviewResponse {
  is_admin_view: boolean;
  broker_phone: string;
  broker_telegram: string;
  houses: DelalawHouse[];
  helpers: DelalawHelper[];
  hire_requests: DelalawHireRequest[];
  house_inquiries: DelalawHouseInquiry[];
}

interface DelalawViewProps {
  user: User | null;
  syncTick?: number;
  onToast: (message: string, type?: 'ok' | 'err') => void;
}

const ARRANGEMENT_LABELS: Record<DelalawHelper['work_arrangement'], string> = {
  live_in: 'Live-In',
  daily_commute: 'Daily Commute',
  flexible: 'Live-In or Daily',
};

export function DelalawView({ user, syncTick = 0, onToast }: DelalawViewProps) {
  const [section, setSection] = useState<'houses' | 'helpers'>('houses');
  const [data, setData] = useState<DelalawOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  // House filters & panels
  const [houseFilterType, setHouseFilterType] = useState<'all' | 'sell' | 'rent'>('all');
  const [houseFilterSubcity, setHouseFilterSubcity] = useState<string>('all');
  const [houseSearch, setHouseSearch] = useState('');
  const [housePanel, setHousePanel] = useState<'none' | 'post' | 'inquire'>('none');
  const [inquireTargetHouse, setInquireTargetHouse] = useState<DelalawHouse | null>(null);

  // Post House form
  const [postHouseType, setPostHouseType] = useState<'sell' | 'rent'>('sell');
  const [postHouseSubcity, setPostHouseSubcity] = useState<string>('Bole');
  const [postHousePlace, setPostHousePlace] = useState('');
  const [postHousePrice, setPostHousePrice] = useState('');
  const [postHouseBedrooms, setPostHouseBedrooms] = useState('');
  const [postHouseTitle, setPostHouseTitle] = useState('');
  const [postHouseOwnerName, setPostHouseOwnerName] = useState(user?.name || '');
  const [postHouseOwnerPhone, setPostHouseOwnerPhone] = useState(user?.phone || '');
  const [postHouseDesc, setPostHouseDesc] = useState('');

  // Buy / Rent Inquiry form
  const [inqType, setInqType] = useState<'buy' | 'rent'>('buy');
  const [inqName, setInqName] = useState(user?.name || '');
  const [inqPhone, setInqPhone] = useState(user?.phone || '');
  const [inqSubcity, setInqSubcity] = useState<string>('Bole');
  const [inqBudget, setInqBudget] = useState('');
  const [inqMessage, setInqMessage] = useState('');

  // Helper filters & panels
  const [helperSubcityFilter, setHelperSubcityFilter] = useState<string>('all');
  const [helperSearch, setHelperSearch] = useState('');
  const [helperPanel, setHelperPanel] = useState<'none' | 'worker_post' | 'hire_request'>('none');
  const [selectedHelperForHire, setSelectedHelperForHire] = useState<DelalawHelper | null>(null);

  // Worker Post form ("Work as Home Helper")
  const [workerName, setWorkerName] = useState('');
  const [workerSubcity, setWorkerSubcity] = useState<string>('Bole');
  const [workerPlace, setWorkerPlace] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [workerMinSalary, setWorkerMinSalary] = useState('');
  const [workerArrangement, setWorkerArrangement] =
    useState<DelalawHelper['work_arrangement']>('flexible');
  const [workerSkills, setWorkerSkills] = useState('');

  // Employer Hire Request form
  const [hireEmployerName, setHireEmployerName] = useState(user?.name || '');
  const [hireEmployerPhone, setHireEmployerPhone] = useState(user?.phone || '');
  const [hireSubcity, setHireSubcity] = useState<string>('Bole');
  const [hirePlace, setHirePlace] = useState('');
  const [hireMaxSalary, setHireMaxSalary] = useState('');
  const [hireNotes, setHireNotes] = useState('');

  const [lastReceipt, setLastReceipt] = useState<{
    code: string;
    title: string;
    detail: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setPostHouseOwnerName((v) => v || user.name);
      setPostHouseOwnerPhone((v) => v || user.phone || '');
      setInqName((v) => v || user.name);
      setInqPhone((v) => v || user.phone || '');
      setHireEmployerName((v) => v || user.name);
      setHireEmployerPhone((v) => v || user.phone || '');
    }
  }, [user]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DelalawOverviewResponse>('/api/delalaw/overview');
      setData(res);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, syncTick, user?.id, user?.role]);

  const filteredHouses = useMemo(() => {
    const list = data?.houses || [];
    const q = houseSearch.trim().toLowerCase();
    return list.filter((h) => {
      if (houseFilterType !== 'all' && h.listing_type !== houseFilterType) return false;
      if (houseFilterSubcity !== 'all' && h.subcity !== houseFilterSubcity) return false;
      if (q) {
        const hay = `${h.title} ${h.subcity} ${h.known_place} ${h.listing_code} ${h.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.houses, houseFilterType, houseFilterSubcity, houseSearch]);

  const filteredHelpers = useMemo(() => {
    const list = data?.helpers || [];
    const q = helperSearch.trim().toLowerCase();
    return list.filter((w) => {
      if (helperSubcityFilter !== 'all' && w.preferred_subcity !== helperSubcityFilter) {
        return false;
      }
      if (q) {
        const hay = `${w.full_name} ${w.preferred_subcity} ${w.preferred_place} ${w.helper_code} ${w.skills_note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.helpers, helperSubcityFilter, helperSearch]);

  const handlePostHouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('post_house');
    try {
      const res = await apiFetch<{ success: boolean; listing_code: string }>('/api/delalaw/houses', {
        method: 'POST',
        body: JSON.stringify({
          listing_type: postHouseType,
          title: postHouseTitle,
          subcity: postHouseSubcity,
          known_place: postHousePlace,
          price_etb: Number(postHousePrice),
          bedrooms: postHouseBedrooms ? Number(postHouseBedrooms) : null,
          description: postHouseDesc,
          owner_name: postHouseOwnerName,
          owner_phone: postHouseOwnerPhone,
        }),
      });
      setLastReceipt({
        code: res.listing_code,
        title: 'House Posted Successfully',
        detail:
          'Your house is now live. Your personal phone number is hidden from public buyers and visible only to Admin (0949497301).',
      });
      setPostHousePlace('');
      setPostHousePrice('');
      setPostHouseBedrooms('');
      setPostHouseTitle('');
      setPostHouseDesc('');
      setHousePanel('none');
      onToast(`House posted (${res.listing_code}). Your phone is hidden from public view.`);
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitHouseInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('inquire_house');
    try {
      const res = await apiFetch<{ success: boolean; inquiry_code: string }>(
        '/api/delalaw/houses/inquire',
        {
          method: 'POST',
          body: JSON.stringify({
            house_id: inquireTargetHouse?.id ?? null,
            inquiry_type: inquireTargetHouse
              ? inquireTargetHouse.listing_type === 'rent'
                ? 'rent'
                : 'buy'
              : inqType,
            inquirer_name: inqName,
            inquirer_phone: inqPhone,
            preferred_subcity: inquireTargetHouse?.subcity || inqSubcity,
            max_budget_etb: inqBudget ? Number(inqBudget) : null,
            message: inqMessage,
          }),
        }
      );
      setLastReceipt({
        code: res.inquiry_code,
        title: 'Broker Request Sent',
        detail: `Call Delalaw Broker directly at ${BROKER_PHONE} or message us on Telegram to arrange a viewing.`,
      });
      setInqMessage('');
      setInqBudget('');
      setInquireTargetHouse(null);
      setHousePanel('none');
      onToast(`Inquiry ${res.inquiry_code} sent to Broker (${BROKER_PHONE}).`);
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const handlePostHelper = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('post_helper');
    try {
      const res = await apiFetch<{ success: boolean; helper_code: string }>(
        '/api/delalaw/helpers',
        {
          method: 'POST',
          body: JSON.stringify({
            full_name: workerName,
            preferred_subcity: workerSubcity,
            preferred_place: workerPlace,
            worker_phone: workerPhone,
            min_salary_etb: Number(workerMinSalary),
            work_arrangement: workerArrangement,
            skills_note: workerSkills,
          }),
        }
      );
      setLastReceipt({
        code: res.helper_code,
        title: 'Home Helper Profile Posted',
        detail: `Your phone number is strictly hidden from employers to protect brokerage placement. You can call ${BROKER_PHONE} or message us on Telegram anytime.`,
      });
      setWorkerName('');
      setWorkerPlace('');
      setWorkerPhone('');
      setWorkerMinSalary('');
      setWorkerSkills('');
      setHelperPanel('none');
      onToast(`Helper profile posted (${res.helper_code}). Worker phone hidden from employers.`);
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitHireRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('hire_request');
    try {
      const res = await apiFetch<{ success: boolean; request_code: string }>(
        '/api/delalaw/hire-requests',
        {
          method: 'POST',
          body: JSON.stringify({
            helper_id: selectedHelperForHire?.id ?? null,
            employer_name: hireEmployerName,
            employer_phone: hireEmployerPhone,
            work_subcity: hireSubcity,
            work_place: hirePlace,
            max_salary_etb: Number(hireMaxSalary),
            notes: hireNotes,
          }),
        }
      );
      setLastReceipt({
        code: res.request_code,
        title: 'Hiring Request Submitted',
        detail: `Our broker team received your request${
          selectedHelperForHire ? ` for ${selectedHelperForHire.full_name}` : ''
        }. Call ${BROKER_PHONE} or contact us on Telegram for immediate placement.`,
      });
      setHirePlace('');
      setHireMaxSalary('');
      setHireNotes('');
      setSelectedHelperForHire(null);
      setHelperPanel('none');
      onToast(`Hiring request ${res.request_code} sent! Contact ${BROKER_PHONE}.`);
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const handleAdminHouseStatus = async (id: number, status: string) => {
    setBusy(`house_${id}`);
    try {
      await apiFetch(`/api/admin/delalaw/houses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast('House listing updated.');
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const handleAdminHelperStatus = async (id: number, status: string) => {
    setBusy(`helper_${id}`);
    try {
      await apiFetch(`/api/admin/delalaw/helpers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast('Helper listing updated.');
      await loadOverview();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#C2410C] tracking-wide">
                Delalaw (ደላላው) · Verified Brokerage · Privacy Protected
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight text-balance">
                Houses for Sale &amp; Rent, plus Trusted Home Helpers.
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                Post houses to sell or rent, or connect home helpers with families looking to hire. All owner, worker, and client phone numbers stay strictly hidden on our server and visible only to Admin—contact the Delalaw Broker directly to close deals safely.
              </p>
            </div>

            {/* Broker Direct Channels + Privacy Summary */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${BROKER_PHONE}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>Call Broker: {BROKER_PHONE}</span>
                </a>
                <a
                  href={BROKER_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] hover:text-[#C2410C] text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>Telegram Broker</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                {data?.is_admin_view && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Admin View Active · All Customer Phones Unlocked</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Active Houses</div>
                  <div className="font-mono text-base font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {data?.houses.length ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Available Helpers</div>
                  <div className="font-mono text-base font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {data?.helpers.length ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Phone Privacy</div>
                  <div className="font-semibold text-emerald-700 mt-0.5">Admin Only</div>
                </div>
                <div>
                  <div className="text-slate-500">Direct Broker</div>
                  <div className="font-mono text-base font-bold text-[#C2410C] tabular-nums mt-0.5">
                    {BROKER_PHONE}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[240px] lg:h-full bg-slate-100 relative">
            <img
              src={section === 'houses' ? houseHeroImg : homeCareImg}
              alt={
                section === 'houses'
                  ? 'Modern residential houses in Addis Ababa available via Delalaw broker'
                  : 'Spotless modern home interior supported by trusted home helpers'
              }
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold">
                {section === 'houses'
                  ? 'Houses: Sell, Buy & Rent'
                  : 'Home Helpers: Hire or Work'}
              </span>
              <span className="font-mono font-bold tabular-nums">{BROKER_PHONE}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Submission Confirmation Banner */}
      {lastReceipt && (
        <section className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-bold text-emerald-950">
                {lastReceipt.title} · <span className="font-mono">{lastReceipt.code}</span>
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed">{lastReceipt.detail}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`tel:${BROKER_PHONE}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {BROKER_PHONE}</span>
            </a>
            <a
              href={BROKER_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Primary Two-Section Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setSection('houses')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'houses'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <Building2 className="w-4 h-4 text-[#EA580C]" />
            <span>1. Houses (Sell · Buy · Rent)</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('helpers')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'helpers'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <Users className="w-4 h-4 text-[#EA580C]" />
            <span>2. Home Helpers (Hire · Work)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-[#EA580C] cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Listings</span>
        </button>
      </div>

      {/* ================================================================ */}
      {/* SECTION 1: HOUSES (SELL, BUY, RENT)                              */}
      {/* ================================================================ */}
      {section === 'houses' && (
        <div className="space-y-6">
          {/* Action & Filter Bar */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Houses Marketplace (Sell, Buy &amp; Rent)
                </h2>
                <p className="text-xs text-slate-500">
                  Post a house with Subcity, Known Place, Price, and Phone. Owner phones are hidden from public view and visible only to Admin.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setHousePanel((p) => (p === 'post' ? 'none' : 'post'))
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    housePanel === 'post'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                  }`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{housePanel === 'post' ? 'Close Post Form' : 'Post Your House'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInquireTargetHouse(null);
                    setHousePanel((p) => (p === 'inquire' ? 'none' : 'inquire'));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#EA580C] shrink-0" />
                  <span>Request House (Buy / Rent)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-slate-100">
              <div className="sm:col-span-4 inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'sell', 'rent'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setHouseFilterType(mode)}
                    className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      houseFilterType === mode
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {mode === 'all' ? 'All Houses' : mode === 'sell' ? 'For Sale' : 'For Rent'}
                  </button>
                ))}
              </div>
              <div className="sm:col-span-3">
                <select
                  value={houseFilterSubcity}
                  onChange={(e) => setHouseFilterSubcity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="all">All Subcities</option>
                  {DELALAW_SUBCITIES.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={houseSearch}
                  onChange={(e) => setHouseSearch(e.target.value)}
                  placeholder="Search subcity, known place, or code..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>
          </div>

          {/* Post House Form */}
          {housePanel === 'post' && (
            <form
              onSubmit={handlePostHouse}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5 shadow-xs"
            >
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Post House for Sale or Rent
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your phone number is stored confidentially for Admin ({BROKER_PHONE}) only and is never shown publicly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Listing Type *
                  </label>
                  <select
                    value={postHouseType}
                    onChange={(e) => setPostHouseType(e.target.value === 'rent' ? 'rent' : 'sell')}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="sell">Sell House (መሸጥ)</option>
                    <option value="rent">Rent Out House (ማከራየት)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Subcity *
                  </label>
                  <select
                    value={postHouseSubcity}
                    onChange={(e) => setPostHouseSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Known Place / Area *
                  </label>
                  <input
                    type="text"
                    required
                    value={postHousePlace}
                    onChange={(e) => setPostHousePlace(e.target.value)}
                    placeholder="e.g. Medhanialem, behind Edna Mall"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {postHouseType === 'rent' ? 'Monthly Rent (ETB) *' : 'Selling Price (ETB) *'}
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={postHousePrice}
                    onChange={(e) => setPostHousePrice(e.target.value)}
                    placeholder={postHouseType === 'rent' ? 'e.g. 25000' : 'e.g. 12500000'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Phone Number (Hidden from Public) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={postHouseOwnerPhone}
                    onChange={(e) => setPostHouseOwnerPhone(e.target.value)}
                    placeholder="09... or 07..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Owner / Contact Name
                  </label>
                  <input
                    type="text"
                    value={postHouseOwnerName}
                    onChange={(e) => setPostHouseOwnerName(e.target.value)}
                    placeholder="Optional full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Bedrooms
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={postHouseBedrooms}
                    onChange={(e) => setPostHouseBedrooms(e.target.value)}
                    placeholder="e.g. 3"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    House Title &amp; Details
                  </label>
                  <input
                    type="text"
                    value={postHouseTitle}
                    onChange={(e) => setPostHouseTitle(e.target.value)}
                    placeholder="e.g. G+1 Villa with Parking, Water Tanker, Compound"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Additional Property Notes
                </label>
                <textarea
                  rows={2}
                  value={postHouseDesc}
                  onChange={(e) => setPostHouseDesc(e.target.value)}
                  placeholder="Floor level, compound size, finishing, or viewing hours..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Only Admin sees your phone number. Buyers call Broker ({BROKER_PHONE}).</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHousePanel('none')}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy === 'post_house'}
                    className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busy === 'post_house' ? 'Posting House...' : 'Publish House Listing'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Buyer / Renter Inquiry Form */}
          {housePanel === 'inquire' && (
            <form
              onSubmit={handleSubmitHouseInquiry}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    {inquireTargetHouse
                      ? `Inquire About ${inquireTargetHouse.listing_code} · ${inquireTargetHouse.known_place}`
                      : 'Request a House to Buy or Rent'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Send your contact to our broker or call <span className="font-mono font-bold text-[#0F172A]">{BROKER_PHONE}</span> directly.
                  </p>
                </div>
                <a
                  href={`tel:${BROKER_PHONE}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call {BROKER_PHONE}</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={inqName}
                    onChange={(e) => setInqName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={inqPhone}
                    onChange={(e) => setInqPhone(e.target.value)}
                    placeholder="09... or 07..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200"
                  />
                </div>
                {!inquireTargetHouse && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        I Want To
                      </label>
                      <select
                        value={inqType}
                        onChange={(e) => setInqType(e.target.value === 'rent' ? 'rent' : 'buy')}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="buy">Buy a House</option>
                        <option value="rent">Rent a House</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Preferred Subcity
                      </label>
                      <select
                        value={inqSubcity}
                        onChange={(e) => setInqSubcity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                      >
                        {DELALAW_SUBCITIES.map((sc) => (
                          <option key={sc} value={sc}>
                            {sc}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Max Budget (ETB)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={inqBudget}
                        onChange={(e) => setInqBudget(e.target.value)}
                        placeholder="Optional budget"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Preferred Viewing Time or Details
                </label>
                <textarea
                  rows={2}
                  value={inqMessage}
                  onChange={(e) => setInqMessage(e.target.value)}
                  placeholder="When would you like to visit or what size house do you need?"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInquireTargetHouse(null);
                    setHousePanel('none');
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy === 'inquire_house'}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy === 'inquire_house' ? 'Sending...' : 'Send Request to Broker'}
                </button>
              </div>
            </form>
          )}

          {/* Houses Cards Grid */}
          {filteredHouses.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-[#0F172A]">No houses match your filter yet</div>
              <p className="text-xs text-slate-500">
                Post the first house in this subcity or send a Buy/Rent request to Broker ({BROKER_PHONE}).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredHouses.map((house) => (
                <article
                  key={house.id}
                  className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#C2410C]">
                        {house.listing_type === 'sell' ? 'For Sale' : 'For Rent'} ·{' '}
                        <span className="font-mono">{house.listing_code}</span>
                      </span>
                      {house.bedrooms !== null && (
                        <span className="font-mono tabular-nums">{house.bedrooms} Bed</span>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold text-[#0F172A] leading-snug">
                      {house.title}
                    </h3>

                    <div className="flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#0F172A]">{house.subcity}</strong> · {house.known_place}
                      </span>
                    </div>

                    <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums pt-1">
                      {formatETB(house.price_etb)}
                      {house.listing_type === 'rent' && (
                        <span className="text-xs font-sans font-normal text-slate-500"> / month</span>
                      )}
                    </div>

                    {house.description && (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {house.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    {/* Server-Enforced Phone Privacy Block */}
                    {data?.is_admin_view && house.owner_phone ? (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs space-y-1">
                        <div className="font-semibold text-emerald-900">
                          Admin View · Owner: {house.owner_name || 'Poster'}
                        </div>
                        <a
                          href={`tel:${house.owner_phone}`}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-800 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{house.owner_phone}</span>
                        </a>
                        <div className="flex items-center gap-2 pt-1">
                          <select
                            value={house.status}
                            disabled={busy === `house_${house.id}`}
                            onChange={(e) => void handleAdminHouseStatus(house.id, e.target.value)}
                            className="px-2 py-1 text-[11px] rounded border border-emerald-300 bg-white text-slate-800"
                          >
                            <option value="active">Active</option>
                            <option value="pending">Pending</option>
                            <option value="closed">Closed</option>
                            <option value="delete">Delete</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Owner phone hidden (Admin only). Contact Broker to view.</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`tel:${BROKER_PHONE}`}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{BROKER_PHONE}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setInquireTargetHouse(house);
                          setHousePanel('inquire');
                          window.scrollTo({ top: 320, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Inquire</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* SECTION 2: HOME HELPERS (WORK OR HIRE)                           */}
      {/* ================================================================ */}
      {section === 'helpers' && (
        <div className="space-y-6">
          {/* Action & Filter Bar */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Home Helper Placement (Hire or Work)
                </h2>
                <p className="text-xs text-slate-500">
                  Helpers post their work area and minimum salary; families submit hiring needs and max salary. Worker &amp; employer phones remain strictly hidden for Admin ({BROKER_PHONE}).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setHelperPanel((p) => (p === 'worker_post' ? 'none' : 'worker_post'))
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    helperPanel === 'worker_post'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>
                    {helperPanel === 'worker_post' ? 'Close Worker Form' : 'Work as Home Helper'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHelperForHire(null);
                    setHelperPanel((p) => (p === 'hire_request' ? 'none' : 'hire_request'));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Briefcase className="w-4 h-4 text-[#EA580C] shrink-0" />
                  <span>
                    {helperPanel === 'hire_request' ? 'Close Hire Form' : 'Hire a Home Helper'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-slate-100">
              <div className="sm:col-span-4">
                <select
                  value={helperSubcityFilter}
                  onChange={(e) => setHelperSubcityFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="all">All Preferred Subcities</option>
                  {DELALAW_SUBCITIES.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-8 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={helperSearch}
                  onChange={(e) => setHelperSearch(e.target.value)}
                  placeholder="Search helper name, subcity, place, or skills..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>
          </div>

          {/* Worker Registration Form: Work as Home Helper */}
          {helperPanel === 'worker_post' && (
            <form
              onSubmit={handlePostHelper}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Work as a Home Helper (Post Your Details)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your phone number is kept strictly private for Admin ({BROKER_PHONE}) only. You can also call or message us on Telegram directly.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${BROKER_PHONE}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{BROKER_PHONE}</span>
                  </a>
                  <a
                    href={BROKER_TELEGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F172A] hover:border-[#EA580C]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Telegram</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={workerName}
                    onChange={(e) => setWorkerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Preferred Work Subcity *
                  </label>
                  <select
                    value={workerSubcity}
                    onChange={(e) => setWorkerSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Specific Place You Want to Work *
                  </label>
                  <input
                    type="text"
                    required
                    value={workerPlace}
                    onChange={(e) => setWorkerPlace(e.target.value)}
                    placeholder="e.g. CMC, Gerji, Bole Bulbula"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number (Hidden from Employers) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={workerPhone}
                    onChange={(e) => setWorkerPhone(e.target.value)}
                    placeholder="09... or 07..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Minimum Monthly Salary (ETB) *
                  </label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={workerMinSalary}
                    onChange={(e) => setWorkerMinSalary(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Work Schedule
                  </label>
                  <select
                    value={workerArrangement}
                    onChange={(e) =>
                      setWorkerArrangement(
                        e.target.value as DelalawHelper['work_arrangement']
                      )
                    }
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="flexible">Live-In or Daily Commute</option>
                    <option value="live_in">Live-In Only</option>
                    <option value="daily_commute">Daily Commute Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Skills &amp; Experience (Optional)
                </label>
                <input
                  type="text"
                  value={workerSkills}
                  onChange={(e) => setWorkerSkills(e.target.value)}
                  placeholder="e.g. Cooking Ethiopian dishes, childcare, house cleaning, laundry"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Your phone number is protected and visible only to Admin ({BROKER_PHONE}).</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHelperPanel('none')}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy === 'post_helper'}
                    className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busy === 'post_helper' ? 'Posting Profile...' : 'Post My Helper Profile'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Employer Hiring Request Form */}
          {helperPanel === 'hire_request' && (
            <form
              onSubmit={handleSubmitHireRequest}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    {selectedHelperForHire
                      ? `Request Placement for ${selectedHelperForHire.full_name} (${selectedHelperForHire.helper_code})`
                      : 'Send Home Helper Hiring Request'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Found a matching helper below or want us to match one? Submit your details or contact us directly at <span className="font-mono font-bold text-[#0F172A]">{BROKER_PHONE}</span> or on Telegram.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${BROKER_PHONE}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call {BROKER_PHONE}</span>
                  </a>
                  <a
                    href={BROKER_TELEGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F172A] hover:border-[#EA580C]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Telegram</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hireEmployerName}
                    onChange={(e) => setHireEmployerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={hireEmployerPhone}
                    onChange={(e) => setHireEmployerPhone(e.target.value)}
                    placeholder="09... or 07..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Maximum Monthly Salary (ETB) *
                  </label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={hireMaxSalary}
                    onChange={(e) => setHireMaxSalary(e.target.value)}
                    placeholder="e.g. 7000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Subcity of Work *
                  </label>
                  <select
                    value={hireSubcity}
                    onChange={(e) => setHireSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Specific Place of Work *
                  </label>
                  <input
                    type="text"
                    required
                    value={hirePlace}
                    onChange={(e) => setHirePlace(e.target.value)}
                    placeholder="e.g. Bole Atlas, behind European Union Building"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Household Needs / Schedule Notes
                </label>
                <textarea
                  rows={2}
                  value={hireNotes}
                  onChange={(e) => setHireNotes(e.target.value)}
                  placeholder="Family size, cooking/childcare needs, live-in or daily schedule..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHelperForHire(null);
                    setHelperPanel('none');
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy === 'hire_request'}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy === 'hire_request' ? 'Submitting Request...' : 'Send Hiring Request'}
                </button>
              </div>
            </form>
          )}

          {/* Available Home Helpers List */}
          {filteredHelpers.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-[#0F172A]">No posted home helpers match yet</div>
              <p className="text-xs text-slate-500">
                Submit a Hiring Request above or call <span className="font-mono font-bold text-[#0F172A]">{BROKER_PHONE}</span> so we can match a vetted helper for you.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredHelpers.map((helper) => (
                <article
                  key={helper.id}
                  className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#C2410C]">
                        Home Helper · <span className="font-mono">{helper.helper_code}</span>
                      </span>
                      <span>{ARRANGEMENT_LABELS[helper.work_arrangement]}</span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      {helper.full_name}
                    </h3>

                    <div className="flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                      <span>
                        Wants to work in <strong className="text-[#0F172A]">{helper.preferred_subcity}</strong> ·{' '}
                        {helper.preferred_place}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 pt-1">
                      Minimum Salary:{' '}
                      <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                        {formatETB(helper.min_salary_etb)}
                      </span>
                      <span className="text-slate-500"> / month</span>
                    </div>

                    {helper.skills_note && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {helper.skills_note}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    {/* Server-Enforced Worker Phone Privacy */}
                    {data?.is_admin_view && helper.worker_phone ? (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs space-y-1">
                        <div className="font-semibold text-emerald-900">
                          Admin View · Worker Phone
                        </div>
                        <a
                          href={`tel:${helper.worker_phone}`}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-800 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{helper.worker_phone}</span>
                        </a>
                        <div className="pt-1">
                          <select
                            value={helper.status}
                            disabled={busy === `helper_${helper.id}`}
                            onChange={(e) => void handleAdminHelperStatus(helper.id, e.target.value)}
                            className="px-2 py-1 text-[11px] rounded border border-emerald-300 bg-white text-slate-800"
                          >
                            <option value="available">Available</option>
                            <option value="placed">Placed</option>
                            <option value="paused">Paused</option>
                            <option value="delete">Delete</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Worker phone hidden (Admin only). Contact us to hire.</span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      <a
                        href={`tel:${BROKER_PHONE}`}
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>Call</span>
                      </a>
                      <a
                        href={BROKER_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>Telegram</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedHelperForHire(helper);
                          setHireSubcity(helper.preferred_subcity);
                          setHelperPanel('hire_request');
                          window.scrollTo({ top: 320, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center justify-center py-2 px-2 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Hire Request</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Open Job Demand Board (Employer Names & Phones Anonymized unless Admin) */}
          {data && data.hire_requests.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Active Family Hiring Requests
                  </h3>
                  <p className="text-xs text-slate-500">
                    Families looking for helpers right now. Call <span className="font-mono font-bold text-[#0F172A]">{BROKER_PHONE}</span> or message Telegram if any location fits you.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.hire_requests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#C2410C]">{req.request_code}</span>
                      <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                        Max {formatETB(req.max_salary_etb)}
                      </span>
                    </div>
                    <div className="font-semibold text-[#0F172A]">
                      {req.work_subcity} · {req.work_place}
                    </div>
                    {req.notes && <div className="text-slate-600">{req.notes}</div>}
                    {data.is_admin_view && req.employer_phone ? (
                      <div className="pt-1 text-emerald-800 font-semibold">
                        Admin · {req.employer_name} ({req.employer_phone})
                      </div>
                    ) : (
                      <div className="pt-1 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                        <span>Client phone protected</span>
                        <a
                          href={`tel:${BROKER_PHONE}`}
                          className="font-mono font-semibold text-[#C2410C] hover:underline"
                        >
                          Call {BROKER_PHONE}
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
