import { Bot, ExternalLink, ShieldCheck, Truck, Store, Phone, Send } from 'lucide-react';
import type { User } from '../types';
import type { AppView } from './Navbar';
import { useI18n } from '../lib/i18n';

interface FooterProps {
  user: User | null;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onOpenAssistant: () => void;
}

const SOCIAL_LINKS = [
  {
    name: 'TikTok',
    handle: '@isawmarket',
    href: 'https://www.tiktok.com/@isawmarket',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2 6.34 6.34 0 0 0 9.49 21.54a6.34 6.34 0 0 0 6.34-6.34V8.76a8.18 8.18 0 0 0 4.76 1.52V6.84a4.8 4.8 0 0 1-1-.15z" />
      </svg>
    ),
  },
  {
    name: 'Telegram',
    handle: '@isawmarket',
    href: 'https://t.me/isawmarket',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M21.94 4.66a1.15 1.15 0 0 0-1.22-.2L2.84 11.41a1.1 1.1 0 0 0 .06 2.07l4.46 1.46 1.72 5.36a.95.95 0 0 0 1.58.4l2.48-2.46 4.73 3.48a1.15 1.15 0 0 0 1.8-.7l2.53-15.17a1.14 1.14 0 0 0-.26-1.19zm-4.18 3.69-7.69 6.91a.6.6 0 0 0-.19.37l-.3 2.54-1.08-3.41 9.01-6.77c.2-.15.44.11.25.36z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    handle: 'isawmarket',
    href: 'https://www.facebook.com/isawmarket',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M13.5 21v-7.6h2.55l.38-2.96H13.5V8.55c0-.86.24-1.44 1.47-1.44h1.57V4.46c-.27-.04-1.21-.12-2.3-.12-2.28 0-3.84 1.39-3.84 3.94v2.16H7.82v2.96h2.58V21h3.1z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    handle: '@isawmarket',
    href: 'https://www.instagram.com/isawmarket',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    name: 'Twitter',
    handle: '@isawmarket',
    href: 'https://x.com/isawmarket',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
];

export function Footer({
  user,
  onNavigate,
  onOpenCart,
  onOpenAccount,
  onOpenAssistant,
}: FooterProps) {
  const { t } = useI18n();

  const goTop = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-neutral-200 bg-white mt-14">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Brand Identity + Official Social Channels */}
          <div className="lg:col-span-4 space-y-4">
            <div>
              <button
                type="button"
                onClick={() => goTop('shop')}
                className="font-display text-xl font-bold tracking-tight text-[#0F172A] cursor-pointer"
              >
                iSaw <span className="text-[#EA580C]">market</span>
              </button>
              <p className="text-xs font-medium text-slate-500 mt-1">
                {t('footer.tagline')}
              </p>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
              Verified Ethiopian wholesale and retail commerce with escrow protection, Request for Quotation (RFQ) sourcing, and doorstep fleet delivery across Addis Ababa and regional hubs.
            </p>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Follow @isawmarket
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {SOCIAL_LINKS.map((item) => (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${item.name} (${item.handle})`}
                    title={`${item.name} · ${item.handle}`}
                    className="w-10 h-10 rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#EA580C] hover:bg-[#FFF7ED] hover:text-[#C2410C] transition-colors inline-flex items-center justify-center"
                  >
                    {item.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Column 2: Marketplace Navigation */}
          <div className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
              Marketplace
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => goTop('shop')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.marketplace')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('services')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.services')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('misa150')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.misa150')} (Foods)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('delalaw')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.delalaw')} (Broker)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('delalaw')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.delalaw')} (Broker)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('track')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.track')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goTop('seller')}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.seller')}
                </button>
              </li>
              {(user?.role === 'agent' || user?.role === 'admin') && (
                <li>
                  <button
                    type="button"
                    onClick={() => goTop('agent')}
                    className="hover:text-[#C2410C] transition-colors cursor-pointer"
                  >
                    {t('nav.agent')}
                  </button>
                </li>
              )}
              {user?.role === 'admin' && (
                <li>
                  <button
                    type="button"
                    onClick={() => goTop('admin')}
                    className="hover:text-[#C2410C] transition-colors cursor-pointer"
                  >
                    {t('nav.admin')}
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('nav.bag')}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Trade Assurance & Logistics */}
          <div className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
              Trade Assurance &amp; Delivery
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                <span>Telebirr, CBE &amp; Cash on Delivery escrow protection</span>
              </li>
              <li className="flex items-start gap-2">
                <Truck className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                <span>11 Addis Ababa subcities &amp; 8 regional freight hubs</span>
              </li>
              <li className="flex items-start gap-2">
                <Store className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                <span>Verified supplier storefronts &amp; 6-code handoff verification</span>
              </li>
            </ul>
          </div>

          {/* Column 4: Support & Channels */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
              Support
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {user ? 'Account & Alerts' : t('nav.signIn')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  className="hover:text-[#C2410C] transition-colors cursor-pointer"
                >
                  {t('assistant.askButton')}
                </button>
              </li>
              <li>
                <a
                  href="tel:0949497301"
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0F172A] hover:text-[#C2410C] whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                  <span>0949497301</span>
                </a>
              </li>
              <li>
                <a
                  href="https://t.me/+5ac4KFKKo_xlZDI8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#C2410C] hover:underline whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Telegram (More Detail)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href="https://t.me/isawmarket_bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#C2410C] hover:underline whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>@isawmarket_bot</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Official Handle Bar */}
        <div className="mt-8 pt-6 border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
          <div>
            © {new Date().getFullYear()} <span className="font-semibold text-neutral-800">iSaw market</span> · Developed by <span className="font-semibold text-neutral-800">iSaw Tech</span> · Addis Ababa, Ethiopia
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
            <span>TikTok · Telegram · Facebook · Instagram · X:</span>
            <span className="font-mono font-semibold text-neutral-800">@isawmarket</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
