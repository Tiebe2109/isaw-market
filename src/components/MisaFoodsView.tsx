import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Gift,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Utensils,
  Wallet,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import type {
  MisaFoodItem,
  MisaTeam,
  MisaTeamLookup,
  MisaWalletMetrics,
  User,
} from '../types';
import { apiFetch } from '../lib/api';
import mesobImg from '../assets/images/misa_shared_mesob_1797562046971.jpg';
import shiroImg from '../assets/images/misa_shiro_claypot_1797562047261.jpg';
import beyaynetuImg from '../assets/images/misa_beyaynetu_plate_1797562049706.jpg';

interface MisaFoodsViewProps {
  user: User | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onToast: (message: string, type?: 'ok' | 'err') => void;
}

const IMAGE_BY_KEY: Record<MisaFoodItem['image_key'], string> = {
  mesob: mesobImg,
  shiro: shiroImg,
  beyaynetu: beyaynetuImg,
};

const ADDIS_SUBCITIES = [
  'Bole',
  'Yeka',
  'Kirkos',
  'Arada',
  'Lideta',
  'Addis Ketema',
  'Gullele',
  'Kolfe Keranio',
  'Nifas Silk-Lafto',
  'Akaky Kaliti',
  'Lemi Kura',
];

function formatShortDate(value: string): string {
  const parsed = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function WalletCardVisual({
  cardCode,
  teamName,
  ownerLabel,
  paymentMode,
  planDays,
  metrics,
  totalRemainingEtb,
}: {
  cardCode: string;
  teamName: string;
  ownerLabel: string;
  paymentMode: 'single_payer' | 'equb';
  planDays: number;
  metrics: MisaWalletMetrics;
  totalRemainingEtb: number;
}) {
  const greenWidth = Math.max(0, Math.min(100, metrics.green_percent));
  const redWidth = 100 - greenWidth;
  const isPaid = metrics.remaining_days > 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-sm bg-slate-950 text-white">
      {/* Proportional Dynamic Red/Green Split Backdrop */}
      <div className="relative px-6 py-6 sm:px-7 sm:py-7">
        <div
          aria-hidden="true"
          className="absolute inset-0 flex pointer-events-none transition-all duration-500"
        >
          <div
            className="h-full bg-gradient-to-br from-emerald-600 to-emerald-700 transition-all duration-500"
            style={{ width: `${greenWidth}%` }}
          />
          <div
            className="h-full bg-gradient-to-br from-red-600 to-red-800 transition-all duration-500"
            style={{ width: `${redWidth}%` }}
          />
        </div>
        {/* Subtle readability scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/25 to-slate-950/35 pointer-events-none"
        />

        <div className="relative z-10 space-y-5">
          {/* Card Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                iSaw Wallet Card · {paymentMode === 'equb' ? 'Equb Mode' : 'Single Payer'}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight mt-0.5">
                {teamName}
              </h3>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
                  isPaid
                    ? 'bg-emerald-950/75 border-emerald-300/50 text-emerald-100'
                    : 'bg-red-950/80 border-red-300/50 text-red-100'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                {metrics.card_state === 'green_full'
                  ? 'PAID · FULL GREEN'
                  : metrics.card_state === 'green_partial'
                  ? 'ACTIVE · SHRINKING GREEN'
                  : 'UNPAID · FULL RED'}
              </span>
            </div>
          </div>

          {/* Card Code & Balance */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <div className="text-[11px] text-white/75 uppercase tracking-wider">Card Serial</div>
              <div className="font-mono text-sm sm:text-base font-bold tracking-wider mt-0.5 tabular-nums">
                {cardCode}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/75 uppercase tracking-wider">Days Funded</div>
              <div className="font-mono text-xl font-bold mt-0.5 tabular-nums">
                {metrics.remaining_days} / {planDays}{' '}
                <span className="text-xs font-sans font-medium text-white/80">days left</span>
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] text-white/75 uppercase tracking-wider">
                Team Card Value
              </div>
              <div className="font-mono text-xl font-bold mt-0.5 tabular-nums">
                {totalRemainingEtb.toLocaleString()} ETB
              </div>
            </div>
          </div>

          {/* Explicit Green vs Red Depletion Gauge */}
          <div className="bg-slate-950/60 border border-white/15 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
              <span className="text-emerald-300">
                Green (Paid): {greenWidth}% ({metrics.remaining_days}d)
              </span>
              <span className="text-red-300">
                Red (Used / Due): {redWidth}%
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-red-700 border border-white/20">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${greenWidth}%` }}
              />
              <div
                className="h-full bg-red-500 transition-all duration-500"
                style={{ width: `${redWidth}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/80">
              <span>Holder: {ownerLabel}</span>
              <span>
                {metrics.remaining_days === 0
                  ? 'Card is 100% Red — pay plan or Equb round to refill Green'
                  : 'Each daily order reduces Green slice until final day reaches 100% Red'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MisaFoodsView({
  user,
  syncTick = 0,
  onOpenAccount,
  onToast,
}: MisaFoodsViewProps) {
  const [foods, setFoods] = useState<MisaFoodItem[]>([]);
  const [teams, setTeams] = useState<MisaTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Builder / Join switch
  const [setupPanel, setSetupPanel] = useState<'none' | 'create' | 'join'>('none');

  // Create team form (simple 4-field flow, no GPS)
  const defaultUserPhone =
    user?.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
      ? user.phone
      : '';
  const [subcity, setSubcity] = useState<string>(ADDIS_SUBCITIES[0]);
  const [creatorName, setCreatorName] = useState<string>(user?.name || '');
  const [creatorPhone, setCreatorPhone] = useState<string>(defaultUserPhone);
  const [specificPlace, setSpecificPlace] = useState<string>('');
  const [creatorFoodId, setCreatorFoodId] = useState<string>('beyaynetu');

  // Join team form
  const [joinCode, setJoinCode] = useState('');
  const [lookupResult, setLookupResult] = useState<MisaTeamLookup | null>(null);
  const [joinFoodId, setJoinFoodId] = useState<string>('beyaynetu');

  // Add teammate inline form (for open slots < 5)
  const [addMemberName, setAddMemberName] = useState('');
  const [addMemberPhone, setAddMemberPhone] = useState('');
  const [addMemberFood, setAddMemberFood] = useState<string>('shiro');

  // Payment & order controls
  const [payMethod, setPayMethod] = useState<'Telebirr' | 'CBE'>('Telebirr');
  const [payRef, setPayRef] = useState('');
  const [payDays, setPayDays] = useState<number>(5);
  const [rewardFoodId, setRewardFoodId] = useState<string>('beyaynetu');
  const [activeSlotId, setActiveSlotId] = useState<number | null>(null);
  const [autoAdvanceSlot, setAutoAdvanceSlot] = useState<boolean>(true);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (user) {
      setCreatorName((prev) => prev || user.name || '');
      const cleanPhone =
        user.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
          ? user.phone
          : '';
      if (cleanPhone) {
        setCreatorPhone((prev) => prev || cleanPhone);
      }
    }
  }, [user]);

  const loadData = useCallback(async () => {
    try {
      const menu = await apiFetch<MisaFoodItem[]>('/api/misa/foods');
      setFoods(menu);
      if (user) {
        const myTeams = await apiFetch<MisaTeam[]>('/api/misa/teams');
        setTeams(myTeams);
        setSelectedTeamId((prev) => {
          if (prev && myTeams.some((t) => t.id === prev)) return prev;
          return myTeams[0]?.id ?? null;
        });
      } else {
        setTeams([]);
        setSelectedTeamId(null);
      }
    } catch {
      // ignore load failure on mount
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData, syncTick]);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) || teams[0] || null,
    [teams, selectedTeamId]
  );

  useEffect(() => {
    if (activeTeam) {
      setPayDays(activeTeam.plan_days || 5);
      setActiveSlotId((prev) => {
        if (prev && activeTeam.members.some((m) => m.id === prev)) return prev;
        const own = user ? activeTeam.members.find((m) => m.user_id === user.id) : null;
        return activeTeam.members[0]?.id ?? own?.id ?? null;
      });
    } else {
      setActiveSlotId(null);
    }
  }, [activeTeam?.id, activeTeam?.plan_days, activeTeam?.members, user]);

  const foodMap = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);

  const handleCopyInvite = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      onToast(`Team invite code ${code} copied`);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onToast(`Invite code: ${code}`);
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAccount();
      return;
    }
    setBusyAction('create');
    try {
      const res = await apiFetch<{ success: boolean; team: MisaTeam }>('/api/misa/teams', {
        method: 'POST',
        body: JSON.stringify({
          subcity,
          creator_name: creatorName.trim(),
          creator_phone: creatorPhone.trim(),
          specific_place: specificPlace.trim(),
          creator_preferred_food_id: creatorFoodId,
        }),
      });
      await loadData();
      setSelectedTeamId(res.team.id);
      setSetupPanel('none');
      setSpecificPlace('');
      onToast(`Team created (${res.team.team_code}) — share the code or add up to 4 teammates!`);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLookupTeam = async () => {
    if (!user) {
      onOpenAccount();
      return;
    }
    const clean = joinCode.trim().toUpperCase();
    if (!clean) {
      onToast('Enter a team invite code (e.g. MISA-4821)', 'err');
      return;
    }
    setBusyAction('lookup');
    try {
      const info = await apiFetch<MisaTeamLookup>(
        `/api/misa/teams/lookup/${encodeURIComponent(clean)}`
      );
      setLookupResult(info);
      onToast(`Found "${info.team_name}" at ${info.location_name}`);
    } catch (err) {
      setLookupResult(null);
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAccount();
      return;
    }
    setBusyAction('join');
    try {
      const res = await apiFetch<{ success: boolean; team: MisaTeam }>('/api/misa/teams/join', {
        method: 'POST',
        body: JSON.stringify({
          team_code: joinCode.trim().toUpperCase(),
          preferred_food_id: joinFoodId,
        }),
      });
      await loadData();
      setSelectedTeamId(res.team.id);
      setSetupPanel('none');
      setJoinCode('');
      setLookupResult(null);
      onToast(`Joined "${res.team.team_name}"!`);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddTeammate = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTeam) return;
    setBusyAction('add_member');
    try {
      await apiFetch<{ success: boolean; team: MisaTeam }>(
        `/api/misa/teams/${activeTeam.id}/members`,
        {
          method: 'POST',
          body: JSON.stringify({
            member_name: addMemberName.trim(),
            phone: addMemberPhone.trim() || undefined,
            preferred_food_id: addMemberFood,
          }),
        }
      );
      setAddMemberName('');
      setAddMemberPhone('');
      await loadData();
      onToast('Teammate added and iSaw Wallet Card issued');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateSettings = async (patch: {
    service_mode?: 'mesob' | 'separate';
    payment_mode?: 'single_payer' | 'equb';
    plan_days?: number;
    member_id?: number;
    preferred_food_id?: string;
    member_selections?: Array<{ member_id: number; preferred_food_id: string }>;
  }) => {
    if (!activeTeam) return;
    setBusyAction('settings');
    try {
      const res = await apiFetch<{ success: boolean; team: MisaTeam }>(
        `/api/misa/teams/${activeTeam.id}/settings`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        }
      );
      setTeams((prev) => prev.map((t) => (t.id === res.team.id ? res.team : t)));
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAutoMixTeamDishes = async () => {
    if (!activeTeam || foods.length === 0 || activeTeam.members.length === 0) return;
    const memberSelections = activeTeam.members.map((m, idx) => ({
      member_id: m.id,
      preferred_food_id: foods[idx % foods.length].id,
    }));
    await handleUpdateSettings({ member_selections: memberSelections });
    onToast(`Assigned ${activeTeam.members.length} different 150 ETB dishes across your team!`);
  };

  const handlePayWallet = async (scope: 'team_plan' | 'equb_round' | 'member', memberId?: number) => {
    if (!activeTeam) return;
    setBusyAction(`pay:${scope}:${memberId || 'all'}`);
    try {
      const res = await apiFetch<{ success: boolean; team: MisaTeam }>(
        `/api/misa/teams/${activeTeam.id}/pay`,
        {
          method: 'POST',
          body: JSON.stringify({
            scope,
            member_id: memberId,
            days: scope === 'member' ? 1 : payDays,
            payment_method: payMethod,
            payment_reference: payRef.trim() || undefined,
          }),
        }
      );
      setPayRef('');
      setTeams((prev) => prev.map((t) => (t.id === res.team.id ? res.team : t)));
      onToast(
        scope === 'equb_round'
          ? 'Equb turn paid — all 5 iSaw Wallet Cards turned Green!'
          : scope === 'member'
          ? 'Member card funded (+1 day Green)'
          : `Team plan funded (${payDays} days) — iSaw Wallet Card is Green!`
      );
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePlaceDailyOrder = async () => {
    if (!activeTeam) return;
    setBusyAction('order');
    try {
      const res = await apiFetch<{
        success: boolean;
        order_code: string;
        unlocked_free_meal: boolean;
        team: MisaTeam;
      }>(`/api/misa/teams/${activeTeam.id}/order`, {
        method: 'POST',
        body: JSON.stringify({
          service_mode: activeTeam.service_mode,
        }),
      });
      setTeams((prev) => prev.map((t) => (t.id === res.team.id ? res.team : t)));
      if (res.unlocked_free_meal) {
        onToast(`Order ${res.order_code} placed! 5-Day Streak completed — 1 FREE 150 ETB Meal unlocked for Team Creator!`);
      } else {
        onToast(`Group lunch order ${res.order_code} placed — Green wallet balance updated!`);
      }
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimFreeReward = async () => {
    if (!activeTeam) return;
    setBusyAction('claim_reward');
    try {
      const res = await apiFetch<{
        success: boolean;
        reward_code: string;
        delivered_to: string;
        team: MisaTeam;
      }>(`/api/misa/teams/${activeTeam.id}/claim-reward`, {
        method: 'POST',
        body: JSON.stringify({ food_id: rewardFoodId }),
      });
      setTeams((prev) => prev.map((t) => (t.id === res.team.id ? res.team : t)));
      onToast(`Free meal (${res.reward_code}) dispatched to team creator ${res.delivered_to}!`);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const isCreator = Boolean(
    activeTeam && user && (activeTeam.creator_user_id === user.id || user.role === 'admin')
  );

  const equbCurrentPayer = useMemo(() => {
    if (!activeTeam || activeTeam.members.length === 0) return null;
    const idx = (Math.max(1, activeTeam.equb_round) - 1) % activeTeam.members.length;
    return activeTeam.members[idx];
  }, [activeTeam]);

  const streakProgressInCycle = activeTeam
    ? activeTeam.available_free_meals > 0 && activeTeam.streak_days % 5 === 0
      ? 5
      : activeTeam.streak_days % 5
    : 0;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Editorial Hero Banner */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 p-6 sm:p-9 space-y-4">
            <div className="text-xs font-semibold text-[#C2410C] uppercase tracking-wider">
              iSaw Foods · Team Lunch &amp; iSaw Wallet Card
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-[1.12]">
              ምሳ በ 150 (Foods)
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Build a 5-member lunch team (recommended within ~100m at the same building, road, or office).
              Each member can choose a <strong className="text-[#0F172A]">different 150 ETB food</strong> in <strong className="text-[#0F172A]">1 shared Mesob</strong> or <strong className="text-[#0F172A]">5 separate plates</strong>.
              Pay once upfront or rotate turns with <strong className="text-[#0F172A]">Equb</strong> using your live green-to-red <strong className="text-[#0F172A]">iSaw Wallet Card</strong> — and earn 1 free meal for your team creator every 5 days.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
                <div className="text-[11px] font-medium text-slate-500">Per Member</div>
                <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">150 ETB</div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
                <div className="text-[11px] font-medium text-slate-500">Team Size</div>
                <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">5 Members</div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
                <div className="text-[11px] font-medium text-slate-500">Recommended Radius</div>
                <div className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">~100 m</div>
              </div>
              <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3">
                <div className="text-[11px] font-medium text-[#C2410C]">5-Day Bonus</div>
                <div className="font-mono text-lg font-bold text-[#C2410C] tabular-nums">1 Free Meal</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSetupPanel((p) => (p === 'create' ? 'none' : 'create'))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>{setupPanel === 'create' ? 'Close Team Form' : 'Create Team'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupPanel((p) => (p === 'join' ? 'none' : 'join'))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0F172A] hover:border-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>{setupPanel === 'join' ? 'Close Join Form' : 'Join Team via Code'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Sign In or Create Account to Start a Team</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 h-64 lg:h-full min-h-[260px] bg-slate-100 relative">
            <img
              src={mesobImg}
              alt="Five Ethiopian lunch dishes served together on one shared Mesob"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent text-white flex items-center justify-between text-xs">
              <span className="font-semibold">1 Shared Mesob (5 Foods) or 5 Separate Boxes</span>
              <span className="font-mono font-bold tabular-nums">750 ETB / Team</span>
            </div>
          </div>
        </div>
      </section>

      {/* Simple Create Team OR Join Team Drawer/Panel */}
      {user && setupPanel === 'create' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5 shadow-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Create a ምሳ በ 150 Team
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your subcity, creator name, phone number, and specific place. After creating, share your team code or add teammates and choose different 150 ETB foods for each meal.
            </p>
          </div>

          <form onSubmit={handleCreateTeam} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Team Subcity *
                </label>
                <select
                  value={subcity}
                  onChange={(e) => setSubcity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {ADDIS_SUBCITIES.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Creator Name *
                </label>
                <input
                  type="text"
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={creatorPhone}
                  onChange={(e) => setCreatorPhone(e.target.value)}
                  placeholder="09... or 07..."
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Specific Place (Building, Road, Office) *
                </label>
                <input
                  type="text"
                  required
                  value={specificPlace}
                  onChange={(e) => setSpecificPlace(e.target.value)}
                  placeholder="e.g. Medhanialem Road, Abyssinia Bldg, 3rd Floor Office 304"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-4 py-3 text-xs text-[#9A3412] flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
              <span>
                <strong>Distance Recommendation:</strong> No GPS is required, but we recommend your 5 teammates work or stay within roughly <strong>100m</strong> (same building, road, or neighboring offices) so your Mesob or separate trays arrive hot together.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSetupPanel('none')}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create'}
                className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] disabled:opacity-50 cursor-pointer"
              >
                {busyAction === 'create' ? 'Creating Team...' : 'Create Team & Generate Wallet Card'}
              </button>
            </div>
          </form>
        </section>
      )}

      {user && setupPanel === 'join' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5 shadow-xs">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Join a Team With Your Account
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your team&apos;s invite code (e.g. MISA-4821) and pick your 150 ETB dish. Recommended within ~100m of the team&apos;s building/office.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Team Invite Code
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="MISA-1234"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-lg border border-slate-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
            <button
              type="button"
              onClick={handleLookupTeam}
              disabled={busyAction === 'lookup'}
              className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0F172A] hover:border-[#EA580C] cursor-pointer"
            >
              {busyAction === 'lookup' ? 'Checking...' : 'Preview Team'}
            </button>
          </div>

          {lookupResult && (
            <form onSubmit={handleJoinTeam} className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">{lookupResult.team_name}</div>
                  <div className="text-xs text-slate-600">
                    Creator: {lookupResult.creator_name} · {lookupResult.location_name} ·{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {lookupResult.member_count}/{lookupResult.max_members} members
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  Recommended within ~100m
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Pick Your 150 ETB Dish
                </label>
                <select
                  value={joinFoodId}
                  onChange={(e) => setJoinFoodId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name_am} — {f.name_en} (150 ETB)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction === 'join'}
                  className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === 'join' ? 'Joining...' : 'Join Team'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Active Team Workspace (or Sample Interactive Preview when no teams yet) */}
      {user && activeTeam && (
        <section className="space-y-6">
          {/* Team Switcher & Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              {teams.length > 1 ? (
                <select
                  value={activeTeam.id}
                  onChange={(e) => setSelectedTeamId(Number(e.target.value))}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm font-bold text-[#0F172A]"
                >
                  {teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.team_name} ({tm.team_code})
                    </option>
                  ))}
                </select>
              ) : (
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  {activeTeam.team_name}
                </h2>
              )}

              <button
                type="button"
                onClick={() => handleCopyInvite(activeTeam.team_code)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs font-mono font-bold text-[#0F172A] hover:border-[#EA580C] cursor-pointer"
                title="Copy team invite code"
              >
                <span>{activeTeam.team_code}</span>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>{activeTeam.location_name}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                {activeTeam.members.length}/5 Members (Recommended ~100m)
              </span>
              <button
                type="button"
                onClick={() => void loadData()}
                className="p-2 rounded-lg border border-slate-200 hover:border-[#EA580C] text-slate-600 cursor-pointer"
                aria-label="Refresh team"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Grid: iSaw Wallet Card + Daily Order & 5-Day Streak Reward */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Signature Green/Red iSaw Wallet Card + 5 Member Slots */}
            <div className="lg:col-span-7 space-y-6">
              <WalletCardVisual
                cardCode={`ISAW-WC-${activeTeam.team_code.replace('MISA-', '')}-TEAM`}
                teamName={activeTeam.team_name}
                ownerLabel={`${activeTeam.creator_name} (Creator)`}
                paymentMode={activeTeam.payment_mode}
                planDays={activeTeam.plan_days}
                metrics={activeTeam.wallet_card}
                totalRemainingEtb={activeTeam.wallet_card.total_team_remaining_etb}
              />

              {/* 5 Team Member Slots + Individual Cards */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      Team Members &amp; Different Meal Choices ({activeTeam.members.length}/5)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Delivery spot: {activeTeam.location_name}. Recommended ~100m radius. Each member can pick a different 150 ETB dish.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeTeam.members.map((m) => {
                    const dish = foodMap.get(m.preferred_food_id);
                    const isEqubNext =
                      activeTeam.payment_mode === 'equb' && equbCurrentPayer?.id === m.id;
                    const canChangeFood =
                      isCreator || (user && m.user_id === user.id);

                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                                #{m.slot_number}
                              </span>
                              <span className="text-sm font-bold text-[#0F172A] truncate">
                                {m.member_name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                              {m.wallet_card_code}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            {m.phone && (
                              <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                                {m.phone}
                              </div>
                            )}
                            {isEqubNext && (
                              <div className="text-[10px] font-semibold text-[#C2410C] mt-0.5">
                                Equb Turn #{activeTeam.equb_round}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Individual Mini Red/Green Card Bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                            <span
                              className={
                                m.remaining_days > 0 ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {m.remaining_days > 0
                                ? `GREEN ${m.green_percent}% (${m.remaining_days}/${activeTeam.plan_days}d)`
                                : 'RED 100% (DUE)'}
                            </span>
                            <span className="font-mono text-slate-600">
                              {m.remaining_etb} ETB
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-red-600">
                            <div
                              className="h-full bg-emerald-500 transition-all duration-500"
                              style={{ width: `${m.green_percent}%` }}
                            />
                            <div
                              className="h-full bg-red-600 transition-all duration-500"
                              style={{ width: `${m.red_percent}%` }}
                            />
                          </div>
                        </div>

                        {/* Dish Selection + Quick Single Member Pay */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          {canChangeFood ? (
                            <select
                              value={m.preferred_food_id}
                              onChange={(e) =>
                                void handleUpdateSettings({
                                  member_id: m.id,
                                  preferred_food_id: e.target.value,
                                })
                              }
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                            >
                              {foods.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name_am} ({f.name_en})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-medium text-slate-700 truncate">
                              {dish ? `${dish.name_am} (${dish.name_en})` : m.preferred_food_id}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void handlePayWallet('member', m.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-[#0F172A] hover:border-emerald-500 hover:text-emerald-700 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            +1d (150 ETB)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Teammate Form when fewer than 5 members */}
                {activeTeam.members.length < 5 && (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#0F172A]">
                        Add Slot #{activeTeam.members.length + 1} (Need {5 - activeTeam.members.length} more member{5 - activeTeam.members.length === 1 ? '' : 's'} to order)
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        Recommended within ~100m
                      </span>
                    </div>

                    {isCreator ? (
                      <form onSubmit={handleAddTeammate} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            required
                            value={addMemberName}
                            onChange={(e) => setAddMemberName(e.target.value)}
                            placeholder="Teammate name *"
                            className="px-3 py-2 text-xs rounded-lg border border-slate-200"
                          />
                          <input
                            type="tel"
                            value={addMemberPhone}
                            onChange={(e) => setAddMemberPhone(e.target.value)}
                            placeholder="Phone (optional)"
                            className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200"
                          />
                          <select
                            value={addMemberFood}
                            onChange={(e) => setAddMemberFood(e.target.value)}
                            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                          >
                            {foods.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name_am} — {f.name_en}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busyAction === 'add_member'}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#EA580C] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{busyAction === 'add_member' ? 'Adding...' : 'Add Teammate'}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Share invite code <span className="font-mono font-bold">{activeTeam.team_code}</span> so teammates can join using their own accounts.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Funding Controls, Order Action, & 5-Day Streak Reward */}
            <div className="lg:col-span-5 space-y-5">
              {/* 1. Payment & Equb Funding Panel */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#EA580C]" />
                    <span>Fund iSaw Wallet Card</span>
                  </h3>
                  {isCreator && (
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => void handleUpdateSettings({ payment_mode: 'single_payer' })}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          activeTeam.payment_mode === 'single_payer'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Single Payer
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateSettings({ payment_mode: 'equb' })}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          activeTeam.payment_mode === 'equb'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Equb
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Days to Fund
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={payDays}
                      onChange={(e) => setPayDays(Math.min(14, Math.max(1, Number(e.target.value) || 1)))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Method
                    </label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as 'Telebirr' | 'CBE')}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="Telebirr">Telebirr</option>
                      <option value="CBE">CBE Birr</option>
                    </select>
                  </div>
                </div>

                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional Telebirr / CBE reference ID"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200"
                />

                {activeTeam.payment_mode === 'equb' ? (
                  <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-[#C2410C]">
                      Equb Round #{activeTeam.equb_round} · Turn: {equbCurrentPayer?.member_name || 'Slot #1'}
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      In Equb mode, one teammate pays the full round for all {activeTeam.members.length} members, turning all cards <strong>Green</strong> and rotating the turn to the next slot.
                    </p>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handlePayWallet('equb_round', equbCurrentPayer?.id)}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 tabular-nums"
                    >
                      {busyAction?.startsWith('pay:equb')
                        ? 'Processing Equb...'
                        : `Pay Equb Round #${activeTeam.equb_round} (${(
                            payDays *
                            Math.max(1, activeTeam.members.length) *
                            150
                          ).toLocaleString()} ETB)`}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handlePayWallet('team_plan')}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 tabular-nums"
                  >
                    {busyAction?.startsWith('pay:team_plan')
                      ? 'Funding Card...'
                      : `Pay Once for All ${activeTeam.members.length} Members · ${payDays} Day(s) (${(
                          payDays *
                          Math.max(1, activeTeam.members.length) *
                          150
                        ).toLocaleString()} ETB)`}
                  </button>
                )}
              </div>

              {/* 2. Daily Group Order Panel (Mesob vs Separate) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-[#EA580C]" />
                    <span>Place Daily Team Order</span>
                  </h3>
                  <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                    750 ETB / Day
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isCreator || Boolean(busyAction)}
                    onClick={() => void handleUpdateSettings({ service_mode: 'mesob' })}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      activeTeam.service_mode === 'mesob'
                        ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700'
                    } ${isCreator ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="text-xs font-bold">5 Foods in 1 Mesob</div>
                    <div className="text-[11px] opacity-80 mt-0.5">Shared platter delivered together</div>
                  </button>
                  <button
                    type="button"
                    disabled={!isCreator || Boolean(busyAction)}
                    onClick={() => void handleUpdateSettings({ service_mode: 'separate' })}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      activeTeam.service_mode === 'separate'
                        ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700'
                    } ${isCreator ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="text-xs font-bold">5 Separate Dishes</div>
                    <div className="text-[11px] opacity-80 mt-0.5">5 individual packed trays</div>
                  </button>
                </div>

                {/* Live Team Meal Lineup Preview */}
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#0F172A]">
                      Today&apos;s Team Meal Lineup
                    </span>
                    <span className="font-mono font-semibold text-[#C2410C] tabular-nums">
                      {activeTeam.members.length} member{activeTeam.members.length === 1 ? '' : 's'} ·{' '}
                      {new Set(activeTeam.members.map((m) => m.preferred_food_id)).size} different dish
                      {new Set(activeTeam.members.map((m) => m.preferred_food_id)).size === 1 ? '' : 'es'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {activeTeam.members.map((m) => {
                      const dish = foodMap.get(m.preferred_food_id);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-slate-600 truncate">
                            #{m.slot_number} {m.member_name}
                          </span>
                          <span className="font-semibold text-[#0F172A] truncate shrink-0">
                            {dish ? `${dish.name_am} · ${dish.name_en}` : m.preferred_food_id}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Click any dish below or use &ldquo;Mix Different Foods Automatically&rdquo; to change choices.
                  </div>
                </div>

                {activeTeam.members.length < 5 ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Add {5 - activeTeam.members.length} more teammate(s) to unlock 5-member group ordering (recommended ~100m apart, no GPS required).
                    </span>
                  </div>
                ) : activeTeam.wallet_card.remaining_days < 1 ? (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      iSaw Wallet Card is RED (0 days left). Fund the plan or pay an Equb round above to turn it Green before ordering.
                    </span>
                  </div>
                ) : null}

                <button
                  type="button"
                  disabled={
                    busyAction === 'order' ||
                    activeTeam.members.length < 5 ||
                    activeTeam.wallet_card.remaining_days < 1
                  }
                  onClick={handlePlaceDailyOrder}
                  className="w-full py-3 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {busyAction === 'order'
                    ? 'Placing Team Order...'
                    : `Place Day #${activeTeam.used_days + 1} Order (${
                        activeTeam.service_mode === 'mesob' ? '1 Shared Mesob' : '5 Separate Dishes'
                      })`}
                </button>
              </div>

              {/* 3. 5-Day All-Member Streak Bonus (1 Free Meal Delivered to Creator) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#EA580C]" />
                    <span>5-Day Streak Free Meal</span>
                  </h3>
                  <span className="font-mono text-xs font-bold text-[#C2410C] tabular-nums">
                    {streakProgressInCycle} / 5 Days
                  </span>
                </div>

                {/* 5-segment streak progress indicator */}
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((step) => {
                    const filled = step <= streakProgressInCycle;
                    return (
                      <div
                        key={step}
                        className={`h-2.5 rounded-full transition-colors ${
                          filled ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                    );
                  })}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  When all 5 members complete 5 days of orders, <strong>1 free 150 ETB dish</strong> is unlocked and delivered directly to team creator <strong>{activeTeam.creator_name}</strong>.
                </p>

                {activeTeam.available_free_meals > 0 ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        {activeTeam.available_free_meals} Free Meal Unlocked!
                      </span>
                      <span className="font-mono">0 ETB</span>
                    </div>
                    <select
                      value={rewardFoodId}
                      onChange={(e) => setRewardFoodId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-emerald-200 bg-white"
                    >
                      {foods.map((f) => (
                        <option key={f.id} value={f.id}>
                          Free: {f.name_am} — {f.name_en}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction === 'claim_reward'}
                      onClick={handleClaimFreeReward}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'claim_reward'
                        ? 'Dispatching Free Meal...'
                        : `Deliver Free Meal to ${activeTeam.creator_name}`}
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] font-medium text-slate-500">
                    Total completed team order days: <span className="font-mono font-bold text-[#0F172A]">{activeTeam.streak_days}</span> · Rewards claimed: <span className="font-mono font-bold text-[#0F172A]">{activeTeam.free_meals_claimed}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Orders & Wallet Card Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Recent Team Lunch &amp; Reward Orders
              </h3>
              {activeTeam.orders.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No daily orders placed yet. Fund the iSaw Wallet Card and place Day #1 lunch above.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {activeTeam.orders.map((ord) => (
                    <div key={ord.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0F172A]">{ord.order_code}</span>
                        <span className="font-mono font-bold tabular-nums text-[#C2410C]">
                          {ord.is_free_reward ? 'FREE BONUS (0 ETB)' : `${ord.total_etb} ETB`}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {ord.is_free_reward
                          ? `Creator Bonus delivered to ${ord.delivery_to_name} (${ord.delivery_location})`
                          : `Day #${ord.day_number} · ${
                              ord.service_mode === 'mesob' ? '5 Foods in 1 Mesob' : '5 Separate Plates'
                            } · ${ord.delivery_location}`}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ord.items.map((it) => `${it.member_name}: ${it.food_name_en}`).join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                iSaw Wallet Card Activity Ledger
              </h3>
              {activeTeam.transactions.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No wallet transactions yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {activeTeam.transactions.map((tx) => (
                    <div key={tx.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-semibold text-[#0F172A] truncate">
                          {tx.note || tx.tx_type}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {tx.payment_method} · {formatShortDate(tx.created_at)}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono font-bold tabular-nums">
                        <div
                          className={
                            tx.days_delta > 0
                              ? 'text-emerald-700'
                              : tx.days_delta < 0
                              ? 'text-red-700'
                              : 'text-[#C2410C]'
                          }
                        >
                          {tx.days_delta > 0
                            ? `+${tx.days_delta}d`
                            : tx.days_delta < 0
                            ? `${tx.days_delta}d`
                            : 'BONUS'}
                        </div>
                        <div className="text-[11px] text-slate-600">{tx.amount_etb} ETB</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* When logged in with 0 teams OR signed out: How It Works + 150 ETB Menu */}
      {(!user || (!loading && teams.length === 0)) && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#EA580C]" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Recommended ~100m Proximity
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Form an office, campus, or workshop group of 5 members. Just pick your subcity and building/road—staying within ~100m is recommended for hot delivery, with no GPS required.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Green / Red iSaw Wallet Card
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pay once on Day 1 to fill your iSaw Wallet Card 100% Green (or rotate turns via Equb). Each daily lunch shrinks Green into Red until the final day turns fully Red.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
            <Gift className="w-5 h-5 text-[#C2410C]" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              5-Day Streak Free Meal
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Keep your 5-member streak alive for 5 days and unlock 1 free 150 ETB dish delivered directly to the team creator.
            </p>
          </div>
        </section>
      )}

      {/* 150 ETB Ethiopian Food Menu Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Today&apos;s 150 ETB Menu (ምሳ በ 150)
            </h2>
            <p className="text-xs text-slate-500">
              Click different foods once each to assign them across your team slots, or auto-mix 5 different dishes for one Mesob or 5 separate plates.
            </p>
          </div>
          <div className="text-xs font-mono font-bold text-[#C2410C] tabular-nums">
            Every Dish: 150 ETB · 5-Member Team: 750 ETB
          </div>
        </div>

        {/* Team Multi-Food Click Assignment Strip */}
        {activeTeam && activeTeam.members.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#0F172A]">
                Click-to-Assign Team Dishes ({activeTeam.service_mode === 'mesob' ? '5 Foods in 1 Mesob' : '5 Separate Plates'})
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isCreator && activeTeam.members.length > 1 && (
                  <>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoAdvanceSlot}
                        onChange={(e) => setAutoAdvanceSlot(e.target.checked)}
                        className="accent-[#EA580C]"
                      />
                      <span>Auto-advance to next member on click</span>
                    </label>
                    <button
                      type="button"
                      disabled={busyAction === 'settings'}
                      onClick={handleAutoMixTeamDishes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#C2410C] hover:border-[#EA580C] cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Mix Different Foods Automatically</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {activeTeam.members.map((m) => {
                const canEditSlot = isCreator || (user && m.user_id === user.id);
                const isTarget = activeSlotId === m.id;
                const dish = foodMap.get(m.preferred_food_id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!canEditSlot}
                    onClick={() => setActiveSlotId(m.id)}
                    className={`text-left p-2.5 rounded-xl border transition-colors ${
                      isTarget
                        ? 'bg-[#FFF7ED] border-[#EA580C] shadow-xs'
                        : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    } ${canEditSlot ? 'cursor-pointer' : 'opacity-75 cursor-default'}`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-mono font-bold text-slate-600">Slot #{m.slot_number}</span>
                      {isTarget && (
                        <span className="font-semibold text-[#C2410C]">Picking next</span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#0F172A] truncate mt-0.5">
                      {m.member_name}
                    </div>
                    <div className="text-[11px] font-medium text-[#C2410C] truncate mt-0.5">
                      {dish ? `${dish.name_am} · ${dish.name_en}` : m.preferred_food_id}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {foods.map((food) => {
            const imgSrc = IMAGE_BY_KEY[food.image_key] || beyaynetuImg;
            const myMember = activeTeam?.members.find((m) => user && m.user_id === user.id);
            const targetMember = activeTeam
              ? activeTeam.members.find((m) => m.id === activeSlotId) || myMember || activeTeam.members[0]
              : null;
            const assignedMembers = activeTeam
              ? activeTeam.members.filter((m) => m.preferred_food_id === food.id)
              : [];
            const isSelected = activeTeam
              ? assignedMembers.length > 0
              : creatorFoodId === food.id;

            const handlePickDish = () => {
              if (activeTeam && targetMember) {
                const canEditTarget = isCreator || (user && targetMember.user_id === user.id);
                const editableMember = canEditTarget ? targetMember : myMember;
                if (!editableMember) {
                  onToast('Only team members can pick dishes for their slot.', 'err');
                  return;
                }
                void handleUpdateSettings({
                  member_id: editableMember.id,
                  preferred_food_id: food.id,
                });
                if (isCreator && autoAdvanceSlot && activeTeam.members.length > 1) {
                  const idx = activeTeam.members.findIndex((m) => m.id === editableMember.id);
                  const nextMember = activeTeam.members[(idx + 1) % activeTeam.members.length];
                  setActiveSlotId(nextMember.id);
                  onToast(
                    `${food.name_en} set for #${editableMember.slot_number} ${editableMember.member_name} → Next: #${nextMember.slot_number} ${nextMember.member_name}`
                  );
                } else {
                  onToast(`Selected ${food.name_en} for ${editableMember.member_name}`);
                }
              } else {
                setCreatorFoodId(food.id);
                if (!activeTeam && user) setSetupPanel('create');
                onToast(`Selected ${food.name_en} (${food.price_etb} ETB)`);
              }
            };

            return (
              <article
                key={food.id}
                className={`rounded-2xl bg-white border overflow-hidden flex flex-col transition-colors ${
                  isSelected ? 'border-[#EA580C] shadow-sm' : 'border-slate-200'
                }`}
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden relative">
                  <img
                    src={imgSrc}
                    alt={food.name_en}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/80 text-white font-mono text-xs font-bold tabular-nums">
                    {food.price_etb} ETB
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#C2410C] uppercase tracking-wider">
                      {food.tag}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      {food.name_am} · {food.name_en}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {food.description}
                    </p>
                    {assignedMembers.length > 0 && (
                      <div className="text-[11px] font-semibold text-emerald-700 pt-1">
                        Ordered by:{' '}
                        {assignedMembers.map((m) => `#${m.slot_number} ${m.member_name}`).join(', ')}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handlePickDish}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                        : 'bg-white border-slate-200 text-[#0F172A] hover:border-[#EA580C]'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {activeTeam && targetMember && (isCreator || (user && targetMember.user_id === user.id))
                        ? `Assign to #${targetMember.slot_number} ${targetMember.member_name.split(' ')[0]}`
                        : isSelected
                        ? 'Selected Dish'
                        : 'Select For Team'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
