import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  Bell,
  CheckCheck,
  LogOut,
  Eye,
  EyeOff,
  Lock,
  UserCheck,
  Shield,
  ShieldCheck,
  Truck,
  Store,
  User as UserIcon,
  Bot,
  Copy,
  ExternalLink,
  Phone,
  MapPin,
} from 'lucide-react';
import type {
  User,
  NotificationItem,
  TelegramMeResponse,
  TelegramLinkTokenResponse,
} from '../types';
import { apiFetch, formatDateTime, saveSession, clearSession, getStoredToken } from '../lib/api';
import {
  signInWithFirebaseEmail,
  registerWithFirebaseEmail,
  sendFirebasePasswordReset,
  FirebaseAuthActionError,
  signOutFirebase,
} from '../lib/firebase';
import { useI18n, type LanguageCode } from '../lib/i18n';
import { useFormTranslations } from '../lib/formTranslations';
import { tPlace, tStatus, useExtraTranslations } from '../lib/amharicHelpers';
import type { AppView } from './Navbar';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  notifications: NotificationItem[];
  onAuthChange: (user: User | null) => void;
  onGoogleSignedIn?: (info: { user: User; needsDestination: boolean; isNewUser: boolean }) => void;
  onRefreshNotifications: () => void;
  onNavigate: (view: AppView) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const REGIONS = [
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
];

