import { useState, useEffect, useCallback, type ChangeEvent } from 'react';
import {
  Truck,
  Plus,
  Package,
  MapPin,
  RefreshCw,
  X,
  Upload,
  Sparkles,
  Pencil,
  Trash2,
  ShieldCheck,
  Store,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  FileText,
  MessageSquare,
  Send,
  ShieldAlert,
  Video,
} from 'lucide-react';
import type {
  BulkDiscount,
  Order,
  Product,
  RfqItem,
  SellerAnalyticsResponse,
  SellerPayoutsResponse,
  SupplierInquiry,
  User,
} from '../types';
import {
  apiFetch,
  getStoredToken,
  formatETB,
  formatDateTime,
  statusBadgeStyle,
  getSafeTikTokUrl,
} from '../lib/api';
import { SellerDashboardTab } from './SellerDashboardTab';
import { SellerPayoutsTab } from './SellerPayoutsTab';
import { useI18n } from '../lib/i18n';
import { useFormTranslations } from '../lib/formTranslations';
import {
  useExtraTranslations,
  tPlace,
  tStatus,
  tDeliveryType,
  tCondition,
  tUnit,
  tPaymentMethod,
} from '../lib/amharicHelpers';

interface SellerHubViewProps {
  user: User | null;
  syncTick?: number;
  onOpenAccount: () => void;
  onRefreshCatalog: () => Promise<void>;
  onUserUpdate: (user: User) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ADDIS_SUBCITIES = [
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
];

const CITIES = [
  'Addis Ababa',
  'Adama',
  'Bahir Dar',
  'Dessie',
  'Dire Dawa',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Mekelle',
];

const PRODUCT_CATEGORIES = [
  'Electronics',
  'Industrial & Tools',
  'Accessories',
  'Home & Garden',
  'Fashion & Apparel',
];

const PRODUCT_CONDITIONS = ['New', 'Like New', 'Refurbished', 'Used'];

const PRESET_PRODUCT_IMAGES = [
  {
    label: 'HP Laptop',
    url: '/assets/aistudio/prod_1771365301282_216445571_cc49ca54.webp',
  },
  {
    label: 'Gaming Laptop',
    url: '/assets/aistudio/prod_1772914194176_394064124_7b077c3f.webp',
  },
  {
    label: 'Pro Smartphone',
    url: '/assets/aistudio/prod_1771289847246_771798142_49037a0d.webp',
  },
  {
    label: 'Translator Earbuds',
    url: '/assets/aistudio/prod_1771328542570_547731207_49037a0d.webp',
  },
  {
    label: 'Industrial Printer',
    url: '/assets/aistudio/prod_1772272774124_656789936_dee59e3c.webp',
  },
  {
    label: 'Table Lamp',
    url: '/assets/aistudio/prod_1771773840817_13864190_6164d09e.webp',
  },
];

interface DraftFormState {
  name_en: string;
  name_am: string;
  description_en: string;
  description_am: string;
  base_price: string;
  stock_qty: string;
  moq: string;
  unit_label: string;
  lead_time_days: string;
  supply_ability: string;
  condition: string;
  category: string;
  delivery_type: 'platform' | 'free' | 'custom' | 'cod_only';
  custom_delivery_fee: string;
  images: string[];
  tiktok_url: string;
  discounts: Array<{ min_qty: string; max_qty: string; discount_percent: string }>;
}

const emptyFormState = (): DraftFormState => ({
  name_en: '',
  name_am: '',
  description_en: '',
  description_am: '',
  base_price: '',
  stock_qty: '15',
  moq: '1',
  unit_label: 'piece',
  lead_time_days: '3',
  supply_ability: '500 units / month',
  condition: 'New',
  category: 'Electronics',
  delivery_type: 'platform',
  custom_delivery_fee: '100',
  images: [PRESET_PRODUCT_IMAGES[0].url],
  tiktok_url: '',
  discounts: [],
});

export function SellerHubView({
  user,
  syncTick = 0,
  onOpenAccount,
  onRefreshCatalog,
  onUserUpdate,
  onToast,
}: SellerHubViewProps) {
  const { lang, t, translateCategory } = useI18n();
  const ft = useFormTranslations();
  const f = ft.forms;
  const extra = useExtraTranslations();
  const sExtra = extra.seller;
  const isAm = lang === 'am';
  const catLabel = (cat: string) => translateCategory(cat);
  const presetLabel = (enLabel: string) => {
    if (!isAm) return enLabel;
    const map: Record<string, string> = {
      'HP Laptop': 'ኤችፒ ላፕቶፕ',
      'Gaming Laptop': 'ጌሚንግ ላፕቶፕ',
      'Pro Smartphone': 'ፕሮ ስማርትፎን',
      'Translator Earbuds': 'ተርጓሚ ኢርበድስ',
      'Industrial Printer': 'የኢንዱስትሪ አታሚ',
      'Table Lamp': 'የጠረጴዛ መብራት',
    };
    return map[enLabel] || enLabel;
  };
  const condLabel = (cond: string) => {
    if (!isAm) return cond;
    if (cond === 'Like New') return 'እንደ አዲስ';
    return tCondition(cond, lang);
  };
  const [tab, setTab] = useState<
    'dashboard' | 'shipments' | 'products' | 'rfqs' | 'inquiries' | 'payouts' | 'shop'
  >('dashboard');
  const [filter, setFilter] = useState<'all' | 'waiting' | 'fleet'>('all');
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sellerRfqs, setSellerRfqs] = useState<RfqItem[]>([]);
  const [inquiries, setInquiries] = useState<SupplierInquiry[]>([]);
  const [analyticsDays, setAnalyticsDays] = useState<7 | 14 | 30 | 90>(14);
  const [analytics, setAnalytics] = useState<SellerAnalyticsResponse | null>(null);
  const [payoutsData, setPayoutsData] = useState<SellerPayoutsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Create / Edit Shop Form State
  const [shopName, setShopName] = useState('');
  const [shopCategory, setShopCategory] = useState('Electronics');
  const [shopCity, setShopCity] = useState('Addis Ababa');
  const [shopSubcity, setShopSubcity] = useState('Bole');
  const [shopPickupAddress, setShopPickupAddress] = useState('');
  const [shopContactPhone, setShopContactPhone] = useState('');
  const [shopDescription, setShopDescription] = useState('');
  const [shopLogoUrl, setShopLogoUrl] = useState('');
  const [shopStatus, setShopStatus] = useState<'active' | 'paused'>('active');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [shopError, setShopError] = useState<string | null>(null);

  // Ready-for-Fleet-Pickup Modal State
  const [pickupTarget, setPickupTarget] = useState<{
    orderId: number;
    itemId: number;
    productName: string;
    quantity: number;
  } | null>(null);
  const [pickupAddress, setPickupAddress] = useState(
    user?.shop?.pickup_address || user?.pickup_address || ''
  );
  const [pickupNote, setPickupNote] = useState('');
  const [pickupBusy, setPickupBusy] = useState(false);

  // Create / Edit Product Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [form, setForm] = useState<DraftFormState>(emptyFormState);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // RFQ Quoting & Inquiry Reply State
  const [quoteTargetRfq, setQuoteTargetRfq] = useState<RfqItem | null>(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteMoq, setQuoteMoq] = useState('1');
  const [quoteLeadDays, setQuoteLeadDays] = useState('3');
  const [quoteProductId, setQuoteProductId] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<number | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    inquiryId?: number;
    rfqId?: number;
    reportedUserId: number;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('Buyer asked to finish payment outside iSaw market Escrow');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const isAgentAccount = user?.role === 'agent';
  const isShopSuspended =
    !!user && !isAgentAccount && user.role !== 'admin' && user.shop?.status === 'suspended';
  const hasShopOrAdmin =
    !!user &&
    !isAgentAccount &&
    !isShopSuspended &&
    (user.role === 'admin' || user.role === 'seller' || !!user.shop);

  useEffect(() => {
    if (user?.shop) {
      setShopName(user.shop.shop_name);
      setShopCategory(user.shop.category || 'Electronics');
      setShopCity(user.shop.city || 'Addis Ababa');
      setShopSubcity(user.shop.subcity_region || 'Bole');
      setShopPickupAddress(user.shop.pickup_address || '');
      setShopContactPhone(user.shop.contact_phone || user.phone || '');
      setShopDescription(user.shop.description || '');
      setShopLogoUrl(user.shop.logo_url || '');
      setShopStatus(user.shop.status === 'paused' ? 'paused' : 'active');
    } else if (user) {
      setShopName('');
      setShopCategory('Electronics');
      setShopCity('Addis Ababa');
      setShopSubcity('Bole');
      setShopPickupAddress(user.pickup_address || '');
      setShopContactPhone(user.phone || '');
      setShopDescription('');
      setShopLogoUrl('');
      setShopStatus('active');
    }
  }, [user]);

  const loadData = useCallback(async () => {
    if (!hasShopOrAdmin) return;
    setLoading(true);
    try {
      const [ordList, prodList, analyticsRes, payoutsRes, rfqList, inquiryList] = await Promise.all([
        apiFetch<Order[]>('/api/seller/orders'),
        apiFetch<Product[]>('/api/seller/products'),
        apiFetch<SellerAnalyticsResponse>(`/api/seller/analytics?days=${analyticsDays}`),
        apiFetch<SellerPayoutsResponse>('/api/seller/payouts'),
        apiFetch<RfqItem[]>('/api/seller/rfqs').catch(() => [] as RfqItem[]),
        apiFetch<SupplierInquiry[]>('/api/inquiries').catch(() => [] as SupplierInquiry[]),
      ]);
      setOrders(ordList);
      setProducts(prodList);
      setAnalytics(analyticsRes);
      setPayoutsData(payoutsRes);
      setSellerRfqs(rfqList);
      setInquiries(inquiryList);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setLoading(false);
    }
  }, [hasShopOrAdmin, analyticsDays, onToast]);

