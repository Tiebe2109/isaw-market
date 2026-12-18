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
import { useFormTranslations } from '../lib/formTranslations';
import { useI18n } from '../lib/i18n';
import { useExtraTranslations, tPlace } from '../lib/amharicHelpers';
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
  const { lang } = useI18n();
  const ft = useFormTranslations();
  const extra = useExtraTranslations();
  const d = ft.delalaw;
  const dExtra = extra.delalaw;
  const arrangementLabels: Record<DelalawHelper['work_arrangement'], string> = {
    live_in: d.schedLiveIn,
    daily_commute: d.schedDaily,
    flexible: d.schedFlexible,
  };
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
        title: lang === 'am' ? 'ቤቱ በተሳካ ሁኔታ ተለጥፏል' : 'House Posted Successfully',
        detail:
          lang === 'am'
            ? `ቤትዎ አሁን ለህዝብ ይታያል። የእርስዎ ስልክ ቁጥር ከገዢዎች ተደብቆ ለአስተዳዳሪ (${BROKER_PHONE}) ብቻ ይታያል።`
            : `Your house is now live. Your personal phone number is hidden from public buyers and visible only to Admin (${BROKER_PHONE}).`,
      });
      setPostHousePlace('');
      setPostHousePrice('');
      setPostHouseBedrooms('');
      setPostHouseTitle('');
      setPostHouseDesc('');
      setHousePanel('none');
      onToast(
        lang === 'am'
          ? `ቤቱ ተለጥፏል (${res.listing_code})። ስልክ ቁጥርዎ ከህዝብ ተደብቋል።`
          : `House posted (${res.listing_code}). Your phone is hidden from public view.`
      );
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
        title: lang === 'am' ? 'የደላላ ጥያቄ ተልኳል' : 'Broker Request Sent',
        detail:
          lang === 'am'
            ? `ቤቱን ለማየት በቀጥታ ለደላላው በ ${BROKER_PHONE} ይደውሉ ወይም በቴሌግራም መልዕክት ይላኩ።`
            : `Call Delalaw Broker directly at ${BROKER_PHONE} or message us on Telegram to arrange a viewing.`,
      });
      setInqMessage('');
      setInqBudget('');
      setInquireTargetHouse(null);
      setHousePanel('none');
      onToast(
        lang === 'am'
          ? `ጥያቄው (${res.inquiry_code}) ለደላላው (${BROKER_PHONE}) ተልኳል።`
          : `Inquiry ${res.inquiry_code} sent to Broker (${BROKER_PHONE}).`
      );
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
        title: lang === 'am' ? 'የቤት ሰራተኛ መገለጫ ተለጥፏል' : 'Home Helper Profile Posted',
        detail:
          lang === 'am'
            ? `ስልክ ቁጥርዎ ከአሰሪዎች በጥብቅ ተደብቋል። በማንኛውም ጊዜ በ ${BROKER_PHONE} ወይም በቴሌግራም ሊያገኙን ይችላሉ።`
            : `Your phone number is strictly hidden from employers to protect brokerage placement. You can call ${BROKER_PHONE} or message us on Telegram anytime.`,
      });
      setWorkerName('');
      setWorkerPlace('');
      setWorkerPhone('');
      setWorkerMinSalary('');
      setWorkerSkills('');
      setHelperPanel('none');
      onToast(
        lang === 'am'
          ? `መረጃዎ ተለጥፏል (${res.helper_code})። ስልክ ቁጥርዎ ተደብቋል።`
          : `Helper profile posted (${res.helper_code}). Worker phone hidden from employers.`
      );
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
        title: lang === 'am' ? 'የቅጥር ጥያቄ ተልኳል' : 'Hiring Request Submitted',
        detail:
          lang === 'am'
            ? `ደላላ ቡድናችን ጥያቄዎን ተቀብሏል${
                selectedHelperForHire ? ` (${selectedHelperForHire.full_name})` : ''
              }። ለፈጣን አገልግሎት በ ${BROKER_PHONE} ወይም በቴሌግራም ያግኙን።`
            : `Our broker team received your request${
                selectedHelperForHire ? ` for ${selectedHelperForHire.full_name}` : ''
              }. Call ${BROKER_PHONE} or contact us on Telegram for immediate placement.`,
      });
      setHirePlace('');
      setHireMaxSalary('');
      setHireNotes('');
      setSelectedHelperForHire(null);
      setHelperPanel('none');
      onToast(
        lang === 'am'
          ? `የቅጥር ጥያቄ (${res.request_code}) ተልኳል! በ ${BROKER_PHONE} ይደውሉ።`
          : `Hiring request ${res.request_code} sent! Contact ${BROKER_PHONE}.`
      );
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
      onToast(dExtra.toastUpdated);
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
      onToast(dExtra.toastUpdated);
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
                {d.eyebrow}
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight text-balance">
                {d.heroTitle}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {d.heroSubtitle}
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
                  <span>{d.callBrokerBtn}</span>
                </a>
                <a
                  href={BROKER_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] hover:text-[#C2410C] text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>{d.telegramBrokerBtn}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                {data?.is_admin_view && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{d.adminUnlocked}</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">{d.activeHouses}</div>
                  <div className="font-mono text-base font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {data?.houses.length ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{d.availableHelpers}</div>
                  <div className="font-mono text-base font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {data?.helpers.length ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{d.phonePrivacy}</div>
                  <div className="font-semibold text-emerald-700 mt-0.5">{d.adminOnly}</div>
                </div>
                <div>
                  <div className="text-slate-500">{d.directBroker}</div>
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
                {section === 'houses' ? d.tabHouses : d.tabHelpers}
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
              <span>{ft.callShort} {BROKER_PHONE}</span>
            </a>
            <a
              href={BROKER_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{ft.telegram}</span>
            </a>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              {ft.dismiss}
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
            <span>{d.tabHouses}</span>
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
            <span>{d.tabHelpers}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-[#EA580C] cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{d.refreshListings}</span>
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
                  {d.housesHeading}
                </h2>
                <p className="text-xs text-slate-500">
                  {d.housesSubtitle}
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
                  <span>{housePanel === 'post' ? d.closePostForm : d.postYourHouse}</span>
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
                  <span>{d.requestHouseBtn}</span>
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
                    {mode === 'all' ? d.allHouses : mode === 'sell' ? d.forSale : d.forRent}
                  </button>
                ))}
              </div>
              <div className="sm:col-span-3">
                <select
                  value={houseFilterSubcity}
                  onChange={(e) => setHouseFilterSubcity(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="all">{d.allSubcities}</option>
                  {DELALAW_SUBCITIES.map((sc) => (
                    <option key={sc} value={sc}>
                      {tPlace(sc, lang)}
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
                  placeholder={d.searchHousesPlaceholder}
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
                  {d.postHouseTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {d.postHouseNote}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.listingTypeLabel}
                  </label>
                  <select
                    value={postHouseType}
                    onChange={(e) => setPostHouseType(e.target.value === 'rent' ? 'rent' : 'sell')}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="sell">{d.sellHouseOpt}</option>
                    <option value="rent">{d.rentHouseOpt}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.subcityLabel}
                  </label>
                  <select
                    value={postHouseSubcity}
                    onChange={(e) => setPostHouseSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {tPlace(sc, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.knownPlaceLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={postHousePlace}
                    onChange={(e) => setPostHousePlace(e.target.value)}
                    placeholder={d.knownPlacePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {postHouseType === 'rent' ? d.monthlyRentLabel : d.sellingPriceLabel}
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={postHousePrice}
                    onChange={(e) => setPostHousePrice(e.target.value)}
                    placeholder={
                      postHouseType === 'rent'
                        ? lang === 'am'
                          ? 'ለምሳሌ፡ 25000'
                          : 'e.g. 25000'
                        : lang === 'am'
                        ? 'ለምሳሌ፡ 12500000'
                        : 'e.g. 12500000'
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.ownerPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={postHouseOwnerPhone}
                    onChange={(e) => setPostHouseOwnerPhone(e.target.value)}
                    placeholder={ft.phonePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.ownerNameLabel}
                  </label>
                  <input
                    type="text"
                    value={postHouseOwnerName}
                    onChange={(e) => setPostHouseOwnerName(e.target.value)}
                    placeholder={d.ownerNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.bedroomsLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={postHouseBedrooms}
                    onChange={(e) => setPostHouseBedrooms(e.target.value)}
                    placeholder={lang === 'am' ? 'ለምሳሌ፡ 3' : 'e.g. 3'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.houseTitleLabel}
                  </label>
                  <input
                    type="text"
                    value={postHouseTitle}
                    onChange={(e) => setPostHouseTitle(e.target.value)}
                    placeholder={d.houseTitlePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {d.houseDescLabel}
                </label>
                <textarea
                  rows={2}
                  value={postHouseDesc}
                  onChange={(e) => setPostHouseDesc(e.target.value)}
                  placeholder={d.houseDescPlaceholder}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{d.privacyHouseFooter}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHousePanel('none')}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    {ft.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={busy === 'post_house'}
                    className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busy === 'post_house' ? d.publishingHouseBtn : d.publishHouseBtn}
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
                      ? `${d.inquireHouseTitle} · ${inquireTargetHouse.listing_code} · ${inquireTargetHouse.known_place}`
                      : d.requestHouseTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d.inquireBrokerHint}
                  </p>
                </div>
                <a
                  href={`tel:${BROKER_PHONE}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{ft.callShort} {BROKER_PHONE}</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.yourNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={inqName}
                    onChange={(e) => setInqName(e.target.value)}
                    placeholder={d.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.yourPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={inqPhone}
                    onChange={(e) => setInqPhone(e.target.value)}
                    placeholder={ft.phonePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200"
                  />
                </div>
                {!inquireTargetHouse && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {d.iWantToLabel}
                      </label>
                      <select
                        value={inqType}
                        onChange={(e) => setInqType(e.target.value === 'rent' ? 'rent' : 'buy')}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="buy">{d.buyHouseOpt}</option>
                        <option value="rent">{d.rentOpt}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {d.preferredSubcityLabel}
                      </label>
                      <select
                        value={inqSubcity}
                        onChange={(e) => setInqSubcity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                      >
                        {DELALAW_SUBCITIES.map((sc) => (
                          <option key={sc} value={sc}>
                            {tPlace(sc, lang)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {d.maxBudgetLabel}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={inqBudget}
                        onChange={(e) => setInqBudget(e.target.value)}
                        placeholder={d.budgetPlaceholder}
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {d.viewingMsgLabel}
                </label>
                <textarea
                  rows={2}
                  value={inqMessage}
                  onChange={(e) => setInqMessage(e.target.value)}
                  placeholder={d.viewingMsgPlaceholder}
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
                  {ft.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy === 'inquire_house'}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy === 'inquire_house' ? d.sendingBtn : d.sendBrokerReqBtn}
                </button>
              </div>
            </form>
          )}

          {/* Houses Cards Grid */}
          {filteredHouses.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-[#0F172A]">{d.noHousesMatch}</div>
              <p className="text-xs text-slate-500">
                {d.noHousesMatchSub}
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
                        {house.listing_type === 'sell' ? d.forSale : d.forRent} ·{' '}
                        <span className="font-mono">{house.listing_code}</span>
                      </span>
                      {house.bedrooms !== null && (
                        <span className="font-mono tabular-nums">
                          {house.bedrooms} {d.bedroomsLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold text-[#0F172A] leading-snug">
                      {house.title}
                    </h3>

                    <div className="flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#0F172A]">{tPlace(house.subcity, lang)}</strong> ·{' '}
                        {house.known_place}
                      </span>
                    </div>

                    <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums pt-1">
                      {formatETB(house.price_etb, lang)}
                      {house.listing_type === 'rent' && (
                        <span className="text-xs font-sans font-normal text-slate-500"> {d.perMonth}</span>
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
                          {dExtra.adminViewOwner} {house.owner_name || dExtra.posterFallback}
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
                            <option value="active">{dExtra.adminStatuses.active}</option>
                            <option value="pending">{dExtra.adminStatuses.pending}</option>
                            <option value="closed">{dExtra.adminStatuses.closed}</option>
                            <option value="delete">{dExtra.adminStatuses.delete}</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{d.ownerPhoneHidden}</span>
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
                        <span>{d.inquireBtn}</span>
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
                  {d.helpersHeading}
                </h2>
                <p className="text-xs text-slate-500">
                  {d.helpersSubtitle}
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
                    {helperPanel === 'worker_post' ? d.closeWorkerForm : d.workAsHelperBtn}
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
                    {helperPanel === 'hire_request' ? d.closeHireForm : d.hireHelperBtn}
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
                  <option value="all">{d.allPrefSubcities}</option>
                  {DELALAW_SUBCITIES.map((sc) => (
                    <option key={sc} value={sc}>
                      {tPlace(sc, lang)}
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
                  placeholder={d.searchHelpersPlaceholder}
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
                    {d.workerFormTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d.workerFormSubtitle}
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
                    <span>{ft.telegram}</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.yourNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={workerName}
                    onChange={(e) => setWorkerName(e.target.value)}
                    placeholder={d.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workerSubcityLabel}
                  </label>
                  <select
                    value={workerSubcity}
                    onChange={(e) => setWorkerSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {tPlace(sc, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workerPlaceLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={workerPlace}
                    onChange={(e) => setWorkerPlace(e.target.value)}
                    placeholder={d.workerPlacePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workerPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={workerPhone}
                    onChange={(e) => setWorkerPhone(e.target.value)}
                    placeholder={ft.phonePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.minSalaryLabel}
                  </label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={workerMinSalary}
                    onChange={(e) => setWorkerMinSalary(e.target.value)}
                    placeholder={lang === 'am' ? 'ለምሳሌ፡ 5000' : 'e.g. 5000'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workScheduleLabel}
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
                    <option value="flexible">{d.schedFlexible}</option>
                    <option value="live_in">{d.schedLiveIn}</option>
                    <option value="daily_commute">{d.schedDaily}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {d.skillsLabel}
                </label>
                <input
                  type="text"
                  value={workerSkills}
                  onChange={(e) => setWorkerSkills(e.target.value)}
                  placeholder={d.skillsPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{d.privacyWorkerFooter}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHelperPanel('none')}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    {ft.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={busy === 'post_helper'}
                    className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busy === 'post_helper' ? d.postingHelperBtn : d.postHelperBtn}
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
                      ? `${d.hireFormTitle} · ${selectedHelperForHire.full_name} (${selectedHelperForHire.helper_code})`
                      : d.hireFormTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d.hireFormSubtitle}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${BROKER_PHONE}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{ft.callShort} {BROKER_PHONE}</span>
                  </a>
                  <a
                    href={BROKER_TELEGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F172A] hover:border-[#EA580C]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{ft.telegram}</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.yourNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={hireEmployerName}
                    onChange={(e) => setHireEmployerName(e.target.value)}
                    placeholder={d.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.yourPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={hireEmployerPhone}
                    onChange={(e) => setHireEmployerPhone(e.target.value)}
                    placeholder={ft.phonePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.maxSalaryLabel}
                  </label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={hireMaxSalary}
                    onChange={(e) => setHireMaxSalary(e.target.value)}
                    placeholder={lang === 'am' ? 'ለምሳሌ፡ 7000' : 'e.g. 7000'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workSubcityLabel}
                  </label>
                  <select
                    value={hireSubcity}
                    onChange={(e) => setHireSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    {DELALAW_SUBCITIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {tPlace(sc, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {d.workPlaceLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={hirePlace}
                    onChange={(e) => setHirePlace(e.target.value)}
                    placeholder={d.workPlacePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {d.hireNotesLabel}
                </label>
                <textarea
                  rows={2}
                  value={hireNotes}
                  onChange={(e) => setHireNotes(e.target.value)}
                  placeholder={d.hireNotesPlaceholder}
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
                  {ft.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy === 'hire_request'}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy === 'hire_request' ? d.sendingBtn : d.sendHireReqBtn}
                </button>
              </div>
            </form>
          )}

          {/* Available Home Helpers List */}
          {filteredHelpers.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-[#0F172A]">{d.noHelpersMatch}</div>
              <p className="text-xs text-slate-500">
                {d.noHelpersMatchSub}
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
                        {d.helperLabel} · <span className="font-mono">{helper.helper_code}</span>
                      </span>
                      <span>{arrangementLabels[helper.work_arrangement]}</span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      {helper.full_name}
                    </h3>

                    <div className="flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                      <span>
                        {d.wantsToWorkIn}{' '}
                        <strong className="text-[#0F172A]">{tPlace(helper.preferred_subcity, lang)}</strong> ·{' '}
                        {helper.preferred_place}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 pt-1">
                      {d.minSalaryShort}{' '}
                      <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                        {formatETB(helper.min_salary_etb, lang)}
                      </span>
                      <span className="text-slate-500"> {d.perMonth}</span>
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
                          {dExtra.adminViewWorker}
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
                            <option value="available">{dExtra.adminStatuses.available}</option>
                            <option value="placed">{dExtra.adminStatuses.placed}</option>
                            <option value="paused">{dExtra.adminStatuses.paused}</option>
                            <option value="delete">{dExtra.adminStatuses.delete}</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{d.workerPhoneHidden}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      <a
                        href={`tel:${BROKER_PHONE}`}
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{ft.callShort}</span>
                      </a>
                      <a
                        href={BROKER_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg border border-slate-200 bg-white hover:border-[#EA580C] text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>{ft.telegram}</span>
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
                        <span>{d.hireRequestBtn}</span>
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
                    {d.activeHireRequestsTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {d.activeHireRequestsSub}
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
                        {dExtra.maxPrefix} {formatETB(req.max_salary_etb, lang)}
                      </span>
                    </div>
                    <div className="font-semibold text-[#0F172A]">
                      {tPlace(req.work_subcity, lang)} · {req.work_place}
                    </div>
                    {req.notes && <div className="text-slate-600">{req.notes}</div>}
                    {data.is_admin_view && req.employer_phone ? (
                      <div className="pt-1 text-emerald-800 font-semibold">
                        {dExtra.adminPrefix} {req.employer_name} ({req.employer_phone})
                      </div>
                    ) : (
                      <div className="pt-1 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                        <span>{d.clientPhoneProtected}</span>
                        <a
                          href={`tel:${BROKER_PHONE}`}
                          className="font-mono font-semibold text-[#C2410C] hover:underline"
                        >
                          {ft.callShort} {BROKER_PHONE}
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
