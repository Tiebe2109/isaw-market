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
  'Web & Maintenance',
  'Online Applications',
  'Licensing & IDs',
  'Certificates & Documents',
];

const SERVICES_CATALOG: ServiceItem[] = [
  {
    id: 'website-development',
    orderNum: '01',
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
    id: 'maintenance-support',
    orderNum: '02',
    category: 'Web & Maintenance',
    title: 'Maintenance (Web, Digital & Device Support)',
    summary:
      'Ongoing website updates, content/bug fixes, backups, and device support — remotely or with direct on-site technician visit to your location.',
    aboutText:
      'Keeps websites updated, secure, and running smoothly, or resolves software, PC, and device issues. When in-person hands-on maintenance is needed, we can travel directly to your home, shop, or office.',
    deliveryNote: 'Remote or On-Site Visit (We Come to You)',
    supportsOnsiteVisit: true,
    requiredFromCustomer: [
      'Website URL or device/system details',
      'Clear description of the issue or update needed',
      'Relevant login/access credentials (shared securely) or physical location if on-site',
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
      'maintenance',
      'bug fix',
      'backup',
      'website update',
      'software',
      'device support',
      'pc',
      'phone',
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
    id: 'licensing-registration-passport',
    orderNum: '04',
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
  const [activeCategory, setActiveCategory] = useState<ServiceCategoryId>('All');
  const [searchQuery, setSearchQuery] = useState('');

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
      return (
        item.title.toLowerCase().includes(q) ||
        (item.amharicSubtitle || '').toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.aboutText.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.requiredFromCustomer.some((reqLine) => reqLine.toLowerCase().includes(q)) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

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
      const serviceName = selectedService.amharicSubtitle
        ? `${selectedService.title} (${selectedService.amharicSubtitle})`
        : selectedService.title;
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
      onToast?.(`Service request ${res.reference_code} received`, 'ok');
    } catch (err) {
      setSubmitError((err as Error).message || 'Could not submit service request.');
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
                <span>ISAW Market Digital Hub</span>
                <span aria-hidden="true">·</span>
                <span>Online, In-Person &amp; On-Site Technician Visits</span>
              </div>
              <h1
                className="font-display text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                ISAW Market Services — Digital, Maintenance &amp; Online Applications
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                Click <strong>About Service</strong> on any card to view full details and required
                customer files, or click <strong>Request Service</strong> to upload documents or book
                an on-site visit.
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
                <span>Telegram (For More Detail)</span>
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
                placeholder="Search services (e.g. website, maintenance, DV, passport, ንግድ ፈቃድ, የትምህርት ማስረጃ)..."
                aria-label="Search ISAW Market services"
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
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Session Submission Confirmation Strip */}
        {recentRequests.length > 0 && (
          <section
            aria-label="Recent service requests"
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
              <span>
                Request{' '}
                <strong className="font-mono text-[#1E293B]">
                  {recentRequests[0].reference_code}
                </strong>{' '}
                for <strong>{recentRequests[0].service_name}</strong> submitted (
                {recentRequests[0].preferred_mode}).
              </span>
            </div>
            <a
              href={SERVICE_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2542D] hover:underline whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              For more detail on Telegram
            </a>
          </section>
        )}

        {/* Hovering Service Cards Grid (Exact Order) */}
        {filteredServices.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-xl py-16 px-4 text-center space-y-3">
            <Search className="w-9 h-9 text-slate-300 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#1E293B]">
              No matching services found
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Clear your search or choose All categories to view all 5 core ISAW Market services.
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
                Reset Filters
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
                        <span>{service.category}</span>
                      </div>
                    </div>

                    {/* Title & Optional Amharic Subtitle */}
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-[#1E293B] leading-snug group-hover:text-[#F2542D] transition-colors">
                        {service.title}
                      </h2>
                      {service.amharicSubtitle && (
                        <p className="text-xs font-medium text-slate-600 leading-snug">
                          {service.amharicSubtitle}
                        </p>
                      )}
                    </div>

                    {/* Concise Summary */}
                    <p className="text-xs text-slate-600 leading-relaxed">{service.summary}</p>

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
                          {service.deliveryNote}
                        </span>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-400">Receive:</span>{' '}
                        <span className="text-slate-700">{service.defaultReceiving}</span>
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
                      <span>About Service</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openRequestModal(service)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Request Service</span>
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
      {aboutModalService && (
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
                  <span>{aboutModalService.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F2542D] font-semibold">
                    {aboutModalService.deliveryNote}
                  </span>
                </div>
                <h2
                  id="about-service-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-[#1E293B] mt-1 leading-snug"
                >
                  {aboutModalService.title}
                </h2>
                {aboutModalService.amharicSubtitle && (
                  <p className="text-xs font-medium text-slate-600 mt-0.5">
                    {aboutModalService.amharicSubtitle}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAboutModalService(null)}
                aria-label="Close service details"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Popup Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#1E293B] uppercase tracking-wider">
                  About This Service
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                  {aboutModalService.aboutText}
                </p>
                {aboutModalService.supportsOnsiteVisit && (
                  <div className="mt-3 p-3 rounded-xl bg-[#FFF1EE] border border-[#F2542D]/25 text-xs text-[#1E293B] flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#F2542D] shrink-0 mt-0.5" />
                    <span>
                      <strong>In-Person / On-Site Support Available:</strong> If your maintenance
                      issue cannot be fixed remotely, our technician can come directly to your home,
                      office, or shop.
                    </span>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#1E293B] uppercase tracking-wider">
                  Required from Customer
                </h3>
                <ul className="mt-2 space-y-2 text-xs sm:text-sm text-slate-700">
                  {aboutModalService.requiredFromCustomer.map((reqItem) => (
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
                    How You Send Files / Details
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {aboutModalService.recommendedSending.map((method) => (
                      <li key={method} className="flex items-start gap-2">
                        <span className="text-[#F2542D] font-bold">•</span>
                        <span>{method}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <h4 className="text-xs font-semibold text-[#1E293B]">
                    How You Receive Output
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {aboutModalService.recommendedReceiving.map((method) => (
                      <li key={method} className="flex items-start gap-2">
                        <span className="text-[#059669] font-bold">•</span>
                        <span>{method}</span>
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
                  <span>Telegram (More Detail)</span>
                </a>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAboutModalService(null)}
                  className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => openRequestModal(aboutModalService)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Request Service</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Popup Modal: "Request Service" */}
      {selectedService && (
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
                  <span>{selectedService.category}</span>
                </div>
                <h2
                  id="request-service-modal-title"
                  className="font-display text-lg font-bold text-[#1E293B] mt-0.5 leading-snug"
                >
                  Request Service
                </h2>
              </div>

              <button
                type="button"
                onClick={closeRequestModal}
                aria-label="Close service request modal"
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
                    <div className="text-[11px] font-medium text-slate-500">Selected Service</div>
                    <div className="font-display text-sm font-bold text-[#1E293B]">
                      {selectedService.title}
                    </div>
                    {selectedService.amharicSubtitle && (
                      <div className="text-xs text-slate-600 mt-0.5">
                        {selectedService.amharicSubtitle}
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
                    View About Service
                  </button>
                </div>

                {selectedService.supportsOnsiteVisit && (
                  <p className="text-[11px] text-[#1E293B] bg-[#FFF1EE] border border-[#F2542D]/20 rounded-lg px-2.5 py-1.5">
                    Need in-person maintenance? Select <strong>In-Person Visit</strong> and enter your
                    location — our technician can come to you directly.
                  </p>
                )}

                <div className="pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-semibold text-[#1E293B] mb-1">
                    Checklist to prepare:
                  </div>
                  <ul className="space-y-0.5 text-[11px] text-slate-600">
                    {selectedService.requiredFromCustomer.map((item) => (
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
                      <span>Service Request Submitted</span>
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      Reference Code:{' '}
                      <strong className="font-mono">{submittedConfirmation.reference_code}</strong>.
                      We received your request via{' '}
                      <strong>{submittedConfirmation.sending_method}</strong> and will deliver via{' '}
                      <strong>{submittedConfirmation.receiving_method}</strong>.
                    </p>
                    {submittedConfirmation.attached_files &&
                      submittedConfirmation.attached_files.length > 0 && (
                        <p className="text-[11px] text-emerald-800">
                          Attached files: {submittedConfirmation.attached_files.join(', ')}
                        </p>
                      )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs text-slate-600">
                      For more details or to send files directly, reach us on Telegram or
                      WhatsApp/Phone{' '}
                      <a
                        href={`tel:${SERVICE_PHONE_DISPLAY}`}
                        className="font-mono font-semibold text-[#1E293B] hover:text-[#F2542D]"
                      >
                        {SERVICE_PHONE_DISPLAY}
                      </a>
                      .
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={SERVICE_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>Telegram (More Detail)</span>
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
                        <span>WhatsApp · {SERVICE_PHONE_DISPLAY}</span>
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeRequestModal}
                    className="w-full py-2.5 px-4 min-h-[42px] rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                  >
                    Back to Services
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
                        Full Name *
                      </label>
                      <input
                        id="srv-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Abebe Kebede"
                        className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="srv-phone"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        Phone Number (+251...) *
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
                      Preferred Mode *
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        ['Online via Telegram/WhatsApp', 'In-Person Visit'] as const
                      ).map((modeOption) => {
                        const checked = preferredMode === modeOption;
                        const labelText =
                          modeOption === 'In-Person Visit' && selectedService.supportsOnsiteVisit
                            ? 'In-Person / On-Site Visit (We can come to you)'
                            : modeOption;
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
                          ? 'Your Location / Address (So we can come to you)'
                          : 'Preferred Meeting / Visit Location'}
                      </label>
                      <input
                        id="srv-visit-location"
                        type="text"
                        value={visitLocation}
                        onChange={(e) => setVisitLocation(e.target.value)}
                        placeholder="e.g. Bole Medhanialem, office/shop name or landmark"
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
                        How You Send Files / Details *
                      </label>
                      <select
                        id="srv-sending-method"
                        value={sendingMethod}
                        onChange={(e) => setSendingMethod(e.target.value as SendingMethod)}
                        className="w-full px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      >
                        {SENDING_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="srv-receiving-method"
                        className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                      >
                        How You Receive Output *
                      </label>
                      <select
                        id="srv-receiving-method"
                        value={receivingMethod}
                        onChange={(e) => setReceivingMethod(e.target.value as ReceivingMethod)}
                        className="w-full px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D]"
                      >
                        {RECEIVING_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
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
                          Attach Documents (PDF, JPG, PNG, DOCX · max 5 files)
                        </span>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#F2542D] text-white text-xs font-semibold cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Choose Files</span>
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
                          Optional now — or send files right after via Telegram / WhatsApp.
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
                      Short Details
                    </label>
                    <textarea
                      id="srv-details"
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Describe your request, issue, target deadline, or required details..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-[#1E293B] focus:outline-none focus:border-[#F2542D] resize-none"
                    />
                  </div>

                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 px-4 min-h-[44px] rounded-lg bg-[#F2542D] hover:bg-[#D94420] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? 'Submitting Request...' : 'Submit Request'}
                    </button>

                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-slate-200" />
                      <span className="shrink mx-3 text-[11px] text-slate-400">
                        or instant direct chat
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
                        <span>Telegram</span>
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
                        <span>WhatsApp</span>
                      </a>
                    </div>

                    <div className="text-center text-[11px] text-slate-500">
                      Call directly:{' '}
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
      )}
    </div>
  );
}