export function AccountModal({
  open,
  onClose,
  user,
  notifications,
  onAuthChange,
  onGoogleSignedIn,
  onRefreshNotifications,
  onNavigate,
  onToast,
}: AccountModalProps) {
  const { lang, setLang, t, languages } = useI18n();
  const ft = useFormTranslations();
  const f = ft.forms;
  const extra = useExtraTranslations();
  const isAm = lang === 'am';
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [userTab, setUserTab] = useState<'notifications' | 'profile'>('notifications');

  // Login State
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Register State
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<'customer' | 'seller' | 'agent'>('customer');
  const [regRegion, setRegRegion] = useState('Bole');
  const [regPickupAddress, setRegPickupAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);

  // Authenticated Profile State
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profRegion, setProfRegion] = useState('Bole');
  const [profPickupAddress, setProfPickupAddress] = useState('');
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Telegram Linking State
  const [tgMe, setTgMe] = useState<TelegramMeResponse | null>(null);
  const [tgLink, setTgLink] = useState<TelegramLinkTokenResponse | null>(null);
  const [tgBusy, setTgBusy] = useState(false);

  const loadTelegramMe = async () => {
    try {
      const res = await apiFetch<TelegramMeResponse>('/api/telegram/me');
      setTgMe(res);
    } catch {
      // ignore when offline or unauthenticated
    }
  };

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setTgLink(null);
    if (user) {
      setUserTab('notifications');
      setProfName(user.name || '');
      setProfPhone(
        user.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
          ? user.phone
          : ''
      );
      setProfEmail(user.email || '');
      setProfRegion(user.region || 'Bole');
      setProfPickupAddress(user.pickup_address || '');
      setCurPassword('');
      setNewPassword('');
      void loadTelegramMe();
    } else {
      setAuthTab('login');
      setRegRole('customer');
      setTgMe(null);
    }
  }, [open, user]);

  if (!open) return null;

  const navigateForRole = (r: User['role']) => {
    if (r === 'seller') onNavigate('seller');
    else if (r === 'agent') onNavigate('agent');
    else if (r === 'admin') onNavigate('admin');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const idTrimmed = identifier.trim();
    if (!idTrimmed || !loginPassword) {
      setFormError('Enter your phone number or email and password.');
      return;
    }
    setBusy(true);
    try {
      if (idTrimmed.includes('@')) {
        try {
          const { idToken } = await signInWithFirebaseEmail(idTrimmed, loginPassword);
          const res = await apiFetch<{ success: boolean; token: string; user: User }>(
            '/api/auth/firebase',
            {
              method: 'POST',
              body: JSON.stringify({ idToken }),
            }
          );
          saveSession(res.token, res.user);
          onAuthChange(res.user);
          onToast(`Signed in as ${res.user.name}`);
          setLoginPassword('');
          navigateForRole(res.user.role);
          onClose();
          return;
        } catch (fbErr) {
          const code = fbErr instanceof FirebaseAuthActionError ? fbErr.code : '';
          // Fall back to local/MySQL email+password login for legacy or unmigrated accounts
          const canFallback =
            code === 'auth/user-not-found' ||
            code === 'auth/invalid-credential' ||
            code === 'auth/wrong-password' ||
            code === 'auth/operation-not-allowed';
          if (!canFallback) {
            throw fbErr;
          }
        }
      }

      const res = await apiFetch<{ success: boolean; token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: idTrimmed,
          password: loginPassword,
        }),
      });
      saveSession(res.token, res.user);
      onAuthChange(res.user);
      onToast(`Signed in as ${res.user.name}`);
      setLoginPassword('');
      navigateForRole(res.user.role);
      onClose();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setFormError(null);
    const idTrimmed = identifier.trim();
    if (!idTrimmed || !idTrimmed.includes('@')) {
      setFormError('Enter your email address in the field above first to receive a password reset link.');
      return;
    }
    setResetBusy(true);
    try {
      await sendFirebasePasswordReset(idTrimmed);
      onToast(`Password reset email sent to ${idTrimmed}`);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setResetBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!regName.trim() || regName.trim().length < 2) {
      setFormError('Full name (at least 2 characters) is required.');
      return;
    }
    const cleanPhone = regPhone.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!cleanPhone && !cleanEmail) {
      setFormError('Enter your Ethiopian phone number (09/07) or an email address.');
      return;
    }
    if (cleanPhone && !/^(09|07)\d{8}$/.test(cleanPhone)) {
      setFormError('Phone number must be 10 digits starting with 09 or 07.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setFormError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      let res: { success: boolean; token: string; user: User };
      if (cleanEmail) {
        const { idToken } = await registerWithFirebaseEmail(cleanEmail, regPassword, regName.trim());
        res = await apiFetch<{ success: boolean; token: string; user: User }>('/api/auth/firebase', {
          method: 'POST',
          body: JSON.stringify({
            idToken,
            name: regName.trim(),
            phone: cleanPhone || undefined,
            role: regRole,
            region: regRole === 'agent' ? regRegion : undefined,
            pickup_address: regRole === 'seller' ? regPickupAddress.trim() || undefined : undefined,
          }),
        });
      } else {
        res = await apiFetch<{ success: boolean; token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: regName.trim(),
            phone: cleanPhone,
            password: regPassword,
            role: regRole,
            region: regRole === 'agent' ? regRegion : undefined,
            pickup_address: regRole === 'seller' ? regPickupAddress.trim() || undefined : undefined,
          }),
        });
      }
      saveSession(res.token, res.user);
      onAuthChange(res.user);
      onToast(`Account created — welcome, ${res.user.name}`);
      setRegPassword('');
      setRegConfirm('');
      navigateForRole(res.user.role);
      onClose();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (newPassword && newPassword.length < 6) {
      setFormError('New password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ success: boolean; user: User }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profName.trim(),
          phone: profPhone.trim() || undefined,
          email: profEmail.trim(),
          region: user?.role === 'agent' ? profRegion : undefined,
          pickup_address:
            user?.role === 'seller' || user?.role === 'admin'
              ? profPickupAddress.trim()
              : undefined,
          current_password: curPassword || undefined,
          new_password: newPassword || undefined,
        }),
      });
      const token = getStoredToken();
      if (token) saveSession(token, res.user);
      onAuthChange(res.user);
      setCurPassword('');
      setNewPassword('');
      onToast('Account profile updated');
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleReadAll = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      onRefreshNotifications();
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
      onRefreshNotifications();
    }
    if (n.link_tab && ['shop', 'services', 'misa150', 'track', 'seller', 'agent', 'admin'].includes(n.link_tab)) {
      onNavigate(n.link_tab as AppView);
      onClose();
    }
  };

  const handleLogout = () => {
    clearSession();
    void signOutFirebase();
    onAuthChange(null);
    onToast('Signed out');
    onClose();
  };

  const handleGenerateTelegramLink = async () => {
    setTgBusy(true);
    try {
      const res = await apiFetch<TelegramLinkTokenResponse>('/api/telegram/link-token', {
        method: 'POST',
      });
      setTgLink(res);
      onToast('Telegram link generated — send /start in the bot to connect');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setTgBusy(false);
    }
  };

  const handleUnlinkTelegram = async () => {
    setTgBusy(true);
    try {
      await apiFetch('/api/telegram/unlink', { method: 'POST' });
      setTgLink(null);
      await loadTelegramMe();
      onToast('Telegram notifications disconnected');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setTgBusy(false);
    }
  };

  const roleBadge = (r: User['role']) => {
    if (r === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 text-[#C2410C] font-semibold">
          <Shield className="w-3.5 h-3.5" /> {extra.account.roleAdmin}
        </span>
      );
    }
    if (r === 'agent') {
      return (
        <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
          <Truck className="w-3.5 h-3.5" /> {extra.account.roleAgent}
        </span>
      );
    }
    if (r === 'seller' || user?.shop) {
      return (
        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
          <Store className="w-3.5 h-3.5" /> {isAm ? 'ገዢ እና የሱቅ ባለቤት' : 'Buyer & Shop Owner'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-neutral-700 font-semibold">
        <UserIcon className="w-3.5 h-3.5" /> {isAm ? 'መደበኛ መለያ' : 'Standard Account'}
      </span>
    );
  };

  if (!user) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-neutral-950/55 backdrop-blur-xs overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div className="w-full max-w-4xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden my-auto grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Left Editorial Brand & Trust Panel */}
          <div className="md:col-span-5 bg-[#0F172A] text-white p-7 sm:p-8 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                  {extra.brand.firstWord}{' '}
                  <span className="text-[#FB923C]">{extra.brand.secondWord}</span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sign in dialog"
                  className="md:hidden p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium tracking-wide text-orange-300">
                  {t('auth.eyebrow')}
                </p>
                <h2
                  id="auth-modal-title"
                  className="font-display text-2xl sm:text-[28px] font-bold leading-tight text-white [text-wrap:balance]"
                >
                  {authTab === 'login' ? t('auth.loginHero') : t('auth.registerHero')}
                </h2>
              </div>

              <div className="pt-4 border-t border-white/15 space-y-4 text-xs text-slate-200">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">{t('vp.escrowTitle')}</div>
                    <div className="text-slate-300 leading-relaxed mt-0.5">
                      {t('vp.escrowDesc')}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">{t('vp.logisticsLabel')}</div>
                    <div className="text-slate-300 leading-relaxed mt-0.5">
                      {t('vp.logisticsDesc')}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Store className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">{t('vp.chatTitle')}</div>
                    <div className="text-slate-300 leading-relaxed mt-0.5">
                      {t('vp.chatDesc')}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/15 flex items-center gap-2 text-[11px] text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-[#FB923C] shrink-0" />
              <span className="truncate">
                {tPlace('Addis Ababa', lang)} · {tPlace('Dire Dawa', lang)} ·{' '}
                {tPlace('Hawassa', lang)} · {tPlace('Bahir Dar', lang)}
              </span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="md:col-span-7 bg-white p-6 sm:p-8 flex flex-col justify-between max-h-[88vh] overflow-y-auto">
            <div className="space-y-5">
              {/* Top Mode Switcher & Desktop Close */}
              <div className="flex items-center justify-between gap-3">
                <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-lg w-full max-w-[280px]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setFormError(null);
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      authTab === 'login'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {t('auth.signIn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setFormError(null);
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      authTab === 'register'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {t('auth.createAccount')}
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as LanguageCode)}
                    aria-label={t('nav.language')}
                    className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-neutral-200 bg-white text-neutral-700 focus:outline-none focus:border-[#EA580C] cursor-pointer"
                  >
                    {languages.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.nativeName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close sign in dialog"
                    className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div>
                <h3 className="font-display text-xl font-bold text-neutral-900">
                  {authTab === 'login' ? t('auth.welcomeBack') : t('auth.createYourAccount')}
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  {authTab === 'login' ? t('auth.loginPrompt') : t('auth.registerPrompt')}
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {formError}
                </div>
              )}

              {authTab === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                      {t('auth.phoneOrEmail')}
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={isAm ? '0912345678 ወይም ኢሜይል' : '0912345678 or you@example.com'}
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] focus-visible:ring-2 focus-visible:ring-[#EA580C]/15 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-neutral-700">
                        {t('auth.password')}
                      </label>
                      <button
                        type="button"
                        disabled={resetBusy || busy}
                        onClick={handlePasswordReset}
                        className="text-[11px] font-medium text-[#C2410C] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {resetBusy ? f.sendingReset : f.forgotPassword}
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showLoginPwd ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-11 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] focus-visible:ring-2 focus-visible:ring-[#EA580C]/15 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        aria-label={showLoginPwd ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>{busy ? t('auth.signingIn') : t('auth.signIn')}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {t('auth.fullName')}
                      </label>
                      <input
                        type="text"
                        autoComplete="name"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder={isAm ? 'አበበ ከበደ' : 'Abebe Kebede'}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {f.regPhoneLabel}
                      </label>
                      <input
                        type="tel"
                        autoComplete="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder={ft.phonePlaceholder}
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {f.regEmailLabel}
                      </label>
                      <input
                        type="email"
                        autoComplete="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder={isAm ? 'ኢሜይል አድራሻ' : 'you@example.com'}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {t('auth.accountType')}
                      </label>
                      <select
                        value={regRole}
                        onChange={(e) =>
                          setRegRole(e.target.value as 'customer' | 'seller' | 'agent')
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C] transition-colors"
                      >
                        <option value="customer">{t('auth.typeCustomer')}</option>
                        <option value="agent">{t('auth.typeAgent')}</option>
                      </select>
                    </div>
                  </div>

                  <p className="text-[11px] text-neutral-500">
                    {regRole === 'agent'
                      ? isAm
                        ? 'የመላኪያ መልእክተኞች እሽጎችን ከሱቆች ተረክበው የገዢውን ባለ 6-ፊደል ኮድ ያረጋግጣሉ።'
                        : 'Fleet couriers pick up parcels from shops and confirm buyer 6-character codes.'
                      : isAm
                      ? 'ከማንኛውም ሱቅ ይግዙ እንዲሁም በሻጭ ማዕከል የራስዎን የተረጋገጠ ሱቅ ይክፈቱ።'
                      : 'Shop from any store and open your own verified shop anytime in Seller Hub.'}
                  </p>

                  {regRole === 'agent' && (
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {f.regZoneLabel}
                      </label>
                      <select
                        value={regRegion}
                        onChange={(e) => setRegRegion(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      >
                        {REGIONS.map((r) => (
                          <option key={r} value={r}>
                            {tPlace(r, lang)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {regRole === 'seller' && (
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {f.regPickupLabel}
                      </label>
                      <input
                        type="text"
                        value={regPickupAddress}
                        onChange={(e) => setRegPickupAddress(e.target.value)}
                        placeholder={f.regPickupLabel}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {f.regPasswordLabel}
                      </label>
                      <div className="relative">
                        <input
                          type={showRegPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPwd((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                          aria-label={showRegPwd ? 'Hide password' : 'Show password'}
                        >
                          {showRegPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                        {t('auth.confirmPassword')}
                      </label>
                      <input
                        type={showRegPwd ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>{busy ? t('auth.creatingAccount') : t('auth.createAccount')}</span>
                  </button>
                </form>
              )}
            </div>

            <div className="pt-5 mt-5 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
              <span>
                {authTab === 'login' ? t('auth.newUserPrompt') : t('auth.haveAccountPrompt')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAuthTab(authTab === 'login' ? 'register' : 'login');
                  setFormError(null);
                }}
                className="font-semibold text-[#C2410C] hover:underline cursor-pointer whitespace-nowrap"
              >
                {authTab === 'login' ? t('auth.createAnAccount') : t('auth.signInInstead')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {user.avatar_url && (
              <img
                src={user.avatar_url}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-neutral-200 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-neutral-900 truncate">
                {user.name}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                {`${
                  user.role === 'admin'
                    ? extra.account.roleAdmin
                    : user.role === 'agent'
                    ? extra.account.roleAgent
                    : extra.account.roleBuyerSeller
                } · ${
                  user.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
                    ? user.phone
                    : isAm
                    ? 'ስልክ ቁጥር አልተጨመረም'
                    : 'Phone not added yet'
                }${user.email ? ` · ${user.email}` : ''}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Control */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setUserTab('notifications');
                setFormError(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                userTab === 'notifications'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600'
              }`}
            >
              {t('auth.alertsTab', { count: notifications.filter((n) => !n.is_read).length })}
            </button>
            <button
              type="button"
              onClick={() => {
                setUserTab('profile');
                setFormError(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                userTab === 'profile' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('auth.profileTab')}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          {user && userTab === 'notifications' && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-neutral-500">
                  {isAm ? 'የቅርብ ጊዜ የመላኪያና የትዕዛዝ ማሳወቂያዎች' : 'Recent Dispatch & Order Alerts'}
                </span>
                <button
                  type="button"
                  onClick={handleReadAll}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  {t('auth.markAllRead')}
                </button>
              </div>
              {notifications.length === 0 ? (
                <div className="text-center py-12 text-neutral-500 text-sm">
                  <Bell className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
                  {t('auth.noNotifications')}
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left p-4 transition-colors hover:bg-neutral-50 cursor-pointer ${
                        n.is_read ? 'bg-white' : 'bg-[#FFF7ED]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-neutral-900">{n.title}</span>
                        <span className="font-mono text-[11px] text-neutral-400 shrink-0">
                          {formatDateTime(n.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{n.body}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {user && userTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Display Language Selector */}
              <div className="p-3.5 rounded-xl bg-white border border-neutral-200 space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  {t('auth.languagePref')}
                </label>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as LanguageCode)}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {languages.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {isAm ? opt.nativeName : `${opt.nativeName} (${opt.englishName})`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">{isAm ? 'የመለያ ደረጃ' : 'Account Role'}</span>
                  {roleBadge(user.role)}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">{isAm ? 'የተመዘገበ ስልክ' : 'Registered Phone'}</span>
                  <span className="font-mono font-semibold text-neutral-900">
                    {user.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
                      ? user.phone
                      : isAm
                      ? 'ገና አልተጨመረም'
                      : 'Not set yet'}
                  </span>
                </div>
                {(user.auth_provider === 'google' || user.auth_provider === 'firebase') && (
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">{isAm ? 'የመግቢያ ዘዴ' : 'Sign-In Method'}</span>
                    <span className="font-semibold text-[#C2410C]">
                      {user.auth_provider === 'google'
                        ? isAm
                          ? 'የጉግል መለያ'
                          : 'Google Account'
                        : isAm
                        ? 'የኢሜይል መለያ'
                        : 'Firebase Email'}
                    </span>
                  </div>
                )}
              </div>

              {/* Telegram Bot Alerts Card */}
              <div className="p-3.5 rounded-xl bg-white border border-neutral-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Bot className="w-4 h-4 text-[#C2410C] shrink-0" />
                    {isAm ? 'የቴሌግራም ቦት ማሳወቂያዎች' : 'Telegram Bot Alerts'}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      tgMe?.linked
                        ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                        : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                    }`}
                  >
                    {tgMe?.linked
                      ? tgMe.telegram_username
                        ? `@${tgMe.telegram_username}`
                        : isAm
                        ? 'ተገናኝቷል'
                        : 'Connected'
                      : isAm
                      ? 'አልተገናኘም'
                      : 'Not Linked'}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  {user.role === 'admin'
                    ? isAm
                      ? 'የትዕዛዝ፣ የክፍያ ደረሰኝ እና የመድረክ ጥሰት ማሳወቂያዎችን በቴሌግራም በቀጥታ ያግኙ።'
                      : 'Receive instant order, payment proof, and bypass alerts and run /pending or /verify directly on Telegram.'
                    : user.shop
                    ? isAm
                      ? 'የትዕዛዝ እና ባለ 6-ፊደል ኮድ ማሳወቂያዎችን እንዲሁም የሱቅዎን የአደራ ክፍያ መልዕክቶች በቴሌግራም ያግኙ።'
                      : 'Get instant order & 6-character code updates as a buyer, plus Escrow funding, inquiries & payout alerts for your shop.'
                    : isAm
                    ? 'የትዕዛዝ ማረጋገጫዎችን፣ የመልእክተኛ ጉዞ መረጃን እና ባለ 6-ፊደል መረከቢያ ኮድ በቴሌግራም ያግኙ።'
                    : 'Get instant order confirmations, courier en-route updates, and your 6-character handoff code on Telegram.'}
                </p>

                {tgMe?.linked ? (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={tgBusy}
                      onClick={() => void loadTelegramMe()}
                      className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer"
                    >
                      {isAm ? 'ሁኔታ አድስ' : 'Refresh Status'}
                    </button>
                    <button
                      type="button"
                      disabled={tgBusy}
                      onClick={handleUnlinkTelegram}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                    >
                      {tgBusy ? (isAm ? 'በማዘመን ላይ...' : 'Updating...') : isAm ? 'ቴሌግራምን አቋርጥ' : 'Disconnect Telegram'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={tgBusy}
                      onClick={handleGenerateTelegramLink}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#EA580C] bg-[#FFF7ED] text-[#C2410C] text-xs font-semibold hover:bg-[#FFF7ED] cursor-pointer disabled:opacity-50"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      {tgBusy ? (isAm ? 'ሊንክ በመፍጠር ላይ...' : 'Generating Link...') : isAm ? 'የቴሌግራም ቦት አገናኝ' : 'Connect Telegram Bot'}
                    </button>
                    {tgLink && (
                      <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 space-y-1.5 text-[11px]">
                        {tgLink.deep_link ? (
                          <a
                            href={tgLink.deep_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#C2410C] hover:underline"
                          >
                            {isAm ? `@${tgLink.bot_username} በቴሌግራም ክፈት` : `Open @${tgLink.bot_username} on Telegram`}{' '}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <div className="text-neutral-600">
                            {isAm ? 'የአይሶው ገበያ ቴሌግራም ቦትን ከፍተው ይህን ትዕዛዝ ይላኩ፦' : 'Open the iSaw market Telegram bot and send this command:'}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-neutral-200">
                          <code className="font-mono text-neutral-800 truncate">
                            /start {tgLink.token}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(`/start ${tgLink.token}`);
                              onToast('Copied Telegram /start command');
                            }}
                            className="text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
                            title="Copy command"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void loadTelegramMe()}
                          className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer"
                        >
                          I sent /start — Check Connection
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {user.role !== 'agent' && (
                user.shop ? (
                  <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {user.shop.logo_url ? (
                          <img
                            src={user.shop.logo_url}
                            alt={user.shop.shop_name}
                            className="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                            <Store className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-neutral-900 truncate">
                            {user.shop.shop_name}
                          </div>
                          <div className="text-[11px] text-neutral-600 truncate">
                            {tPlace(user.shop.city, lang)}
                            {user.shop.subcity_region ? ` · ${tPlace(user.shop.subcity_region, lang)}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          user.shop.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {tStatus(user.shop.status, lang)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('seller');
                        onClose();
                      }}
                      className="w-full py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                    >
                      {isAm ? 'የሻጭ ማዕከልን ክፈት እና ሱቅ አስተዳድር' : 'Open Seller Hub & Manage Shop'}
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                      <Store className="w-4 h-4 text-amber-700 shrink-0" />
                      {isAm ? 'በአይሶው ገበያ መሸጥ ይፈልጋሉ?' : 'Want to sell on iSaw market?'}
                    </div>
                    <p className="text-[11px] text-neutral-600 leading-relaxed">
                      {isAm
                        ? 'በዚሁ መለያ የራስዎን የተረጋገጠ ሱቅ ይክፈቱ። እንደ ገዢ እየተገበያዩ ምርቶችን ለመላኪያ ያዘጋጁ።'
                        : 'Open your own verified shop using this same account. Keep shopping as a buyer while listing products for fleet pickup.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('seller');
                        onClose();
                      }}
                      className="w-full py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                    >
                      {isAm ? 'ሱቅዎን ይፍጠሩ' : 'Create Your Shop'}
                    </button>
                  </div>
                )
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.profFullNameLabel}
                </label>
                <input
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.profMobileLabel}
                </label>
                <input
                  type="tel"
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  placeholder="0912345678"
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.profEmailLabel}
                </label>
                <input
                  type="email"
                  value={profEmail}
                  onChange={(e) => setProfEmail(e.target.value)}
                  placeholder={isAm ? 'ኢሜይል አድራሻ' : 'you@example.com'}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              {user.role === 'agent' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {f.profZoneLabel}
                  </label>
                  <select
                    value={profRegion}
                    onChange={(e) => setProfRegion(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {tPlace(r, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(user.role === 'seller' || user.role === 'admin') && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {f.profPickupLabel}
                  </label>
                  <input
                    type="text"
                    value={profPickupAddress}
                    onChange={(e) => setProfPickupAddress(e.target.value)}
                    placeholder={f.profPickupLabel}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              )}

              <div className="pt-3 border-t border-neutral-200 space-y-3">
                <div className="text-xs font-semibold text-neutral-700">
                  {f.changePasswordHeader}
                </div>
                <input
                  type="password"
                  value={curPassword}
                  onChange={(e) => setCurPassword(e.target.value)}
                  placeholder={f.curPasswordPlaceholder}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={f.newPasswordPlaceholder}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? t('auth.saving') : t('auth.saveChanges')}
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        {user && (
          <div className="p-4 border-t border-neutral-200 bg-neutral-50">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t('auth.signOut')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
