import { useMemo, useState } from 'react';
import {
  Search,
  X,
  Globe,
  Wrench,
  FileCheck2,
  Building2,
  GraduationCap,
  Info,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Send,
  Phone,
  Upload,
  FileText,
  Trash2,
  RotateCcw,
  MapPin,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '../types';
import { apiFetch } from '../lib/api';
import { useFormTranslations } from '../lib/formTranslations';
import { useI18n } from '../lib/i18n';
import { useExtraTranslations } from '../lib/amharicHelpers';

const SERVICE_TELEGRAM_URL = 'https://t.me/+5ac4KFKKo_xlZDI8';
const SERVICE_PHONE_DISPLAY = '0949497301';
const SERVICE_PHONE_E164 = '251949497301';

type ServiceCategoryId =
  | 'All'
  | 'Web & Maintenance'
  | 'Online Applications'
  | 'Licensing & IDs'
  | 'Certificates & Documents';

type PreferredMode = 'Online via Telegram/WhatsApp' | 'In-Person Visit';

const SENDING_METHODS = [
  'Upload Digital Files (PDF/JPG/PNG/DOCX)',
  'Share via Telegram / WhatsApp / Email',
  'Enter Text Details Only',
] as const;

const RECEIVING_METHODS = [
  'Live Website Link / Preview',
  'Digital Files (PDF/ZIP/Images)',
  'Application / Submission Confirmation & Reference Info',
  'Status Update via Phone / Telegram / WhatsApp',
] as const;

type SendingMethod = (typeof SENDING_METHODS)[number];
type ReceivingMethod = (typeof RECEIVING_METHODS)[number];

interface ServiceItem {
  id: string;
  orderNum: string;
  category: Exclude<ServiceCategoryId, 'All'>;
  title: string;
  amharicSubtitle?: string;
  summary: string;
  aboutText: string;
  deliveryNote: string;
  supportsOnsiteVisit?: boolean;
  requiredFromCustomer: string[];
  recommendedSending: SendingMethod[];
  recommendedReceiving: ReceivingMethod[];
  defaultSending: SendingMethod;
  defaultReceiving: ReceivingMethod;
  icon: LucideIcon;
  keywords: string[];
}

interface SubmittedRequest {
  id: number;
  reference_code: string;
  service_name: string;
  preferred_mode: PreferredMode;
  sending_method: string;
  receiving_method: string;
  attached_files?: string[];
  full_name: string;
  phone: string;
}

interface ServicesViewProps {
  user: User | null;
  onToast?: (message: string, type?: 'ok' | 'err') => void;
}

const CATEGORY_TABS: ServiceCategoryId[] = [
  'All',
  'Licensing & IDs',
  'Web & Maintenance',
  'Online Applications',
  'Certificates & Documents',
];

const SERVICES_CATALOG: ServiceItem[] = [
  {
    id: 'licensing-registration-passport',
    orderNum: '01',
    category: 'Licensing & IDs',
    title: 'Business Licensing, Registration & Passport Services',
    amharicSubtitle: 'ንግድ ፈቃድ ማውጣት · ምዝገባ · ፓስፖርት እና ተዛማጅ አገልግሎቶች',
    summary:
      'Guidance and online filing/registration support for business licenses (ንግድ ፈቃድ), registrations (ምዝገባ), passports (ፓስፖርት), and related official services.',
    aboutText:
      'Helps organize required details, complete online portal applications, and follow submission steps accurately.',
    deliveryNote: 'Online or In-Person',
    requiredFromCustomer: [
      'Valid ID (Kebele / Fayda ID) and personal/business details',
      'Proposed trade name, activity category, capital & location details (for ንግድ ፈቃድ / ምዝገባ)',
      'Birth/personal info and photo/document scans (for ፓስፖርት)',
      'Active phone/email for OTPs or confirmations',
    ],
    recommendedSending: [
      'Upload Digital Files (PDF/JPG/PNG/DOCX)',
      'Share via Telegram / WhatsApp / Email',
    ],
    recommendedReceiving: [
      'Application / Submission Confirmation & Reference Info',
      'Status Update via Phone / Telegram / WhatsApp',
      'Digital Files (PDF/ZIP/Images)',
    ],
    defaultSending: 'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    defaultReceiving: 'Application / Submission Confirmation & Reference Info',
    icon: Building2,
    keywords: [
      'business license',
      'registration',
      'passport',
      'fayda',
      'kebele',
      'tin',
      'ንግድ ፈቃድ',
      'ምዝገባ',
      'ፓስፖርት',
    ],
  },
  {
    id: 'maintenance-support',
    orderNum: '02',
    category: 'Web & Maintenance',
    title: 'Mobile & PC Maintenance (Hardware & Software)',
    amharicSubtitle: 'የሞባይል እና ኮምፒውተር ጥገና (ሃርድዌር እና ሶፍትዌር)',
    summary:
      'Hardware & software diagnostics, screen/battery/charging & OS/driver repair for mobile phones and PCs, plus website fixes — remotely or on-site.',
    aboutText:
      'Fixes mobile phones and desktop/laptop PCs (both hardware repairs and software troubleshooting, OS reinstall, virus removal, and data backup) as well as ongoing website updates. When hands-on maintenance is needed, our technician can visit your home, shop, or office.',
    deliveryNote: 'Remote or On-Site Visit (We Come to You)',
    supportsOnsiteVisit: true,
    requiredFromCustomer: [
      'Phone/PC model or website URL and issue description (Hardware or Software)',
      'Whether you prefer remote support or an on-site/in-person technician visit',
      'Relevant access details (shared securely) or physical location if on-site',
      'Backup or file copies if available',
    ],
    recommendedSending: [
      'Enter Text Details Only',
      'Share via Telegram / WhatsApp / Email',
      'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    ],
    recommendedReceiving: [
      'Status Update via Phone / Telegram / WhatsApp',
      'Live Website Link / Preview',
      'Digital Files (PDF/ZIP/Images)',
    ],
    defaultSending: 'Enter Text Details Only',
    defaultReceiving: 'Status Update via Phone / Telegram / WhatsApp',
    icon: Wrench,
    keywords: [
      'mobile',
      'phone',
      'pc',
      'computer',
      'laptop',
      'hardware',
      'software',
      'hw',
      'sw',
      'maintenance',
      'repair',
      'bug fix',
      'backup',
      'website update',
      'in person',
      'on-site',
    ],
  },
  {
    id: 'online-applications',
    orderNum: '03',
    category: 'Online Applications',
    title: 'Online Applications (Job, Scholarship, DV & Others)',
    summary:
      'End-to-end digital form filling and submission support for jobs, scholarships, DV lottery, and other online portals.',
    aboutText:
      'Prepares and submits online applications accurately according to portal rules and deadlines.',
    deliveryNote: 'Online or In-Person',
    requiredFromCustomer: [
      'Valid ID or passport details',
      'Education and work history',
      'CV/resume and transcripts/certificates (for jobs & scholarships)',
      'Compliant digital photo and personal/family/marital details (for DV)',
      'Active email/phone access and target program/portal links',
    ],
    recommendedSending: [
      'Upload Digital Files (PDF/JPG/PNG/DOCX)',
      'Share via Telegram / WhatsApp / Email',
    ],
    recommendedReceiving: [
      'Application / Submission Confirmation & Reference Info',
      'Digital Files (PDF/ZIP/Images)',
      'Status Update via Phone / Telegram / WhatsApp',
    ],
    defaultSending: 'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    defaultReceiving: 'Application / Submission Confirmation & Reference Info',
    icon: FileCheck2,
    keywords: [
      'job',
      'scholarship',
      'dv',
      'dv lottery',
      'university',
      'application',
      'cv',
      'portal',
      'sop',
    ],
  },
  {
    id: 'website-development',
    orderNum: '04',
    category: 'Web & Maintenance',
    title: 'Website Development (Basic, Portfolio & Premium)',
    summary:
      'Personal portfolios, business websites (Basic), and full dynamic platforms with booking, ordering, or admin dashboards (Premium).',
    aboutText:
      'Builds responsive websites tailored to client goals, including domain/hosting guidance and launch setup.',
    deliveryNote: 'Online or In-Person',
    requiredFromCustomer: [
      'Business or personal name and target audience',
      'Desired pages/features (Portfolio vs. Basic vs. Premium)',
      'Brand logo, preferred colors, and photos',
      'Text content or rough notes, plus reference links',
    ],
    recommendedSending: [
      'Upload Digital Files (PDF/JPG/PNG/DOCX)',
      'Share via Telegram / WhatsApp / Email',
      'Enter Text Details Only',
    ],
    recommendedReceiving: [
      'Live Website Link / Preview',
      'Digital Files (PDF/ZIP/Images)',
      'Status Update via Phone / Telegram / WhatsApp',
    ],
    defaultSending: 'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    defaultReceiving: 'Live Website Link / Preview',
    icon: Globe,
    keywords: [
      'website',
      'portfolio',
      'basic',
      'premium',
      'ecommerce',
      'booking',
      'admin dashboard',
      'domain',
      'hosting',
    ],
  },
  {
    id: 'lost-damaged-certificate',
    orderNum: '05',
    category: 'Certificates & Documents',
    title: 'Lost or Damaged Certificate Replacement',
    amharicSubtitle: 'የጠፋ ወይም የተበላሸ የትምህርት ማስረጃ ማውጣት',
    summary:
      'Online application and process guidance for replacing lost or damaged national exam certificates, school documents, or credentials.',
    aboutText:
      'Assists with preparing required files, submitting online replacement requests (such as EAES/registrar workflows), and tracking status.',
    deliveryNote: 'Online or In-Person',
    requiredFromCustomer: [
      'Valid ID scan and recent 3×4 digital photo',
      'Exam year, grade, registration number, or school/institution details',
      'Scan/photo of damaged certificate (if available) or police/legal loss evidence (if lost)',
      'Active contact details',
    ],
    recommendedSending: [
      'Upload Digital Files (PDF/JPG/PNG/DOCX)',
      'Share via Telegram / WhatsApp / Email',
    ],
    recommendedReceiving: [
      'Application / Submission Confirmation & Reference Info',
      'Status Update via Phone / Telegram / WhatsApp',
      'Digital Files (PDF/ZIP/Images)',
    ],
    defaultSending: 'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    defaultReceiving: 'Application / Submission Confirmation & Reference Info',
    icon: GraduationCap,
    keywords: [
      'certificate',
      'lost',
      'damaged',
      'eaes',
      'transcript',
      'grade 12',
      'grade 10',
      'የትምህርት ማስረጃ',
      'የጠፋ',
      'የተበላሸ',
    ],
  },
];

export function ServicesView({ user, onToast }: ServicesViewProps) {
  const { lang } = useI18n();
  const ft = useFormTranslations();
  const extra = useExtraTranslations();
  const s = ft.services;
  const svcExtra = extra.services;
  const [activeCategory, setActiveCategory] = useState<ServiceCategoryId>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const categoryLabelMap: Record<ServiceCategoryId, string> = {
    All: s.catAll,
    'Web & Maintenance': s.catWeb,
    'Online Applications': s.catApps,
    'Licensing & IDs': s.catLicensing,
    'Certificates & Documents': s.catCertificates,
  };

  const sendingLabelMap: Record<SendingMethod, string> = {
    'Upload Digital Files (PDF/JPG/PNG/DOCX)': s.sendOptUpload,
    'Share via Telegram / WhatsApp / Email': s.sendOptChat,
    'Enter Text Details Only': s.sendOptText,
  };

  const receivingLabelMap: Record<ReceivingMethod, string> = {
    'Live Website Link / Preview': s.recvOptLiveLink,
    'Digital Files (PDF/ZIP/Images)': s.recvOptFiles,
    'Application / Submission Confirmation & Reference Info': s.recvOptConfirm,
    'Status Update via Phone / Telegram / WhatsApp': s.recvOptStatus,
  };

  const getServiceDisplay = (item: ServiceItem) => {
    const loc = svcExtra.catalog[item.id as keyof typeof svcExtra.catalog];
    return {
      category: loc?.category || categoryLabelMap[item.category],
      title: loc?.title || item.title,
      subtitle: lang === 'am' ? undefined : item.amharicSubtitle,
      summary: loc?.summary || item.summary,
      aboutText: loc?.aboutText || item.aboutText,
      deliveryNote: loc?.deliveryNote || item.deliveryNote,
      requiredFromCustomer: loc?.requiredFromCustomer || item.requiredFromCustomer,
    };
  };

  // Popup modals: About Service detail popup vs Request Service modal
  const [aboutModalService, setAboutModalService] = useState<ServiceItem | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  // Request Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredMode, setPreferredMode] = useState<PreferredMode>('Online via Telegram/WhatsApp');
  const [visitLocation, setVisitLocation] = useState('');
  const [sendingMethod, setSendingMethod] = useState<SendingMethod>(
    'Upload Digital Files (PDF/JPG/PNG/DOCX)'
  );
  const [receivingMethod, setReceivingMethod] = useState<ReceivingMethod>(
    'Application / Submission Confirmation & Reference Info'
  );
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<SubmittedRequest | null>(null);
  const [recentRequests, setRecentRequests] = useState<SubmittedRequest[]>([]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SERVICES_CATALOG.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (!q) return true;
      const loc = svcExtra.catalog[item.id as keyof typeof svcExtra.catalog];
      return (
        item.title.toLowerCase().includes(q) ||
        (loc?.title || '').toLowerCase().includes(q) ||
        (item.amharicSubtitle || '').toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (loc?.summary || '').toLowerCase().includes(q) ||
        item.aboutText.toLowerCase().includes(q) ||
        (loc?.aboutText || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (loc?.category || '').toLowerCase().includes(q) ||
        item.requiredFromCustomer.some((reqLine) => reqLine.toLowerCase().includes(q)) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery, svcExtra]);

  const openRequestModal = (service: ServiceItem) => {
    setAboutModalService(null);
    setSelectedService(service);
    setFullName(user?.name || '');
    const cleanUserPhone =
      user?.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
        ? user.phone
        : '';
    setPhone(cleanUserPhone);
    setPreferredMode(
      service.supportsOnsiteVisit ? 'In-Person Visit' : 'Online via Telegram/WhatsApp'
    );
    setVisitLocation('');
    setSendingMethod(service.defaultSending);
    setReceivingMethod(service.defaultReceiving);
    setAttachedFiles([]);
    setDetails('');
    setSubmitError(null);
    setSubmittedConfirmation(null);
  };

  const closeRequestModal = () => {
    setSelectedService(null);
    setAttachedFiles([]);
    setSubmitError(null);
    setSubmittedConfirmation(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAttachedFiles((prev) => [...prev, ...files].slice(0, 5));
    e.target.value = '';
  };

  const removeAttachedFile = (idx: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildCombinedDetails = () => {
    const parts: string[] = [];
    if (preferredMode === 'In-Person Visit' && visitLocation.trim()) {
      parts.push(`Location / Visit Address: ${visitLocation.trim()}`);
    }
    if (details.trim()) {
      parts.push(details.trim());
    }
    return parts.join('\n');
  };

  const buildQuickChatText = () => {
    const serviceLabel = selectedService
      ? selectedService.amharicSubtitle
        ? `${selectedService.title} (${selectedService.amharicSubtitle})`
        : selectedService.title
      : 'ISAW Market Service';
    const combinedDetails = buildCombinedDetails();
    const lines = [
      `Hello ISAW Market Services, I would like to request: ${serviceLabel}.`,
      fullName.trim() ? `Name: ${fullName.trim()}` : '',
      phone.trim() ? `Phone: ${phone.trim()}` : '',
      `Preferred Mode: ${preferredMode}`,
      `Send Files/Details: ${sendingMethod}`,
      `Receive Output: ${receivingMethod}`,
      combinedDetails ? `Details: ${combinedDetails}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const disp = getServiceDisplay(selectedService);
      const serviceName = disp.subtitle
        ? `${disp.title} (${disp.subtitle})`
        : disp.title;
      const combinedDetails = buildCombinedDetails();

      let res: SubmittedRequest;
      if (attachedFiles.length > 0) {
        const fd = new FormData();
        fd.append('service_id', selectedService.id);
        fd.append('service_name', serviceName);
        fd.append('service_category', selectedService.category);
        fd.append('full_name', fullName.trim());
        fd.append('phone', phone.trim());
        fd.append('preferred_mode', preferredMode);
        fd.append('sending_method', sendingMethod);
        fd.append('receiving_method', receivingMethod);
        fd.append('details', combinedDetails);
        attachedFiles.forEach((f) => fd.append('files', f));
        res = await apiFetch<SubmittedRequest>('/api/service-requests', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await apiFetch<SubmittedRequest>('/api/service-requests', {
          method: 'POST',
          body: JSON.stringify({
            service_id: selectedService.id,
            service_name: serviceName,
            service_category: selectedService.category,
            full_name: fullName.trim(),
            phone: phone.trim(),
            preferred_mode: preferredMode,
            sending_method: sendingMethod,
            receiving_method: receivingMethod,
            details: combinedDetails,
          }),
        });
      }

      setSubmittedConfirmation(res);
      setRecentRequests((prev) => [res, ...prev.slice(0, 3)]);
      onToast?.(`${svcExtra.toastReceived} (${res.reference_code})`, 'ok');
    } catch (err) {
      setSubmitError((err as Error).message || svcExtra.toastReceived);
    } finally {
      setSubmitting(false);
    }
  };

  const hasFilters = activeCategory !== 'All' || searchQuery.trim().length > 0;

  return (
    <div className="bg-[#F8FAFC] min-h-[75vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Section */}
        <section
          aria-label="ISAW Market Services Directory"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
                <span>{s.eyebrow}</span>
              </div>
              <h1
                className="font-display text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {s.heroTitle}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {s.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 shrink-0">
              <a
                href={`tel:${SERVICE_PHONE_DISPLAY}`}
                className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1E293B] hover:text-[#F2542D] transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-[#F2542D]" />
                <span>{SERVICE_PHONE_DISPLAY}</span>
              </a>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <a
                href={SERVICE_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#F2542D] hover:underline whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{ft.telegram}</span>
              </a>
            </div>
          </div>

          {/* Instant Search + Category Filter Bar */}
          <div className="pt-4 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={s.searchPlaceholder}
                aria-label={s.searchPlaceholder}
                className="w-full pl-10 pr-9 py-2.5 min-h-[42px] text-sm rounded-lg border border-slate-200 bg-[#F8FAFC] text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#F2542D] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear service search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Filter services by category"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full shrink-0"
            >
              {CATEGORY_TABS.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-2 min-h-[36px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#F2542D] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#1E293B]'
                    }`}
                  >
                    {categoryLabelMap[cat]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Session Submission Confirmation Strip */}
        {recentRequests.length > 0 && (
          <section
            aria-label={svcExtra.toastReceived}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
              <span>
                {svcExtra.requestPrefix}{' '}
                <strong className="font-mono text-[#1E293B]">
                  {recentRequests[0].reference_code}
                </strong>{' '}
                {svcExtra.forService} <strong>{recentRequests[0].service_name}</strong> (
                {recentRequests[0].preferred_mode === 'Online via Telegram/WhatsApp'
                  ? s.modeOnline
                  : s.modeInPerson}
                ).
              </span>
            </div>
            <a
              href={SERVICE_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2542D] hover:underline whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {svcExtra.telegramMoreDetail}
            </a>
          </section>
        )}

        {/* Hovering Service Cards Grid (Exact Order) */}
        {filteredServices.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-xl py-16 px-4 text-center space-y-3">
            <Search className="w-9 h-9 text-slate-300 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#1E293B]">
              {s.noResultsTitle}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {s.noResultsSub}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {s.resetFiltersBtn}
              </button>
            )}
          </section>
        ) : (
          <section
            aria-label="Available Services"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredServices.map((service) => {
              const Icon = service.icon;
              const disp = getServiceDisplay(service);
              return (
                <article
                  key={service.id}
                  className="group bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-[#F2542D]/50"
                >
                  <div className="space-y-3">
                    {/* Top Icon & Unboxed Metadata */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#FFF1EE] text-[#F2542D] flex items-center justify-center shrink-0 transition-colors group-hover:bg-[#F2542D] group-hover:text-white">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="text-[11px] text-slate-500 text-right leading-snug">
                        <span className="font-mono font-semibold text-[#1E293B]">
                          {service.orderNum}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{categoryLabelMap[service.category]}</span>
                      </div>
                    </div>

                    {/* Title & Optional Subtitle */}
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-[#1E293B] leading-snug group-hover:text-[#F2542D] transition-colors">
                        {disp.title}
                      </h2>
                      {disp.subtitle && (
                        <p className="text-xs font-medium text-slate-600 leading-snug">
                          {disp.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Concise Summary */}
                    <p className="text-xs text-slate-600 leading-relaxed">{disp.summary}</p>

                    {/* Delivery & Sending/Receiving Quiet Line */}
                    <div className="pt-1 space-y-1 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1.5">
                        {service.supportsOnsiteVisit && (
                          <MapPin className="w-3 h-3 text-[#F2542D] shrink-0" />
                        )}
                        <span
                          className={
                            service.supportsOnsiteVisit
                              ? 'font-semibold text-[#1E293B]'
                              : 'font-medium text-slate-600'
                          }
                        >
                          {disp.deliveryNote}
                        </span>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-700">{receivingLabelMap[service.defaultReceiving]}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer: About Service Popup + Request Service Popup */}
                  <div className="pt-3.5 border-t border-slate-100 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAboutModalService(service)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:border-[#1E293B] text-[#1E293B] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>{s.aboutServiceBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openRequestModal(service)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{s.requestServiceBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Detail Popup Modal: "About Service" */}
      {aboutModalService && (() => {
        const aboutDisplay = getServiceDisplay(aboutModalService);
        return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-service-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAboutModalService(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            {/* Popup Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-semibold text-[#1E293B]">
                    {aboutModalService.orderNum}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabelMap[aboutModalService.category]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F2542D] font-semibold">
                    {aboutDisplay.deliveryNote}
                  </span>
                </div>
                <h2
                  id="about-service-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-[#1E293B] mt-1 leading-snug"
                >
                  {aboutDisplay.title}
                </h2>
                {aboutDisplay.subtitle && (
                  <p className="text-xs font-medium text-slate-600 mt-0.5">
                    {aboutDisplay.subtitle}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAboutModalService(null)}
                aria-label={s.closeBtn}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Popup Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#1E293B] uppercase tracking-wider">
                  {svcExtra.aboutThisService}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                  {aboutDisplay.aboutText}
                </p>
                {aboutModalService.supportsOnsiteVisit && (
                  <div className="mt-3 p-3 rounded-xl bg-[#FFF1EE] border border-[#F2542D]/25 text-xs text-[#1E293B] flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#F2542D] shrink-0 mt-0.5" />
                    <span>
                      <strong>{svcExtra.onsiteSupportStrong}</strong> {svcExtra.onsiteSupportBody}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#1E293B] uppercase tracking-wider">
                  {svcExtra.requiredFromCustomer}
                </h3>
                <ul className="mt-2 space-y-2 text-xs sm:text-sm text-slate-700">
                  {aboutDisplay.requiredFromCustomer.map((reqItem) => (
                    <li key={reqItem} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                      <span>{reqItem}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <h4 className="text-xs font-semibold text-[#1E293B]">
                    {svcExtra.howSend}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {aboutModalService.recommendedSending.map((method) => (
                      <li key={method} className="flex items-start gap-2">
                        <span className="text-[#F2542D] font-bold">•</span>
                        <span>{sendingLabelMap[method]}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <h4 className="text-xs font-semibold text-[#1E293B]">
                    {svcExtra.howReceive}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {aboutModalService.recommendedReceiving.map((method) => (
                      <li key={method} className="flex items-start gap-2">
                        <span className="text-[#059669] font-bold">•</span>
                        <span>{receivingLabelMap[method]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Popup Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <a
                  href={`tel:${SERVICE_PHONE_DISPLAY}`}
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1E293B] hover:text-[#F2542D]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#F2542D]" />
                  <span>{SERVICE_PHONE_DISPLAY}</span>
                </a>
                <a
                  href={SERVICE_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#F2542D] hover:underline"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{svcExtra.telegramMoreDetail}</span>
                </a>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAboutModalService(null)}
                  className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                >
                  {s.closeBtn}
                </button>
                <button
                  type="button"
                  onClick={() => openRequestModal(aboutModalService)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{s.requestServiceBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Detail Popup Modal: "Request Service" */}
      {selectedService && (() => {
        const selectedDisplay = getServiceDisplay(selectedService);
        return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-service-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeRequestModal();
          }}
        >
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="font-mono font-semibold text-[#1E293B]">
                    {selectedService.orderNum}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabelMap[selectedService.category]}</span>
                </div>
                <h2
                  id="request-service-modal-title"
                  className="font-display text-lg font-bold text-[#1E293B] mt-0.5 leading-snug"
                >
                  {s.modalTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeRequestModal}
                aria-label={s.closeBtn}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Pre-filled Selected Service & Checklist Reminder */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      {svcExtra.selectedService}
                    </div>
                    <div className="font-display text-sm font-bold text-[#1E293B]">
                      {selectedDisplay.title}
                    </div>
                    {selectedDisplay.subtitle && (
                      <div className="text-xs text-slate-600 mt-0.5">
                        {selectedDisplay.subtitle}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const srv = selectedService;
                      closeRequestModal();
                      setAboutModalService(srv);
                    }}
                    className="text-[11px] font-semibold text-[#F2542D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {svcExtra.viewAboutService}
                  </button>
                </div>

                {selectedService.supportsOnsiteVisit && (
                  <p className="text-[11px] text-[#1E293B] bg-[#FFF1EE] border border-[#F2542D]/20 rounded-lg px-2.5 py-1.5">
                    {svcExtra.onsiteTipBefore} <strong>{svcExtra.onsiteTipStrong}</strong>{' '}
                    {svcExtra.onsiteTipAfter}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-semibold text-[#1E293B] mb-1">
                    {svcExtra.checklistToPrepare}
                  </div>
                  <ul className="space-y-0.5 text-[11px] text-slate-600">
                    {selectedDisplay.requiredFromCustomer.map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <span className="text-[#F2542D] font-bold">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {submittedConfirmation ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                      <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                      <span>{s.submittedTitle}</span>
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      <strong className="font-mono">{submittedConfirmation.reference_code}</strong> ·{' '}
                      <strong>
                        {sendingLabelMap[submittedConfirmation.sending_method as SendingMethod] ||
                          submittedConfirmation.sending_method}
                      </strong>{' '}
                      →{' '}
                      <strong>
                        {receivingLabelMap[
                          submittedConfirmation.receiving_method as ReceivingMethod
                        ] || submittedConfirmation.receiving_method}
                      </strong>
                      .
                    </p>
                    {submittedConfirmation.attached_files &&
                      submittedConfirmation.attached_files.length > 0 && (
                        <p className="text-[11px] text-emerald-800">
                          {submittedConfirmation.attached_files.join(', ')}
                        </p>
                      )}
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={SERVICE_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>{ft.telegram}</span>
                      </a>
                      <a
                        href={`https://wa.me/${SERVICE_PHONE_E164}?text=${encodeURIComponent(
                          `${buildQuickChatText()}\nRef: ${submittedConfirmation.reference_code}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-lg border border-slate-200 bg-white hover:border-[#059669] text-[#1E293B] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                        <span>
                          {svcExtra.whatsapp} · {SERVICE_PHONE_DISPLAY}
                        </span>
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeRequestModal}
                    className="w-full py-2.5 px-4 min-h-[42px] rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                  >
                    {s.backToServicesBtn}
                  </button>
                </div>
              ) : (
                <form id="service-request-form" onSubmit={handleSubmitRequest} className="space-y-4">
                  {submitError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                      {submitError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="srv-full-name"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        {s.fullNameLabel}
                      </label>
                      <input
                        id="srv-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={s.fullNamePlaceholder}
                        className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="srv-phone"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        {s.phoneLabel}
                      </label>
                      <input
                        id="srv-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+251 949 497 301"
                        className="w-full px-3.5 py-2.5 min-h-[42px] text-sm font-mono rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      />
                    </div>
                  </div>

                  {/* Preferred Mode */}
                  <div>
                    <span className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                      {s.preferredModeLabel}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        ['Online via Telegram/WhatsApp', 'In-Person Visit'] as const
                      ).map((modeOption) => {
                        const checked = preferredMode === modeOption;
                        const labelText =
                          modeOption === 'Online via Telegram/WhatsApp'
                            ? s.modeOnline
                            : selectedService.supportsOnsiteVisit
                            ? s.modeOnsite
                            : s.modeInPerson;
                        return (
                          <label
                            key={modeOption}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#F2542D] bg-[#FFF1EE]/60'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name="preferred_mode"
                              value={modeOption}
                              checked={checked}
                              onChange={() => setPreferredMode(modeOption)}
                              className="accent-[#F2542D] w-4 h-4 shrink-0"
                            />
                            <span className="text-xs font-semibold text-[#1E293B]">
                              {labelText}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Location input when In-Person Visit is chosen */}
                  {preferredMode === 'In-Person Visit' && (
                    <div>
                      <label
                        htmlFor="srv-visit-location"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        {selectedService.supportsOnsiteVisit
                          ? s.visitLocationOnsiteLabel
                          : s.visitLocationLabel}
                      </label>
                      <input
                        id="srv-visit-location"
                        type="text"
                        value={visitLocation}
                        onChange={(e) => setVisitLocation(e.target.value)}
                        placeholder={s.visitLocationPlaceholder}
                        className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      />
                    </div>
                  )}

                  {/* Sending & Receiving Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="srv-sending-method"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        {s.sendingMethodLabel}
                      </label>
                      <select
                        id="srv-sending-method"
                        value={sendingMethod}
                        onChange={(e) => setSendingMethod(e.target.value as SendingMethod)}
                        className="w-full px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      >
                        {SENDING_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {sendingLabelMap[m]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="srv-receiving-method"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        {s.receivingMethodLabel}
                      </label>
                      <select
                        id="srv-receiving-method"
                        value={receivingMethod}
                        onChange={(e) => setReceivingMethod(e.target.value as ReceivingMethod)}
                        className="w-full px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      >
                        {RECEIVING_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {receivingLabelMap[m]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* File Upload Picker when Upload Digital Files is selected */}
                  {sendingMethod === 'Upload Digital Files (PDF/JPG/PNG/DOCX)' && (
                    <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1E293B]">
                          {s.attachDocsLabel}
                        </span>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#F2542D] text-white text-xs font-semibold cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{s.chooseFilesBtn}</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.jpg,.jpeg,.png,.docx"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {attachedFiles.length > 0 ? (
                        <ul className="space-y-1.5">
                          {attachedFiles.map((file, idx) => (
                            <li
                              key={`${file.name}-${idx}`}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs"
                            >
                              <span className="inline-flex items-center gap-1.5 min-w-0 text-slate-700">
                                <FileText className="w-3.5 h-3.5 text-[#F2542D] shrink-0" />
                                <span className="truncate">{file.name}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removeAttachedFile(idx)}
                                aria-label={`Remove ${file.name}`}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          {s.attachHint}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Short Details */}
                  <div>
                    <label
                      htmlFor="srv-details"
                      className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                    >
                      {s.shortDetailsLabel}
                    </label>
                    <textarea
                      id="srv-details"
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder={s.shortDetailsPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D] resize-none"
                    />
                  </div>

                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 px-4 min-h-[44px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? s.submittingRequest : s.submitRequestBtn}
                    </button>

                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-slate-200" />
                      <span className="shrink mx-3 text-[11px] text-slate-400">
                        {s.orDirectChat}
                      </span>
                      <div className="flex-grow border-t border-slate-200" />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={SERVICE_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-lg border border-slate-200 bg-white hover:border-[#F2542D] hover:text-[#F2542D] text-[#1E293B] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>{ft.telegram}</span>
                      </a>
                      <a
                        href={`https://wa.me/${SERVICE_PHONE_E164}?text=${encodeURIComponent(
                          buildQuickChatText()
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-lg border border-slate-200 bg-white hover:border-[#059669] hover:text-[#059669] text-[#1E293B] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{svcExtra.whatsapp}</span>
                      </a>
                    </div>

                    <div className="text-center text-[11px] text-slate-500">
                      {s.callDirectly}{' '}
                      <a
                        href={`tel:${SERVICE_PHONE_DISPLAY}`}
                        className="font-mono font-semibold text-[#1E293B] hover:text-[#F2542D]"
                      >
                        {SERVICE_PHONE_DISPLAY}
                      </a>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