  useEffect(() => {
    loadData();
  }, [loadData, syncTick]);

  const handleShopLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setShopError(null);
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const token = getStoredToken();
      const res = await fetch('/api/shops/upload-logo', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const rawText = await res.text();
      let data: { success?: boolean; url?: string; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { success?: boolean; url?: string; error?: string };
      } catch {
        data = { error: res.ok ? 'Unexpected server response.' : `Logo upload failed (${res.status}).` };
      }
      if (!res.ok || !data.url) {
        throw new Error(data.error || (isAm ? 'የሎጎ መጫን አልተሳካም' : 'Logo upload failed'));
      }
      setShopLogoUrl(data.url);
      onToast(isAm ? 'የሱቅ ሎጎ ተጭኗል' : 'Shop logo uploaded');
    } catch (err) {
      const msg = (err as Error).message;
      setShopError(msg);
      onToast(msg, 'err');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCreateShop = async () => {
    setShopError(null);
    if (shopName.trim().length < 2) {
      const msg = isAm
        ? 'እባክዎ የሱቅ ስም ያስገቡ (ቢያንስ 2 ፊደላት)።'
        : 'Enter a shop name (at least 2 characters).';
      setShopError(msg);
      onToast(msg, 'err');
      return;
    }
    if (shopPickupAddress.trim().length < 5) {
      const msg = isAm
        ? 'ለመልእክተኛ መውሰጃ የሱቅ ወይም የመጋዘን አድራሻ ያስገቡ (ቢያንስ 5 ፊደላት)።'
        : 'Enter your store or pickup address (at least 5 characters) for iSaw market Fleet.';
      setShopError(msg);
      onToast(msg, 'err');
      return;
    }
    const resolvedSubcity =
      shopCity === 'Addis Ababa'
        ? shopSubcity
        : shopSubcity.trim() && shopSubcity.trim() !== 'Bole'
        ? shopSubcity.trim()
        : 'Regional';
    setSavingShop(true);
    try {
      const res = await apiFetch<{ success: boolean; user: User }>('/api/shops', {
        method: 'POST',
        body: JSON.stringify({
          shop_name: shopName.trim(),
          category: shopCategory,
          city: shopCity,
          subcity_region: resolvedSubcity,
          pickup_address: shopPickupAddress.trim(),
          contact_phone: shopContactPhone.trim() || undefined,
          description: shopDescription.trim() || undefined,
          logo_url: shopLogoUrl.trim() || undefined,
        }),
      });
      onUserUpdate(res.user);
      await onRefreshCatalog();
      onToast(
        isAm
          ? `ሱቅ "${res.user.shop?.shop_name}" አሁን ተከፍቷል!`
          : `Shop "${res.user.shop?.shop_name}" is now live!`
      );
    } catch (err) {
      const msg = (err as Error).message;
      setShopError(msg);
      onToast(msg, 'err');
    } finally {
      setSavingShop(false);
    }
  };

  const handleSaveShopProfile = async () => {
    setShopError(null);
    if (shopName.trim().length < 2) {
      const msg = isAm
        ? 'የሱቅ ስም ቢያንስ 2 ፊደላት መሆን አለበት።'
        : 'Shop name must be at least 2 characters.';
      setShopError(msg);
      onToast(msg, 'err');
      return;
    }
    if (shopPickupAddress.trim().length < 5) {
      const msg = isAm
        ? 'የመውሰጃ አድራሻ ያስፈልጋል (ቢያንስ 5 ፊደላት)።'
        : 'Pickup address is required (at least 5 characters).';
      setShopError(msg);
      onToast(msg, 'err');
      return;
    }
    const resolvedSubcity =
      shopCity === 'Addis Ababa'
        ? shopSubcity
        : shopSubcity.trim() && shopSubcity.trim() !== 'Bole'
        ? shopSubcity.trim()
        : 'Regional';
    setSavingShop(true);
    try {
      const res = await apiFetch<{ success: boolean; user: User }>('/api/shops/me', {
        method: 'PATCH',
        body: JSON.stringify({
          shop_name: shopName.trim(),
          category: shopCategory,
          city: shopCity,
          subcity_region: resolvedSubcity,
          pickup_address: shopPickupAddress.trim(),
          contact_phone: shopContactPhone.trim() || null,
          description: shopDescription.trim() || null,
          logo_url: shopLogoUrl.trim() || null,
          status: shopStatus,
        }),
      });
      onUserUpdate(res.user);
      await onRefreshCatalog();
      onToast(isAm ? 'የሱቅ መገለጫ ተዘምኗል' : 'Shop profile updated');
    } catch (err) {
      const msg = (err as Error).message;
      setShopError(msg);
      onToast(msg, 'err');
    } finally {
      setSavingShop(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-neutral-900">
            {sExtra.signInTitle}
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            {sExtra.signInDesc}
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer"
          >
            {isAm ? 'ሱቅ ለመክፈት ይግቡ' : 'Sign In to Open Your Shop'}
          </button>
        </div>
      </div>
    );
  }

  if (isAgentAccount) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-3">
          <h2 className="font-display text-2xl font-bold text-neutral-900">
            {isAm ? 'የመልእክተኛ መለያ ንቁ ነው' : 'Agent Account Active'}
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            {isAm
              ? 'የመላኪያ መልእክተኛ መለያዎች እቃ መውሰድና ማድረስ ብቻ ያከናውናሉ። ሱቅ ለመክፈትና ምርት ለመለጠፍ በመደበኛ መለያ ይግቡ።'
              : 'Delivery Fleet Agent accounts handle parcel pickup and buyer verification only. Sign in with a standard account to open a shop and list products.'}
          </p>
        </div>
      </div>
    );
  }

