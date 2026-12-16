import { ShoppingBag, Bell, User as UserIcon, Globe } from 'lucide-react';
import type { User } from '../types';
import { useI18n, type LanguageCode, type TranslationKey } from '../lib/i18n';

export type AppView = 'shop' | 'track' | 'seller' | 'agent' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  cartCount: number;
  unreadNotifications: number;
  onOpenCart: () => void;
  onOpenAccount: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; labelKey: TranslationKey }> = [
  { id: 'shop', labelKey: 'nav.marketplace' },
  { id: 'track', labelKey: 'nav.track' },
  { id: 'seller', labelKey: 'nav.seller' },
  { id: 'agent', labelKey: 'nav.agent' },
  { id: 'admin', labelKey: 'nav.admin' },
];

export function Navbar({
  activeView,
  onNavigate,
  user,
  cartCount,
  unreadNotifications,
  onOpenCart,
  onOpenAccount,
}: NavbarProps) {
  const { lang, setLang, t, languages } = useI18n();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="font-display text-xl font-bold tracking-tight text-[#0A6640] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A6640]"
        >
          iSaw market
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0A6640] font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {t(item.labelKey)}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-[#0A6640]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Bag + Account Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="relative inline-flex items-center shrink-0">
            <Globe
              className="w-3.5 h-3.5 text-[#0A6640] absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              aria-label={t('nav.language')}
              title={t('nav.language')}
              className="pl-7 pr-2 sm:pr-2.5 py-2 min-h-[38px] rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:border-[#0A6640] focus:outline-none focus:border-[#0A6640] cursor-pointer max-w-[116px] sm:max-w-[140px]"
            >
              {languages.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-neutral-800 hover:border-[#0A6640] hover:text-[#0A6640] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t('nav.bag')}</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#0A6640]">
              ({cartCount})
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-lg bg-[#0A6640] text-white text-sm font-medium hover:bg-[#085233] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {unreadNotifications > 0 ? (
              <Bell className="w-4 h-4 shrink-0" />
            ) : (
              <UserIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="max-w-[100px] sm:max-w-[120px] truncate">
              {user ? user.name.split(' ')[0] : t('nav.signIn')}
            </span>
            {unreadNotifications > 0 && (
              <span className="font-mono text-xs tabular-nums bg-white/20 px-1.5 py-0.5 rounded">
                {unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Compact Mobile Navigation Row */}
      <div className="md:hidden border-t border-neutral-100 px-3 py-1 flex items-center gap-1 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#E6F4EE] text-[#0A6640] font-semibold'
                  : 'text-neutral-600'
              }`}
            >
              {t(item.labelKey)}
            </button>
          );
        })}
      </div>
    </header>
  );
}