  if (isShopSuspended && user.shop) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="bg-white border border-red-200 rounded-2xl p-8 sm:p-10 space-y-5 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-red-50 border border-red-200 text-[11px] font-semibold uppercase tracking-wide text-red-700">
                {isAm ? 'ሱቁ በአስተዳዳሪ ታግዷል' : 'Shop Suspended by Moderation'}
              </span>
              <h2 className="font-display text-2xl font-bold text-neutral-900">
                {user.shop.shop_name} {isAm ? 'በአሁኑ ጊዜ ታግዷል' : 'is currently suspended'}
              </h2>
              <p className="text-sm text-neutral-600">
                {isAm
                  ? 'አስተዳዳሪው ሱቁን እስኪመልሰው ድረስ ምርቶችዎ ለገዢዎች አይታዩም እና አዲስ ትዕዛዞች ቆመዋል።'
                  : 'Your storefront and product listings are hidden from buyers and new order placements are paused until Operations Admin restores your shop.'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-1">
            <div className="text-xs font-semibold text-red-900 uppercase tracking-wide">
              {isAm ? 'የአስተዳዳሪ እገዳ ምክንያት' : 'Admin Moderation Reason'}
            </div>
            <p className="text-sm text-red-800">
              {user.shop.moderation_note ||
                (isAm
                  ? 'ሱቅዎ የገበያ መመሪያዎችን ጥሷል። እባክዎ ዝርዝሮችዎን ይገምግሙ እና ድጋፍን ያግኙ።'
                  : 'Your shop violated marketplace guidelines. Please review your catalog and contact Operations Support.')}
            </p>
            {user.shop.moderated_at && (
              <p className="text-[11px] text-red-700/80 font-mono pt-1">
                {isAm ? 'የተዘመነበት፦' : 'Updated:'} {formatDateTime(user.shop.moderated_at)}
              </p>
            )}
          </div>

          <div className="text-xs text-neutral-500 pt-1">
            {isAm
              ? 'የሱቅዎ ግምገማ እስኪጠናቀቅ ድረስ በመለያዎ እንደ ገዢ መግዛትና ትዕዛዞችዎን መከታተል ይችላሉ።'
              : 'You can continue using your account to browse and track your personal buyer purchases while your shop moderation is under review.'}
          </div>
        </div>
      </div>
    );
  }

  if (!hasShopOrAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white border border-neutral-200 rounded-2xl p-7 sm:p-9 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#C2410C]">
                <Store className="w-4 h-4" />
                {isAm ? 'አንድ መለያ · መግዛት እና መሸጥ' : 'One Account · Buy & Sell'}
              </span>
              <h1 className="font-display text-2xl font-bold text-neutral-900 mt-1">
                {f.sellerShopSetupTitle}
              </h1>
              <p className="text-sm text-neutral-600 mt-1">
                {sExtra.setupSub} ({user.name})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] space-y-1">
              <div className="font-semibold text-[#C2410C] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> {sExtra.setupFeatures[0].title}
              </div>
              <p className="text-neutral-600">{sExtra.setupFeatures[0].desc}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#C2410C]" /> {sExtra.setupFeatures[1].title}
              </div>
              <p className="text-neutral-600">{sExtra.setupFeatures[1].desc}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C2410C]" /> {sExtra.setupFeatures[2].title}
              </div>
              <p className="text-neutral-600">{sExtra.setupFeatures[2].desc}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {shopLogoUrl ? (
                <img
                  src={shopLogoUrl}
                  alt={shopName || displayLogoAlt(isAm)}
                  className="w-16 h-16 rounded-xl object-cover border border-neutral-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 flex items-center justify-center text-neutral-400 shrink-0">
                  <Store className="w-6 h-6" />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EA580C] text-xs font-semibold text-[#C2410C] hover:bg-[#FFF7ED] cursor-pointer">
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingLogo
                      ? ft.saving
                      : isAm
                      ? 'የሱቅ ሎጎ ይጫኑ (አማራጭ)'
                      : 'Upload Shop Logo (Optional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogo}
                    onChange={handleShopLogoUpload}
                    className="hidden"
                  />
                </label>
                <p className="text-[11px] text-neutral-500">
                  {isAm ? 'ፒኤንጂ፣ ጄፒጂ ወይም ዌብፒ እስከ 5 ሜጋባይት' : 'PNG, JPG, or WEBP up to 5 MB'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.sellerShopNameLabel}
                </label>
                <input
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={isAm ? 'አዲስ ቴክ እና መሳሪያዎች' : 'Addis Tech & Tools'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.sellerCategoryLabel}
                </label>
                <select
                  value={shopCategory}
                  onChange={(e) => setShopCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {catLabel(c)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.sellerCityLabel}
                </label>
                <select
                  value={shopCity}
                  onChange={(e) => setShopCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {tPlace(c, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {shopCity === 'Addis Ababa' ? f.sellerSubcityLabel : f.sellerRegionLabel}
                </label>
                {shopCity === 'Addis Ababa' ? (
                  <select
                    value={shopSubcity}
                    onChange={(e) => setShopSubcity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                  >
                    {ADDIS_SUBCITIES.map((s) => (
                      <option key={s} value={s}>
                        {tPlace(s, lang)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={shopSubcity}
                    onChange={(e) => setShopSubcity(e.target.value)}
                    placeholder={f.sellerRegionLabel}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.sellerPickupAddrLabel}
                </label>
                <input
                  value={shopPickupAddress}
                  onChange={(e) => setShopPickupAddress(e.target.value)}
                  placeholder={isAm ? 'ቦሌ፣ ኤድና ሞል አካባቢ 2ኛ ፎቅ ሱቅ #14' : 'Bole, Edna Mall Area, 2F Shop #14'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.sellerContactPhoneLabel}
                </label>
                <input
                  value={shopContactPhone}
                  onChange={(e) => setShopContactPhone(e.target.value)}
                  placeholder="0912345678"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerBioLabel}
              </label>
              <textarea
                value={shopDescription}
                onChange={(e) => setShopDescription(e.target.value)}
                rows={2}
                placeholder={f.sellerBioLabel}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            {shopError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {shopError}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={savingShop}
                onClick={handleCreateShop}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                <Store className="w-4 h-4" />
                {savingShop ? f.sellerCreatingShop : f.sellerLaunchShopBtn}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingProductId(null);
    setForm(emptyFormState());
    setImageUrlInput('');
    setProductModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProductId(p.id);
    const gallery =
      p.gallery_images && p.gallery_images.length > 0
        ? Array.from(new Set([p.main_image, ...p.gallery_images]))
        : [p.main_image];
    setForm({
      name_en: p.name_en,
      name_am: p.name_am || '',
      description_en: p.description_en,
      description_am: p.description_am || '',
      base_price: String(p.base_price),
      stock_qty: String(p.stock_qty),
      moq: String(Math.max(1, p.moq || 1)),
      unit_label: p.unit_label || 'piece',
      lead_time_days: String(Math.max(1, p.lead_time_days || 3)),
      supply_ability: p.supply_ability || '500 units / month',
      condition: p.condition || 'New',
      category: p.category || 'Electronics',
      delivery_type: user.role !== 'admin' && p.delivery_type === 'cod_only' ? 'platform' : p.delivery_type,
      custom_delivery_fee: p.custom_delivery_fee != null ? String(p.custom_delivery_fee) : '100',
      images: gallery,
      tiktok_url: p.tiktok_url || '',
      discounts: (p.discounts || []).map((d) => ({
        min_qty: String(d.min_qty),
        max_qty: d.max_qty != null ? String(d.max_qty) : '',
        discount_percent: String(d.discount_percent),
      })),
    });
    setImageUrlInput('');
    setProductModalOpen(true);
  };

  const openQuoteModal = (rfq: RfqItem) => {
    setQuoteTargetRfq(rfq);
    setQuoteError(null);
    if (rfq.my_quote) {
      setQuotePrice(String(rfq.my_quote.quoted_unit_price));
      setQuoteMoq(String(rfq.my_quote.moq));
      setQuoteLeadDays(String(rfq.my_quote.lead_time_days));
      setQuoteProductId(rfq.my_quote.product_id ? String(rfq.my_quote.product_id) : '');
      setQuoteNote(rfq.my_quote.note || '');
    } else {
      setQuotePrice(rfq.target_unit_price ? String(rfq.target_unit_price) : '');
      setQuoteMoq(String(Math.max(1, Math.min(rfq.quantity, 5))));
      setQuoteLeadDays('3');
      setQuoteProductId('');
      setQuoteNote('');
    }
  };

  const handleSubmitQuote = async () => {
    if (!quoteTargetRfq) return;
    setQuoteError(null);
    const priceNum = Number(quotePrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setQuoteError(
        isAm ? 'ትክክለኛ የአንድ ፍሬ ዋጋ በብር ያስገቡ' : 'Enter a valid positive unit quote price in ETB'
      );
      return;
    }
    setSubmittingQuote(true);
    try {
      await apiFetch(`/api/rfqs/${quoteTargetRfq.id}/quotes`, {
        method: 'POST',
        body: JSON.stringify({
          quoted_unit_price: priceNum,
          moq: Math.max(1, Math.floor(Number(quoteMoq) || 1)),
          lead_time_days: Math.max(1, Math.floor(Number(quoteLeadDays) || 3)),
          product_id: quoteProductId ? Number(quoteProductId) : null,
          note: quoteNote.trim() || undefined,
        }),
      });
      onToast(
        isAm
          ? `ለግዢ ጥያቄ #${quoteTargetRfq.id} ዋጋ ተልኳል`
          : `Quote submitted for RFQ #${quoteTargetRfq.id}`
      );
      setQuoteTargetRfq(null);
      await loadData();
    } catch (err) {
      const msg = (err as Error).message;
      setQuoteError(msg);
      onToast(msg, 'err');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleSubmitBypassReport = async () => {
    if (!reportTarget) return;
    setReportSubmitting(true);
    try {
      await apiFetch('/api/moderation/report-bypass', {
        method: 'POST',
        body: JSON.stringify({
          inquiry_id: reportTarget.inquiryId || null,
          rfq_id: reportTarget.rfqId || null,
          reported_user_id: reportTarget.reportedUserId,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      setReportTarget(null);
      setReportDetails('');
      onToast(
        isAm
          ? 'ከመድረክ ውጪ ስምምነት ሪፖርት ለአስተዳዳሪ ተልኳል'
          : 'Off-platform solicitation report sent to Operations Admin'
      );
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleReplyInquiry = async (inquiryId: number) => {
    const text = (replyDrafts[inquiryId] || '').trim();
    if (!text) return;
    setSendingReplyId(inquiryId);
    try {
      await apiFetch(`/api/inquiries/${inquiryId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      setReplyDrafts((prev) => ({ ...prev, [inquiryId]: '' }));
      await loadData();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleOpenPickupModal = (orderId: number, itemId: number, productName: string, quantity: number) => {
    setPickupTarget({ orderId, itemId, productName, quantity });
    setPickupAddress(user.shop?.pickup_address || user.pickup_address || '');
    setPickupNote('');
  };

  const handleConfirmReadyForPickup = async () => {
    if (!pickupTarget) return;
    if (!pickupAddress.trim()) {
      onToast(
        isAm
          ? 'ለመልእክተኛው የሱቅ ወይም የመጋዘን መውሰጃ አድራሻ ያስገቡ'
          : 'Enter your store or warehouse pickup address for the fleet agent',
        'err'
      );
      return;
    }
    setPickupBusy(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        assigned_agent: { id: number; name: string; region: string | null } | null;
      }>(`/api/seller/order-items/${pickupTarget.itemId}/ready-for-pickup`, {
        method: 'PATCH',
        body: JSON.stringify({
          pickup_address: pickupAddress.trim(),
          pickup_note: pickupNote.trim() || undefined,
        }),
      });
      onToast(
        res.assigned_agent
          ? isAm
            ? `መልእክተኛ ${res.assigned_agent.name} ለመውሰድ ተመድቧል`
            : `Fleet Agent ${res.assigned_agent.name} assigned for pickup`
          : isAm
          ? 'ለመውሰድ ዝግጁ ተብሏል — አስተዳዳሪው መልእክተኛ ይመድባል'
          : 'Marked ready for pickup — Operations Admin will assign a Fleet Agent'
      );
      setPickupTarget(null);
      await loadData();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setPickupBusy(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImg(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const token = getStoredToken();
      const res = await fetch('/api/seller/upload-image', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = (await res.json()) as { success?: boolean; url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || (isAm ? 'ምስል መጫን አልተሳካም' : 'Image upload failed'));
      }
      setForm((prev) => ({
        ...prev,
        images: prev.images.includes(data.url!) ? prev.images : [data.url!, ...prev.images].slice(0, 5),
      }));
      onToast(isAm ? 'የምርት ፎቶ ተጭኗል' : 'Product photo uploaded');
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleAddImageUrl = () => {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    setForm((prev) => ({
      ...prev,
      images: prev.images.includes(clean) ? prev.images : [...prev.images, clean].slice(0, 5),
    }));
    setImageUrlInput('');
  };

  const handleAutoDraftAi = async () => {
    if (!form.name_en.trim()) {
      onToast(
        isAm
          ? 'ዝርዝሩንና አማርኛውን በራሱ እንዲሞላ መጀመሪያ የምርቱን ስም ያስገቡ'
          : 'Enter a product name first so AI can draft specs & Amharic',
        'err'
      );
      return;
    }
    setDraftingAi(true);
    try {
      const draft = await apiFetch<{
        name_en: string;
        name_am: string;
        description_en: string;
        description_am: string;
        category: string;
        condition: string;
      }>('/api/gemini/draft-product', {
        method: 'POST',
        body: JSON.stringify({
          title_hint: form.name_en.trim(),
          notes: form.description_en.trim() || undefined,
          category: form.category,
          condition: form.condition,
        }),
      });
      setForm((prev) => ({
        ...prev,
        name_en: draft.name_en || prev.name_en,
        name_am: draft.name_am || prev.name_am,
        description_en: draft.description_en || prev.description_en,
        description_am: draft.description_am || prev.description_am,
        category: PRODUCT_CATEGORIES.includes(draft.category) ? draft.category : prev.category,
        condition: PRODUCT_CONDITIONS.includes(draft.condition) ? draft.condition : prev.condition,
      }));
      onToast(
        isAm ? 'ባለ ሁለት ቋንቋ ስም እና መግለጫ ተዘጋጅቷል' : 'Drafted bilingual title & specifications'
      );
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleAddDiscountTier = () => {
    setForm((prev) => ({
      ...prev,
      discounts: [
        ...prev.discounts,
        {
          min_qty: prev.discounts.length === 0 ? '3' : '10',
          max_qty: '',
          discount_percent: prev.discounts.length === 0 ? '8' : '15',
        },
      ],
    }));
  };

  const handleSaveProduct = async () => {
    const price = Number(form.base_price);
    const stock = Number(form.stock_qty);
    if (!form.name_en.trim() || !form.description_en.trim()) {
      onToast(isAm ? 'የምርት ስም እና ዝርዝር መግለጫ ያስገቡ' : 'Enter product name and specifications', 'err');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      onToast(isAm ? 'ትክክለኛ ዋጋ በብር ያስገቡ' : 'Enter a valid price in ETB', 'err');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      onToast(isAm ? 'ትክክለኛ የክምችት ብዛት ያስገቡ' : 'Enter a valid stock quantity', 'err');
      return;
    }

    const bulkDiscounts: BulkDiscount[] = form.discounts
      .map((d) => ({
        min_qty: Number(d.min_qty),
        max_qty: d.max_qty.trim() ? Number(d.max_qty) : null,
        discount_percent: Number(d.discount_percent),
      }))
      .filter((d) => d.min_qty >= 2 && d.discount_percent > 0 && d.discount_percent <= 80);

    const imagesList =
      form.images.length > 0 ? form.images : [PRESET_PRODUCT_IMAGES[0].url];

    const rawTikTok = form.tiktok_url.trim();
    const safeTikTok = rawTikTok ? getSafeTikTokUrl(rawTikTok) : null;
    if (rawTikTok && !safeTikTok) {
      onToast(
        isAm
          ? 'ትክክለኛ የቲክቶክ ሊንክ ያስገቡ (tiktok.com)'
          : 'Enter a valid TikTok URL (e.g. https://www.tiktok.com/@shop/video/...)',
        'err'
      );
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        name_en: form.name_en.trim(),
        name_am: form.name_am.trim() || null,
        description_en: form.description_en.trim(),
        description_am: form.description_am.trim() || null,
        base_price: price,
        stock_qty: Math.floor(stock),
        moq: Math.max(1, Math.floor(Number(form.moq) || 1)),
        unit_label: form.unit_label || 'piece',
        lead_time_days: Math.max(1, Math.floor(Number(form.lead_time_days) || 3)),
        supply_ability: form.supply_ability.trim() || null,
        condition: form.condition,
        category: form.category,
        main_image: imagesList[0],
        gallery_images: imagesList,
        tiktok_url: safeTikTok,
        delivery_type: form.delivery_type,
        custom_delivery_fee:
          form.delivery_type === 'custom' ? Number(form.custom_delivery_fee) || 0 : null,
        bulk_discounts: bulkDiscounts,
      };

      if (editingProductId) {
        await apiFetch(`/api/seller/products/${editingProductId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onToast(isAm ? 'የምርት ዝርዝር ተዘምኗል' : 'Product listing updated');
      } else {
        await apiFetch('/api/seller/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onToast(isAm ? 'ምርቱ በገበያው ላይ ተለቋል' : 'Product published to catalog');
      }

      setProductModalOpen(false);
      await Promise.all([loadData(), onRefreshCatalog()]);
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (p: Product) => {
    try {
      await apiFetch(`/api/seller/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: p.is_active ? 0 : 1 }),
      });
      onToast(
        p.is_active
          ? isAm
            ? 'ምርቱ ከገበያው ላይ ታግዷል'
            : 'Listing paused from storefront'
          : isAm
          ? 'ምርቱ በገበያው ላይ ነቅቷል'
          : 'Listing published to storefront'
      );
      await Promise.all([loadData(), onRefreshCatalog()]);
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleDeliveryRuleChange = async (
    productId: number,
    delivery_type: string,
    custom_delivery_fee?: number | null
  ) => {
    try {
      await apiFetch(`/api/seller/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ delivery_type, custom_delivery_fee }),
      });
      onToast(isAm ? 'የመላኪያ ደንብ ተዘምኗል' : 'Delivery rule updated');
      await Promise.all([loadData(), onRefreshCatalog()]);
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (filter === 'waiting') {
      return o.items.some((i) => i.item_status === 'waiting_seller_shipment');
    }
    if (filter === 'fleet') {
      return o.items.some((i) =>
        ['unassigned', 'assigned', 'picked_up', 'on_the_way', 'pending_approval', 'shipped', 'delivered'].includes(
          i.item_status
        )
      );
    }
    return true;
  });

  const isPlatformSeller = user.role === 'admin';
  const displayShopName = user.shop?.shop_name || user.name;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {user.shop?.logo_url ? (
            <img
              src={user.shop.logo_url}
              alt={displayShopName}
              className="w-12 h-12 rounded-xl object-cover border border-neutral-200 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center shrink-0 border border-[#FED7AA]">
              <Store className="w-6 h-6" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-neutral-900">
                {isPlatformSeller ? t('seller.flagshipTitle') : displayShopName}
              </h1>
              {user.shop && (
                user.shop.is_verified ? (
                  <span className="px-2 py-0.5 rounded bg-[#FFF7ED] text-[#C2410C] text-[11px] font-semibold inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {isAm ? 'የተረጋገጠ ሱቅ' : 'Verified Shop'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[11px] font-semibold">
                    {tStatus('Pending Verification', lang)}
                  </span>
                )
              )}
              {user.shop?.status === 'paused' && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-semibold">
                  {isAm ? 'ሱቁ ቆሟል' : 'Shop Paused'}
                </span>
              )}
            </div>
            <p className="text-sm text-neutral-500 mt-0.5">
              {user.shop?.pickup_address
                ? `${extra.agent.pickupLabel} ${user.shop.pickup_address} · `
                : ''}
              {isPlatformSeller
                ? isAm
                  ? 'ምርቶች በአይሶው ገበያ መላኪያ ይላካሉ (በሚስጥር ኮድ የተረጋገጠ)'
                  : 'Listings ship via iSaw market Fleet (secret-code verified)'
                : isAm
                ? 'ትዕዛዞችን አሽገው ለአይሶው ገበያ መልእክተኛ ያስረክቡ (የገዢ ስልክ እና አድራሻ የተጠበቀ ነው)'
                : 'Pack orders & hand off to iSaw market Fleet (buyer contact & address protected)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTab('dashboard')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'dashboard' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('seller.tabDashboard')}
            </button>
            <button
              type="button"
              onClick={() => setTab('shipments')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'shipments' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('seller.tabShipments')}
            </button>
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'products' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('seller.tabProducts', { count: products.length })}
            </button>
            <button
              type="button"
              onClick={() => setTab('rfqs')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'rfqs' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('seller.tabRfqs', { count: sellerRfqs.length })}
            </button>
            <button
              type="button"
              onClick={() => setTab('inquiries')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'inquiries' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {t('seller.tabInquiries', { count: inquiries.length })}
            </button>
            <button
              type="button"
              onClick={() => setTab('payouts')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'payouts' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {isAm ? 'የአደራ ክፍያ' : 'Escrow'}
              {(payoutsData?.summary.ready_count || 0) > 0
                ? ` (${payoutsData!.summary.ready_count})`
                : ''}
            </button>
            {user.shop && (
              <button
                type="button"
                onClick={() => setTab('shop')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === 'shop' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {isAm ? 'የሱቅ መገለጫ' : 'Shop Profile'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {isAm ? 'ምርት ፍጠር' : 'Create Product'}
          </button>

          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:border-[#EA580C] cursor-pointer shrink-0"
            title={sExtra.refreshBtn}
            aria-label={sExtra.refreshBtn}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {tab === 'dashboard' ? (
        <SellerDashboardTab
          analytics={analytics}
          loading={loading}
          days={analyticsDays}
          onDaysChange={setAnalyticsDays}
          onGoToShipments={(nextFilter) => {
            if (nextFilter) setFilter(nextFilter);
            setTab('shipments');
          }}
          onGoToProducts={() => setTab('products')}
          onCreateProduct={openCreateModal}
        />
      ) : tab === 'shipments' ? (
        <div className="space-y-4">
          {/* Filter tabs */}
          <div className="flex items-center gap-2">
            {(['all', 'waiting', 'fleet'] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setFilter(fl)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  filter === fl
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                {fl === 'all'
                  ? isAm
                    ? 'ሁሉም ትዕዛዞች'
                    : 'All Orders'
                  : fl === 'waiting'
                  ? isAm
                    ? 'ለመታሸግ የሚጠብቁ'
                    : 'Need to Pack'
                  : isAm
                  ? 'በመላኪያ / የደረሱ'
                  : 'In Fleet / Delivered'}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              {isAm ? 'በዚህ ዝርዝር ውስጥ ትዕዛዝ የለም።' : 'No orders in this queue.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-neutral-200 rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-neutral-900">
                        {isAm ? `ትዕዛዝ #${order.id}` : `Order #${order.id}`}
                      </span>
                      {order.privacy_protected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF7ED] border border-[#FED7AA] text-[11px] font-semibold text-[#C2410C]">
                          <ShieldCheck className="w-3 h-3" />
                          {isAm ? 'የገዢ ማንነት የተጠበቀ' : 'Buyer Identity Protected'}
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-500">
                          {order.buyer_name} ({order.buyer_phone})
                        </span>
                      )}
                      <span className="text-xs text-neutral-500">
                        · {formatDateTime(order.created_at)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-neutral-700">
                      {tPaymentMethod(order.payment_method, lang)} · {tStatus(order.payment_status, lang)}
                    </div>
                  </div>

                  <div className="px-5 py-2.5 bg-neutral-50/40 border-b border-neutral-100 text-xs text-neutral-600 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                      {order.privacy_protected ? (
                        <span>
                          {isAm ? 'የመድረሻ ዞን፦ ' : 'Destination Zone: '}
                          <strong className="text-neutral-900">
                            {tPlace(order.city, lang)}
                            {order.subcity_region ? ` · ${tPlace(order.subcity_region, lang)}` : ''}
                          </strong>
                        </span>
                      ) : (
                        <span>
                          {tPlace(order.city, lang)}
                          {order.subcity_region ? `፣ ${tPlace(order.subcity_region, lang)}` : ''} —{' '}
                          {order.specific_address}
                        </span>
                      )}
                    </div>
                    {order.privacy_protected && (
                      <span className="text-[11px] text-neutral-500">
                        {isAm
                          ? 'ልዩ አድራሻ እና ስልክ ለተመደበው የአይሶው ገበያ መልእክተኛ ብቻ ይታያል'
                          : 'Street address & phone shared only with assigned iSaw market Fleet Agent'}
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-neutral-100">
                    {order.items.map((item) => {
                      const canRequestPickup = item.item_status === 'waiting_seller_shipment';
                      return (
                        <div
                          key={item.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5">
                            <div className="font-semibold text-sm text-neutral-900">
                              {item.product_name}
                            </div>
                            <div className="text-xs text-neutral-500 flex items-center gap-2 flex-wrap">
                              <span>
                                {extra.tracker.qtyPrefix} {item.quantity}
                              </span>
                              <span>·</span>
                              <span
                                className={`px-2 py-0.5 rounded border font-semibold ${statusBadgeStyle(
                                  item.item_status
                                )}`}
                              >
                                {tStatus(item.item_status, lang)}
                              </span>
                              {item.agent_name && (
                                <span className="inline-flex items-center gap-1 text-[#C2410C] font-semibold">
                                  · {isAm ? 'መልእክተኛ፦' : 'Fleet Agent:'} {item.agent_name}
                                </span>
                              )}
                            </div>
                            {item.seller_pickup_address && (
                              <div className="text-[11px] text-neutral-500">
                                {extra.agent.pickupLabel}{' '}
                                <span className="text-neutral-700 font-medium">{item.seller_pickup_address}</span>
                                {item.seller_pickup_note
                                  ? ` · ${isAm ? 'ማስታወሻ፦' : 'Note:'} ${item.seller_pickup_note}`
                                  : ''}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                              {formatETB(item.price_at_purchase * item.quantity, lang)}
                            </span>
                            {canRequestPickup && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenPickupModal(order.id, item.id, item.product_name, item.quantity)
                                }
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                              >
                                <Truck className="w-3.5 h-3.5" />
                                {sExtra.markPackedBtn}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'products' ? (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 px-4">{extra.seller.payouts.colProduct}</th>
                    <th className="py-3 px-4">{isAm ? 'ዋጋ' : 'Price'}</th>
                    <th className="py-3 px-4">{isAm ? 'ክምችት' : 'Stock'}</th>
                    <th className="py-3 px-4">{isAm ? 'የመላኪያ ደንብ' : 'Delivery Rule'}</th>
                    <th className="py-3 px-4">{isAm ? 'ሁኔታ' : 'Status'}</th>
                    <th className="py-3 px-4 text-right">{isAm ? 'ተግባራት' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {products.map((p) => {
                    const pName = isAm && p.name_am ? p.name_am : p.name_en;
                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-neutral-50/70 ${p.is_active ? '' : 'opacity-60'}`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.main_image}
                              alt={pName}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-neutral-900 truncate max-w-[220px]">
                                {pName}
                              </div>
                              <div className="text-xs text-neutral-500">
                                {catLabel(p.category)} ·{' '}
                                {isAm ? `ዝቅተኛ ትዕዛዝ ${p.moq || 1}` : `MOQ ${p.moq || 1}`}{' '}
                                {tUnit(p.unit_label || 'piece', lang)} ·{' '}
                                {isAm
                                  ? `መድረሻ ${p.lead_time_days || 3} ቀን`
                                  : `Lead ${p.lead_time_days || 3}d`}
                                {p.discounts.length > 0
                                  ? isAm
                                    ? ` · ${p.discounts.length} የጅምላ እርከን`
                                    : ` · ${p.discounts.length} bulk tier(s)`
                                  : ''}
                                {p.tiktok_url
                                  ? isAm
                                    ? ' · የቲክቶክ ቪዲዮ'
                                    : ' · TikTok video'
                                  : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold tabular-nums whitespace-nowrap">
                          {formatETB(p.base_price, lang)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums">{p.stock_qty}</td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <select
                              value={p.delivery_type}
                              onChange={(e) =>
                                handleDeliveryRuleChange(
                                  p.id,
                                  e.target.value,
                                  e.target.value === 'custom' ? p.custom_delivery_fee ?? 100 : null
                                )
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                            >
                              {(['platform', 'free', 'custom', 'cod_only'] as const)
                                .filter((k) => isPlatformSeller || k !== 'cod_only')
                                .map((k) => (
                                  <option key={k} value={k}>
                                    {tDeliveryType(k, lang)}
                                  </option>
                                ))}
                            </select>
                            {p.delivery_type === 'custom' && (
                              <input
                                type="number"
                                min={0}
                                defaultValue={p.custom_delivery_fee ?? 0}
                                onBlur={(e) => {
                                  const val = Number(e.target.value);
                                  if (Number.isFinite(val) && val !== p.custom_delivery_fee) {
                                    handleDeliveryRuleChange(p.id, 'custom', val);
                                  }
                                }}
                                aria-label={isAm ? 'ብጁ የመላኪያ ክፍያ በብር' : 'Custom delivery fee in ETB'}
                                className="w-20 px-2 py-1 text-xs font-mono rounded-lg border border-neutral-200 bg-white"
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-xs font-semibold ${
                              p.is_active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                            }`}
                          >
                            {p.is_active ? tStatus('Live', lang) : tStatus('Paused', lang)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              {sExtra.editBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleProductActive(p)}
                              className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:border-neutral-400 cursor-pointer"
                              title={p.is_active ? sExtra.pauseBtn : sExtra.activateBtn}
                            >
                              {p.is_active ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {products.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-neutral-500">
                        <Package className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
                        {isAm
                          ? 'እስካሁን ምርት የለም። የመጀመሪያ እቃዎን ለመልቀቅ «ምርት ፍጠር» የሚለውን ይጫኑ።'
                          : 'No listings yet. Click "Create Product" to publish your first item.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === 'rfqs' ? (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900">
                {isAm ? 'የገዢ የጅምላ ግዢ ጥያቄዎች' : 'Buyer Sourcing Requests (RFQs)'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {isAm
                  ? 'በአይሶው ገበያ የንግድ ዋስትና የጅምላ ዋጋ፣ ዝቅተኛ ትዕዛዝ እና የመድረሻ ጊዜ በመስጠት ትዕዛዞችን ያሸንፉ።'
                  : 'Quote wholesale pricing, MOQ, and lead time to win bulk orders under iSaw market Trade Assurance.'}
              </p>
            </div>
          </div>

          {sellerRfqs.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
              {isAm ? 'በአሁኑ ጊዜ ክፍት የገዢ የዋጋ ጥያቄ የለም።' : 'No open buyer RFQs available right now.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sellerRfqs.map((rfq) => (
                <div
                  key={rfq.id}
                  className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-[#C2410C]">
                        #{rfq.id} · {catLabel(rfq.category)} · {isAm ? 'መድረሻ' : 'Ship to'}{' '}
                        {tPlace(rfq.destination_city, lang)}
                      </div>
                      <h3 className="font-display text-base font-bold text-neutral-900 mt-0.5">
                        {rfq.title}
                      </h3>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {extra.agent.buyerLabel} {rfq.buyer_name} · {extra.tracker.qtyPrefix}{' '}
                        <strong className="font-mono text-neutral-900">
                          {rfq.quantity} {tUnit(rfq.unit_label, lang)}
                        </strong>
                        {rfq.target_unit_price
                          ? ` · ${isAm ? 'የታሰበ ዋጋ' : 'Target'} ${formatETB(rfq.target_unit_price, lang)}/${tUnit(rfq.unit_label, lang)}`
                          : ''}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                      {tStatus(rfq.status, lang)}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-600 leading-relaxed">{rfq.details}</p>

                  {rfq.my_quote && (
                    <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs space-y-1">
                      <div className="font-semibold text-[#C2410C] flex items-center justify-between">
                        <span>
                          {isAm ? 'የእርስዎ ዋጋ' : 'Your Quote'} ({tStatus(rfq.my_quote.status, lang)})
                        </span>
                        <span className="font-mono">
                          {formatETB(rfq.my_quote.quoted_unit_price, lang)}/{tUnit(rfq.unit_label, lang)}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-600">
                        {extra.storefront.minOrderLabel} {rfq.my_quote.moq} · {extra.storefront.leadTimeLabel}{' '}
                        {rfq.my_quote.lead_time_days} {extra.storefront.daysSuffix}
                        {rfq.my_quote.product_name
                          ? ` · ${extra.storefront.linkedSku} ${rfq.my_quote.product_name}`
                          : ''}
                      </div>
                    </div>
                  )}

                  {(rfq.status === 'open' || rfq.status === 'quoted') &&
                    (!rfq.my_quote || rfq.my_quote.status === 'pending') && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => openQuoteModal(rfq)}
                          className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                        >
                          {rfq.my_quote
                            ? isAm
                              ? 'ዋጋውን አዘምን'
                              : 'Update Quote'
                            : sExtra.submitQuoteBtn}
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'inquiries' ? (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-5">
            <h2 className="font-display text-lg font-bold text-neutral-900">
              {isAm ? 'የገዢ ጥያቄዎች እና ቀጥታ መልዕክቶች' : 'Buyer Inquiries & Direct Messages'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isAm
                ? 'ስለ ዝቅተኛ ትዕዛዝ፣ ቅናሾች እና መላኪያ ለሚጠይቁ የጅምላ ገዢዎች በቀጥታ ይመልሱ። የአደራ ክፍያን ለመጠበቅ ከግዢ በፊት ስልክ ቁጥር ወይም ውጫዊ አድራሻ ማጋራት አይፈቀድም።'
                : 'Respond directly to wholesale buyers asking about MOQ, discounts, and delivery schedules. Sharing phone numbers, bank accounts, or external chat links before checkout is blocked to protect Trade Assurance Escrow.'}
            </p>
          </div>

          {inquiries.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
              {isAm ? 'እስካሁን የገዢ ጥያቄ የለም።' : 'No buyer inquiries yet.'}
            </div>
          ) : (
            <div className="space-y-4">
              {inquiries.map((thread) => (
                <div
                  key={thread.id}
                  className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">{thread.subject}</h3>
                      <p className="text-xs text-neutral-500">
                        {extra.storefront.buyerPrefix} {thread.buyer_name}
                        {thread.product_name
                          ? ` · ${extra.seller.payouts.colProduct}: ${thread.product_name}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget({
                            inquiryId: thread.id,
                            reportedUserId:
                              thread.seller_id === user.id ? thread.buyer_id : thread.seller_id,
                            label:
                              thread.seller_id === user.id
                                ? thread.buyer_name
                                : thread.shop_name || thread.seller_name,
                          });
                          setReportReason('Buyer asked to finish payment outside iSaw market Escrow');
                          setReportDetails('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-600 hover:border-red-300 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        {extra.storefront.reportOffPlatform}
                      </button>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
                        {tStatus(thread.status, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {thread.messages.map((m) => {
                      const isMine = m.sender_id === user.id;
                      const roleText =
                        isAm
                          ? m.sender_role === 'admin'
                            ? extra.account.roleAdmin
                            : m.sender_role === 'agent'
                            ? extra.account.roleAgent
                            : extra.account.roleBuyerSeller
                          : m.sender_role;
                      return (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl text-xs max-w-[85%] ${
                            isMine
                              ? 'ml-auto bg-[#FFF7ED] text-neutral-900'
                              : 'bg-neutral-100 text-neutral-800'
                          }`}
                        >
                          <div className="text-[10px] font-semibold text-neutral-500 mb-0.5">
                            {m.sender_name} · {roleText}
                          </div>
                          <div className="whitespace-pre-line">{m.message}</div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      value={replyDrafts[thread.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleReplyInquiry(thread.id);
                        }
                      }}
                      placeholder={extra.storefront.replyPlaceholder}
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                    />
                    <button
                      type="button"
                      disabled={sendingReplyId === thread.id}
                      onClick={() => handleReplyInquiry(thread.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {extra.storefront.sendBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'payouts' ? (
        <SellerPayoutsTab
          data={payoutsData}
          loading={loading}
          onRefresh={loadData}
          onUserUpdate={onUserUpdate}
          onToast={onToast}
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900">
                {isAm ? 'የሱቅ መገለጫ እና ቅንብሮች' : 'Shop Profile & Store Settings'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {isAm
                  ? 'ገዢዎች ሱቅዎን እንዴት እንደሚያዩ እና የአይሶው ገበያ መልእክተኞች እቃውን ከየት እንደሚወስዱ ያስተካክሉ።'
                  : 'Configure how buyers see your store and where iSaw market Fleet Agents pick up packed orders.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-500">
                {isAm ? 'የሱቅ ሁኔታ፦' : 'Store Visibility:'}
              </span>
              <select
                value={shopStatus}
                onChange={(e) => setShopStatus(e.target.value === 'paused' ? 'paused' : 'active')}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
              >
                <option value="active">
                  {isAm ? 'ክፍት (በገበያው ላይ ይታያል)' : 'Active (Live in Marketplace)'}
                </option>
                <option value="paused">
                  {isAm ? 'የቆመ (የሱቅ ምርቶችን ደብቅ)' : 'Paused (Hide Storefront Listings)'}
                </option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {shopLogoUrl ? (
              <img
                src={shopLogoUrl}
                alt={shopName}
                className="w-16 h-16 rounded-xl object-cover border border-neutral-200 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 flex items-center justify-center text-neutral-400 shrink-0">
                <Store className="w-6 h-6" />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EA580C] text-xs font-semibold text-[#C2410C] hover:bg-[#FFF7ED] cursor-pointer">
                {uploadingLogo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {uploadingLogo
                    ? ft.saving
                    : isAm
                    ? 'የሱቅ ሎጎ ቀይር'
                    : 'Change Shop Logo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingLogo}
                  onChange={handleShopLogoUpload}
                  className="hidden"
                />
              </label>
              {shopLogoUrl && (
                <button
                  type="button"
                  onClick={() => setShopLogoUrl('')}
                  className="block text-[11px] text-neutral-500 hover:text-red-600 cursor-pointer"
                >
                  {isAm ? 'ሎጎ አስወግድ' : 'Remove logo'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerShopNameLabel}
              </label>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerCategoryLabel}
              </label>
              <select
                value={shopCategory}
                onChange={(e) => setShopCategory(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {catLabel(c)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerCityLabel}
              </label>
              <select
                value={shopCity}
                onChange={(e) => setShopCity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {tPlace(c, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {shopCity === 'Addis Ababa' ? f.sellerSubcityLabel : f.sellerRegionLabel}
              </label>
              {shopCity === 'Addis Ababa' ? (
                <select
                  value={shopSubcity}
                  onChange={(e) => setShopSubcity(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {ADDIS_SUBCITIES.map((s) => (
                    <option key={s} value={s}>
                      {tPlace(s, lang)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={shopSubcity}
                  onChange={(e) => setShopSubcity(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerPickupAddrLabel}
              </label>
              <input
                value={shopPickupAddress}
                onChange={(e) => setShopPickupAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {f.sellerContactPhoneLabel}
              </label>
              <input
                value={shopContactPhone}
                onChange={(e) => setShopContactPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {f.sellerBioLabel}
            </label>
            <textarea
              value={shopDescription}
              onChange={(e) => setShopDescription(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          {shopError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {shopError}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingShop}
              onClick={handleSaveShopProfile}
              className="px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
            >
              {savingShop ? ft.saving : ft.saveChanges}
            </button>
          </div>
        </div>
      )}

      {/* Request Fleet Pickup Modal */}
      {pickupTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {isAm ? 'የአይሶው ገበያ መልእክተኛ መውሰጃ ጠይቅ' : 'Request iSaw market Fleet Pickup'}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {isAm ? `ትዕዛዝ #${pickupTarget.orderId}` : `Order #${pickupTarget.orderId}`} ·{' '}
                  {pickupTarget.productName} ({extra.tracker.qtyPrefix} {pickupTarget.quantity})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickupTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED]/70 border border-[#FED7AA] text-xs text-[#C2410C] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isAm
                  ? 'የአይሶው ገበያ መልእክተኛ እሽጉን ከሱቅዎ ተቀብሎ በሚስጥራዊ ኮድ ለገዢው ያደርሳል።'
                  : 'An iSaw market Fleet Agent will collect this parcel from your store and deliver it directly to the buyer using secret-code verification.'}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  {isAm ? 'የሻጭ ሱቅ / መጋዘን መውሰጃ አድራሻ *' : 'Seller Store / Warehouse Pickup Address *'}
                </label>
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder={
                    isAm
                      ? 'ለምሳሌ፡ ቂርቆስ፣ አፍሪካ ጎዳና፣ ቴክ ፕላዛ 2ኛ ፎቅ ሱቅ #14'
                      : 'e.g. Kirkos, Africa Ave, Tech Plaza 2F Shop #14'
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  {isAm
                    ? 'ለመልእክተኛው መመሪያ (አማራጭ)'
                    : 'Pickup Instructions for Agent (optional)'}
                </label>
                <textarea
                  value={pickupNote}
                  onChange={(e) => setPickupNote(e.target.value)}
                  rows={2}
                  placeholder={
                    isAm
                      ? 'ለምሳሌ፡ እሽጉ በመቀበያ ጠረጴዛ ላይ ተዘጋጅቷል፣ የሱቁን ሃላፊ ይጠይቁ'
                      : 'e.g. Package sealed at front desk, ask for store manager'
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPickupTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {ft.cancel}
              </button>
              <button
                type="button"
                disabled={pickupBusy}
                onClick={handleConfirmReadyForPickup}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {pickupBusy
                  ? isAm
                    ? 'መልእክተኛ በመላክ ላይ...'
                    : 'Dispatching Fleet...'
                  : isAm
                  ? 'ለመውሰድ ዝግጁ መሆኑን አረጋግጥ'
                  : 'Confirm Ready for Pickup'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-neutral-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-white">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {editingProductId ? f.sellerEditProductTitle : f.sellerCreateProductTitle}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5">
                  {isPlatformSeller ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C2410C]" />
                      {isAm
                        ? 'በአይሶው ገበያ ዋና መላኪያ (ባለ 6-ፊደል ሚስጥራዊ ኮድ) ይላካል'
                        : 'Dispatches via iSaw market Platform Fleet (6-char secret code)'}
                    </>
                  ) : (
                    <>
                      <Store className="w-3.5 h-3.5 text-amber-700" />
                      {isAm
                        ? `ከ ${displayShopName} ተወስዶ በአይሶው ገበያ መልእክተኛ ይደርሳል`
                        : `Collected from ${displayShopName} & delivered by iSaw market Fleet (buyer address protected)`}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Product Photos */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-neutral-700">
                    {f.sellerProductPhotosLabel}
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EA580C] text-xs font-semibold text-[#C2410C] hover:bg-[#FFF7ED] cursor-pointer">
                    {uploadingImg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingImg ? ft.saving : f.sellerUploadPhotoBtn}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingImg}
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Selected Thumbnails */}
                <div className="flex items-center gap-2.5 flex-wrap">
                  {form.images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className={`relative w-20 h-16 rounded-lg overflow-hidden border-2 bg-neutral-100 group ${
                        idx === 0 ? 'border-[#EA580C]' : 'border-neutral-200'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`${isAm ? 'ምስል' : 'Listing preview'} ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onClick={() => {
                          if (idx > 0) {
                            setForm((prev) => ({
                              ...prev,
                              images: [url, ...prev.images.filter((_, i) => i !== idx)],
                            }));
                          }
                        }}
                        className="w-full h-full object-cover cursor-pointer"
                        title={
                          idx === 0
                            ? isAm
                              ? 'ዋና ፎቶ'
                              : 'Primary photo'
                            : isAm
                            ? 'ዋና ለማድረግ ጠቅ ያድርጉ'
                            : 'Click to make primary'
                        }
                      />
                      {idx === 0 && (
                        <span className="absolute bottom-0 inset-x-0 bg-[#EA580C]/90 text-white text-[9px] font-semibold text-center py-0.5">
                          {isAm ? 'ዋና' : 'Main'}
                        </span>
                      )}
                      {form.images.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          aria-label={extra.cartDest.removeBtn}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Preset Quick Pick + URL Input */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-neutral-400 mr-1">
                    {isAm ? 'ፈጣን ምርጫዎች፦' : 'Quick presets:'}
                  </span>
                  {PRESET_PRODUCT_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          images: prev.images.includes(preset.url)
                            ? [preset.url, ...prev.images.filter((u) => u !== preset.url)]
                            : [preset.url, ...prev.images].slice(0, 5),
                        }))
                      }
                      className="px-2 py-1 rounded border border-neutral-200 text-[11px] text-neutral-600 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                    >
                      {presetLabel(preset.label)}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder={
                      isAm ? 'ወይም የምስል ሊንክ ያስገቡ (/assets/... ወይም https://...)' : 'Or paste image URL (/assets/... or https://...)'
                    }
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-neutral-200"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] cursor-pointer"
                  >
                    {isAm ? 'ሊንክ ጨምር' : 'Add URL'}
                  </button>
                </div>
              </div>

              {/* Optional TikTok Video Link */}
              <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#C2410C]" />
                    <span>{f.sellerTiktokLabel}</span>
                  </label>
                  {form.tiktok_url && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, tiktok_url: '' }))}
                      className="text-[11px] font-medium text-neutral-500 hover:text-red-600 cursor-pointer"
                    >
                      {isAm ? 'አጽዳ' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={form.tiktok_url}
                  onChange={(e) => setForm((prev) => ({ ...prev, tiktok_url: e.target.value }))}
                  placeholder="https://www.tiktok.com/@yourshop/video/..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                />
                <p className="text-[11px] text-neutral-500">
                  {isAm
                    ? 'ገዢዎች የምርቱን ዝርዝር በገጹ ላይ እንዲመለከቱ የቲክቶክ ቪዲዮ ሊንክ ያያይዙ።'
                    : 'Attach a TikTok demo or showcase link so buyers can watch product details on the listing page.'}
                </p>
                {form.tiktok_url.trim() && !getSafeTikTokUrl(form.tiktok_url) && (
                  <p className="text-[11px] font-medium text-red-600">
                    {isAm
                      ? 'እባክዎ ትክክለኛ የቲክቶክ ሊንክ ያስገቡ (tiktok.com ወይም vm.tiktok.com)።'
                      : 'Please enter a valid TikTok URL (tiktok.com or vm.tiktok.com).'}
                  </p>
                )}
              </div>

              {/* Names + AI Bilingual Auto-Draft */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-neutral-700">
                    {f.sellerTitleDetailsLabel}
                  </label>
                  <button
                    type="button"
                    disabled={draftingAi}
                    onClick={handleAutoDraftAi}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px] font-semibold text-[#C2410C] hover:bg-[#FFEDD5] cursor-pointer disabled:opacity-50"
                  >
                    {draftingAi ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    {draftingAi
                      ? isAm
                        ? 'በማዘጋጀት ላይ...'
                        : 'Drafting...'
                      : isAm
                      ? 'ዝርዝር እና አማርኛውን በራስ ሙላ'
                      : 'Auto-fill Specs & Amharic'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={form.name_en}
                    onChange={(e) => setForm((prev) => ({ ...prev, name_en: e.target.value }))}
                    placeholder={f.sellerNameEnPlaceholder}
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                  <input
                    value={form.name_am}
                    onChange={(e) => setForm((prev) => ({ ...prev, name_am: e.target.value }))}
                    placeholder={f.sellerNameAmPlaceholder}
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <textarea
                  value={form.description_en}
                  onChange={(e) => setForm((prev) => ({ ...prev, description_en: e.target.value }))}
                  placeholder={f.sellerDescEnPlaceholder}
                  rows={3}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />

                <textarea
                  value={form.description_am}
                  onChange={(e) => setForm((prev) => ({ ...prev, description_am: e.target.value }))}
                  placeholder={f.sellerDescAmPlaceholder}
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              {/* Price, Stock, Category, Condition */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                    {f.sellerPriceLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.base_price}
                    onChange={(e) => setForm((prev) => ({ ...prev, base_price: e.target.value }))}
                    placeholder="25000"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                    {f.sellerStockLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.stock_qty}
                    onChange={(e) => setForm((prev) => ({ ...prev, stock_qty: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                    {f.rfqCategoryLabel}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {catLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                    {f.sellerConditionLabel}
                  </label>
                  <select
                    value={form.condition}
                    onChange={(e) => setForm((prev) => ({ ...prev, condition: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    {PRODUCT_CONDITIONS.map((cond) => (
                      <option key={cond} value={cond}>
                        {condLabel(cond)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Wholesale B2B Terms: MOQ, Unit, Lead Time, Supply Ability */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/60">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerMoqLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.moq}
                    onChange={(e) => setForm((prev) => ({ ...prev, moq: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-neutral-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerUnitLabel}
                  </label>
                  <select
                    value={form.unit_label}
                    onChange={(e) => setForm((prev) => ({ ...prev, unit_label: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    {['piece', 'set', 'carton', 'kg', 'box', 'pack'].map((u) => (
                      <option key={u} value={u}>
                        {tUnit(u, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerLeadDaysLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.lead_time_days}
                    onChange={(e) => setForm((prev) => ({ ...prev, lead_time_days: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-neutral-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerSupplyAbilityLabel}
                  </label>
                  <input
                    value={form.supply_ability}
                    onChange={(e) => setForm((prev) => ({ ...prev, supply_ability: e.target.value }))}
                    placeholder={isAm ? '500 ፍሬ / በወር' : '500 units / mo'}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                  />
                </div>
              </div>

              {/* Delivery Rule */}
              <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-3">
                <div className="text-xs font-semibold text-neutral-700">
                  {f.sellerDeliveryRuleLabel}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={form.delivery_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        delivery_type: e.target.value as 'platform' | 'free' | 'custom' | 'cod_only',
                      }))
                    }
                    className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="platform">
                      {isAm
                        ? 'መደበኛ የዞን ዋጋ (አዲስ አበባ 40–70 / ክልል 150–350 ብር)'
                        : 'Standard Zone Rate (Addis 40–70 / Regional 150–350)'}
                    </option>
                    <option value="free">
                      {isAm ? 'ነፃ መላኪያ (0 ብር)' : 'Free Delivery (0 ETB)'}
                    </option>
                    <option value="custom">{tDeliveryType('custom', lang)}</option>
                    {isPlatformSeller && (
                      <option value="cod_only">{tDeliveryType('cod_only', lang)}</option>
                    )}
                  </select>

                  {form.delivery_type === 'custom' && (
                    <input
                      type="number"
                      min={0}
                      value={form.custom_delivery_fee}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, custom_delivery_fee: e.target.value }))
                      }
                      placeholder={isAm ? 'የተወሰነ የመላኪያ ክፍያ (ብር)' : 'Custom Fee (ETB)'}
                      className="px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white"
                    />
                  )}
                </div>
                {!isPlatformSeller && (
                  <p className="text-[11px] text-neutral-500">
                    {isAm
                      ? 'የሱቅ ትዕዛዞች ከመላካቸው በፊት የቴሌብር ወይም የንግድ ባንክ የአደራ ክፍያ ይጠይቃሉ።'
                      : 'Shop orders require upfront Telebirr or CBE escrow payment before Fleet dispatch (Cash on Delivery is available only for Admin Flagship items).'}
                  </p>
                )}
              </div>

              {/* Bulk Quantity Discounts */}
              <div className="p-4 rounded-xl border border-neutral-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-neutral-700">
                      {f.sellerDiscountsLabel}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {isAm
                        ? 'ገዢዎች የዘንቢል ብዛት ሲጨምሩ በራሱ ይተገበራል'
                        : 'Automatically applied when buyers increase bag quantity'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDiscountTier}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-semibold text-[#C2410C] hover:border-[#EA580C] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isAm ? 'እርከን ጨምር' : 'Add Tier'}
                  </button>
                </div>

                {form.discounts.length > 0 && (
                  <div className="space-y-2">
                    {form.discounts.map((tier, idx) => {
                      const base = Number(form.base_price) || 0;
                      const pct = Number(tier.discount_percent) || 0;
                      const previewUnit = base > 0 ? base * (1 - pct / 100) : 0;
                      return (
                        <div key={idx} className="flex flex-wrap items-center gap-2 text-xs">
                          <input
                            type="number"
                            min={2}
                            value={tier.min_qty}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                discounts: prev.discounts.map((d, i) =>
                                  i === idx ? { ...d, min_qty: e.target.value } : d
                                ),
                              }))
                            }
                            placeholder={isAm ? 'ዝቅተኛ ብዛት' : 'Min qty'}
                            className="w-20 px-2.5 py-1.5 font-mono rounded-lg border border-neutral-200"
                          />
                          <span className="text-neutral-400">{isAm ? 'እስከ' : 'to'}</span>
                          <input
                            type="number"
                            min={2}
                            value={tier.max_qty}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                discounts: prev.discounts.map((d, i) =>
                                  i === idx ? { ...d, max_qty: e.target.value } : d
                                ),
                              }))
                            }
                            placeholder={isAm ? 'ከፍተኛ (ወይም ክፍት)' : 'Max (or empty)'}
                            className="w-28 px-2.5 py-1.5 font-mono rounded-lg border border-neutral-200"
                          />
                          <input
                            type="number"
                            min={1}
                            max={80}
                            value={tier.discount_percent}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                discounts: prev.discounts.map((d, i) =>
                                  i === idx ? { ...d, discount_percent: e.target.value } : d
                                ),
                              }))
                            }
                            placeholder={isAm ? '% ቅናሽ' : '% off'}
                            className="w-20 px-2.5 py-1.5 font-mono rounded-lg border border-neutral-200"
                          />
                          <span className="text-neutral-500">{isAm ? '% ቅናሽ' : '% off'}</span>
                          {previewUnit > 0 && (
                            <span className="font-mono text-[#C2410C] font-semibold">
                              ({formatETB(previewUnit, lang)}/{isAm ? 'ፍሬ' : 'ea'})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                discounts: prev.discounts.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer ml-auto"
                            aria-label={extra.cartDest.removeBtn}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {ft.cancel}
              </button>
              <button
                type="button"
                disabled={savingProduct}
                onClick={handleSaveProduct}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {savingProduct
                  ? ft.saving
                  : editingProductId
                  ? ft.saveChanges
                  : f.sellerPublishProductBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit RFQ Quote Modal */}
      {quoteTargetRfq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  {isAm ? `ለግዢ ጥያቄ #${quoteTargetRfq.id} ዋጋ ስጥ` : `Quote RFQ #${quoteTargetRfq.id}`}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {quoteTargetRfq.title} · {isAm ? 'ገዢው የሚፈልገው' : 'Buyer wants'}{' '}
                  {quoteTargetRfq.quantity} {tUnit(quoteTargetRfq.unit_label, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteTargetRfq(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quoteError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {quoteError}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerQuoteUnitPriceLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={quotePrice}
                    onChange={(e) => setQuotePrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerMoqLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={quoteMoq}
                    onChange={(e) => setQuoteMoq(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    {f.sellerLeadDaysLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={quoteLeadDays}
                    onChange={(e) => setQuoteLeadDays(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                  {f.sellerQuoteLinkProductLabel}
                </label>
                <select
                  value={quoteProductId}
                  onChange={(e) => setQuoteProductId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                >
                  <option value="">--</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {(isAm && p.name_am ? p.name_am : p.name_en)} ({formatETB(p.base_price, lang)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                  {f.sellerQuoteNoteLabel}
                </label>
                <textarea
                  rows={2}
                  value={quoteNote}
                  onChange={(e) => setQuoteNote(e.target.value)}
                  placeholder={f.sellerQuoteNoteLabel}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200"
                />
              </div>

              <div className="p-2.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px] text-[#C2410C] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {isAm
                    ? 'ክፍያዎ በአይሶው ገበያ የአደራ ክፍያ እንዲጠበቅ ስልክ ቁጥር፣ የባንክ አካውንት ወይም የቴሌግራም መለያ ያላቸው የዋጋ ግምቶች በራስ ሰር ይታገዳሉ።'
                    : 'Keep payouts protected in iSaw market Escrow — quotes containing phone numbers, bank accounts, or Telegram handles are automatically blocked.'}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuoteTargetRfq(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {ft.cancel}
              </button>
              <button
                type="button"
                disabled={submittingQuote}
                onClick={handleSubmitQuote}
                className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
              >
                {submittingQuote ? ft.submitting : f.sellerQuoteBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Off-Platform Deal Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                <div>
                  <h3 className="font-display text-base font-bold text-neutral-900">
                    {f.reportTitle}
                  </h3>
                  <p className="text-xs text-neutral-500">{reportTarget.label}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-neutral-600">
              {extra.storefront.reportOffPlatformWarning}
            </p>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                {f.reportReasonLabel}
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
              >
                <option value="Buyer asked to finish payment outside iSaw market Escrow">
                  {isAm
                    ? 'ገዢው ከአይሶው ገበያ የአደራ ክፍያ ውጪ እንድከፍል ጠይቋል'
                    : 'Buyer asked to finish payment outside iSaw market Escrow'}
                </option>
                <option value="Shared phone number or Telegram/WhatsApp to bypass platform">
                  {isAm
                    ? 'መድረኩን ለማለፍ ስልክ ቁጥር ወይም ቴሌግራም/ዋትስአፕ አጋርቷል'
                    : 'Shared phone number or Telegram/WhatsApp to bypass platform'}
                </option>
                <option value="Asked to skip 6-character fleet handoff code">
                  {isAm
                    ? 'ባለ 6-ፊደል የመላኪያ ማረጋገጫ ኮድን ለማለፍ ጠይቋል'
                    : 'Asked to skip 6-character fleet handoff code'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                {f.reportNotesLabel}
              </label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder={f.reportNotesPlaceholder}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer"
              >
                {ft.cancel}
              </button>
              <button
                type="button"
                disabled={reportSubmitting}
                onClick={handleSubmitBypassReport}
                className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {reportSubmitting ? ft.submitting : f.reportSubmitBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function displayLogoAlt(isAm: boolean) {
  return isAm ? 'የሱቅ ሎጎ' : 'Shop logo preview';
}
