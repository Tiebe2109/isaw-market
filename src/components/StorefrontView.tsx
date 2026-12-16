import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search,
  Heart,
  Plus,
  Package,
  X,
  ArrowUpDown,
  RotateCcw,
  ShieldCheck,
  Truck,
  MapPin,
  Globe,
  ExternalLink,
  MessageSquare,
  Loader2,
  Store,
  FileText,
  Clock,
  Layers,
  Send,
  CheckCircle2,
  Building2,
  ShieldAlert,
  Video,
  ShoppingBag,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import type {
  Address,
  CartItem,
  GroundingSource,
  Product,
  RfqItem,
  Shop,
  SupplierInquiry,
} from '../types';
import {
  apiFetch,
  formatETB,
  DELIVERY_TYPE_LABELS,
  getSafeTikTokUrl,
  extractTikTokVideoId,
} from '../lib/api';
import { useI18n } from '../lib/i18n';

type StoreTab = 'products' | 'suppliers' | 'rfqs' | 'workspace';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  wishlistIds: number[];
  cartItems?: CartItem[];
  currentUserId?: number | null;
  syncTick?: number;
  activeDestination?: Address | null;
  onOpenAccount?: () => void;
  onOpenDestinationPrompt?: () => void;
  onToggleWishlist: (productId: number) => void;
  onAddToCart: (
    productId: number,
    quantity?: number,
    rfqQuoteId?: number,
    openBagImmediately?: boolean
  ) => Promise<void>;
  onUpdateCartQty?: (cartItemId: number, newQuantity: number) => Promise<void>;
  onRemoveCartItem?: (cartItemId: number) => Promise<void>;
  onOpenCart?: () => void;
  onAskAssistant?: (prompt: string) => void;
}

interface DeliveryRates {
  addis_subcities: string[];
  regional_cities: string[];
  subcity_fees: Record<string, number>;
  city_fees: Record<string, number>;
}

const BASE_CATEGORIES = [
  'All',
  'Electronics',
  'Industrial & Tools',
  'Accessories',
  'Home & Garden',
  'Fashion & Apparel',
];

const UNIT_OPTIONS = ['piece', 'set', 'carton', 'kg', 'box', 'pack'];

export function StorefrontView({
  products,
  loading,
  wishlistIds,
  cartItems = [],
  currentUserId = null,
  syncTick = 0,
  activeDestination = null,
  onOpenAccount,
  onOpenDestinationPrompt,
  onToggleWishlist,
  onAddToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onOpenCart,
  onAskAssistant,
}: StorefrontViewProps) {
  const { lang, t, translateCategory, getProductName, getProductDescription } = useI18n();
  const categories = useMemo(() => {
    const set = new Set(BASE_CATEGORIES);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  const [storeTab, setStoreTab] = useState<StoreTab>('products');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [deliveryFilter, setDeliveryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'moq_asc'>('featured');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [shopFilter, setShopFilter] = useState<{
    shopId: number | null;
    sellerId: number;
    name: string;
  } | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [detailQty, setDetailQty] = useState(1);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [buyingNowId, setBuyingNowId] = useState<number | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [showAmharic, setShowAmharic] = useState(false);
  const [showTikTokEmbed, setShowTikTokEmbed] = useState(false);
  const [rates, setRates] = useState<DeliveryRates | null>(null);
  const [previewZone, setPreviewZone] = useState<string>('Bole');
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchData, setResearchData] = useState<{
    summary: string;
    sources: GroundingSource[];
    error?: string;
  } | null>(null);

  // Wholesale Suppliers, RFQs, and Buyer Inquiries
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState('');

  const [marketRfqs, setMarketRfqs] = useState<RfqItem[]>([]);
  const [myRfqs, setMyRfqs] = useState<RfqItem[]>([]);
  const [inquiries, setInquiries] = useState<SupplierInquiry[]>([]);
  const [b2bLoading, setB2bLoading] = useState(false);
  const [b2bBanner, setB2bBanner] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Post RFQ Modal
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [rfqTitle, setRfqTitle] = useState('');
  const [rfqCategory, setRfqCategory] = useState('Electronics');
  const [rfqQty, setRfqQty] = useState(10);
  const [rfqUnit, setRfqUnit] = useState('piece');
  const [rfqTargetPrice, setRfqTargetPrice] = useState('');
  const [rfqDestCity, setRfqDestCity] = useState('Addis Ababa');
  const [rfqDetails, setRfqDetails] = useState('');
  const [rfqSubmitting, setRfqSubmitting] = useState(false);
  const [rfqError, setRfqError] = useState<string | null>(null);
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<number | null>(null);

  // Contact Supplier Modal & Thread Reply
  const [contactTarget, setContactTarget] = useState<{
    sellerId: number;
    supplierName: string;
    productId?: number | null;
    productName?: string | null;
  } | null>(null);
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<number | null>(null);

  // Off-Platform Bypass Reporting Modal
  const [reportTarget, setReportTarget] = useState<{
    inquiryId?: number;
    rfqId?: number;
    reportedUserId: number;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('Asked for direct bank transfer / Telebirr outside checkout');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DeliveryRates>('/api/delivery/rates')
      .then(setRates)
      .catch(() => {});
  }, []);

  const loadShops = useCallback(async () => {
    setShopsLoading(true);
    try {
      const list = await apiFetch<Shop[]>('/api/shops');
      setShops(list);
    } catch {
      // ignore
    } finally {
      setShopsLoading(false);
    }
  }, []);

  const loadB2bWorkspace = useCallback(async () => {
    if (!currentUserId) {
      setMarketRfqs([]);
      setMyRfqs([]);
      setInquiries([]);
      return;
    }
    setB2bLoading(true);
    try {
      const [mkt, mine, threads] = await Promise.all([
        apiFetch<RfqItem[]>('/api/rfqs?scope=market'),
        apiFetch<RfqItem[]>('/api/rfqs'),
        apiFetch<SupplierInquiry[]>('/api/inquiries'),
      ]);
      setMarketRfqs(mkt);
      setMyRfqs(mine);
      setInquiries(threads);
    } catch {
      // ignore if signed out
    } finally {
      setB2bLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    loadShops();
  }, [loadShops, syncTick]);

  useEffect(() => {
    loadB2bWorkspace();
  }, [loadB2bWorkspace, syncTick]);

  useEffect(() => {
    if (!activeDestination) return;
    const zoneName =
      activeDestination.subcity_region && activeDestination.subcity_region !== 'Regional'
        ? activeDestination.subcity_region
        : activeDestination.city;
    if (zoneName) setPreviewZone(zoneName);
    if (activeDestination.city) setRfqDestCity(activeDestination.city);
  }, [activeDestination]);

  const filtered = useMemo(() => {
    const base = products.filter((p) => {
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (deliveryFilter !== 'all' && p.delivery_type !== deliveryFilter) return false;
      if (shopFilter) {
        const matchesShop =
          shopFilter.shopId != null
            ? p.shop_id === shopFilter.shopId
            : p.seller_id === shopFilter.sellerId;
        if (!matchesShop) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          p.name_en.toLowerCase().includes(q) ||
          (p.name_am || '').toLowerCase().includes(q) ||
          p.description_en.toLowerCase().includes(q) ||
          (p.shop_name || p.seller_name || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...base].sort((a, b) => a.base_price - b.base_price);
    }
    if (sortBy === 'price_desc') {
      return [...base].sort((a, b) => b.base_price - a.base_price);
    }
    if (sortBy === 'moq_asc') {
      return [...base].sort((a, b) => Math.max(1, a.moq || 1) - Math.max(1, b.moq || 1));
    }
    return base;
  }, [products, category, deliveryFilter, search, wishlistOnly, wishlistIds, shopFilter, sortBy]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    category !== 'All' ||
    deliveryFilter !== 'all' ||
    wishlistOnly ||
    sortBy !== 'featured' ||
    shopFilter !== null;

  const resetCatalogFilters = () => {
    setSearch('');
    setCategory('All');
    setDeliveryFilter('all');
    setWishlistOnly(false);
    setSortBy('featured');
    setShopFilter(null);
  };

  const filteredShops = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter(
      (s) =>
        s.shop_name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
    );
  }, [shops, supplierSearch]);

  const handleQuickAdd = async (
    product: Product,
    qty?: number,
    openBagImmediately = false
  ) => {
    const minOrder = Math.max(1, product.moq || 1);
    const desiredQty = qty != null ? Math.max(minOrder, qty) : minOrder;
    if (openBagImmediately) {
      setBuyingNowId(product.id);
    } else {
      setAddingId(product.id);
    }
    try {
      await onAddToCart(product.id, desiredQty, undefined, openBagImmediately);
    } finally {
      setAddingId(null);
      setBuyingNowId(null);
    }
  };

  const openDetail = (p: Product) => {
    const moq = Math.max(1, p.moq || 1);
    setSelectedProduct(p);
    setActiveImage(p.main_image);
    setDetailQty(p.stock_qty > 0 ? Math.min(p.stock_qty, moq) : moq);
    setShowAmharic(lang === 'am' && !!p.description_am);
    setShowTikTokEmbed(false);
    setResearchData(null);
    setResearchLoading(false);
  };

  const openRfqModal = (preset?: {
    title?: string;
    category?: string;
    moq?: number;
    unit?: string;
    targetPrice?: number;
  }) => {
    if (!currentUserId) {
      onOpenAccount?.();
      return;
    }
    setRfqTitle(preset?.title ? `${preset.title} — Bulk Order` : '');
    setRfqCategory(preset?.category || 'Electronics');
    setRfqQty(Math.max(1, preset?.moq || 10));
    setRfqUnit(preset?.unit || 'piece');
    setRfqTargetPrice(preset?.targetPrice ? String(Math.round(preset.targetPrice * 0.9)) : '');
    setRfqDetails('');
    setRfqError(null);
    setRfqModalOpen(true);
  };

  const openContactModal = (target: {
    sellerId: number;
    supplierName: string;
    productId?: number | null;
    productName?: string | null;
  }) => {
    if (!currentUserId) {
      onOpenAccount?.();
      return;
    }
    setContactTarget(target);
    setContactSubject(
      target.productName ? `Wholesale Inquiry: ${target.productName}` : `Wholesale Sourcing — ${target.supplierName}`
    );
    setContactMessage('');
    setContactError(null);
  };

  const handleSubmitRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    setRfqError(null);
    setRfqSubmitting(true);
    try {
      await apiFetch('/api/rfqs', {
        method: 'POST',
        body: JSON.stringify({
          title: rfqTitle.trim(),
          category: rfqCategory,
          quantity: Number(rfqQty) || 1,
          unit_label: rfqUnit,
          target_unit_price: rfqTargetPrice.trim() ? Number(rfqTargetPrice) : null,
          destination_city: rfqDestCity.trim() || 'Addis Ababa',
          details: rfqDetails.trim(),
        }),
      });
      setRfqModalOpen(false);
      setStoreTab('workspace');
      setB2bBanner({
        text: 'Buying Request (RFQ) published to all verified iSaw market suppliers.',
        type: 'ok',
      });
      await loadB2bWorkspace();
    } catch (err) {
      setRfqError((err as Error).message);
    } finally {
      setRfqSubmitting(false);
    }
  };

  const handleAcceptQuote = async (rfq: RfqItem, quoteId: number) => {
    setAcceptingQuoteId(quoteId);
    setB2bBanner(null);
    try {
      const res = await apiFetch<{
        success: boolean;
        can_add_to_cart: boolean;
        product_id: number | null;
        moq: number;
        quoted_unit_price: number;
        quote_id: number;
      }>(`/api/rfqs/${rfq.id}/quotes/${quoteId}/accept`, {
        method: 'POST',
      });
      await loadB2bWorkspace();
      if (res.can_add_to_cart && res.product_id) {
        await onAddToCart(
          res.product_id,
          Math.max(1, res.moq || 1, rfq.quantity || 1),
          res.quote_id
        );
        setB2bBanner({
          text: `Quote accepted at ${formatETB(res.quoted_unit_price)}/unit and added to your bag under iSaw market Trade Assurance.`,
          type: 'ok',
        });
      } else {
        setB2bBanner({
          text: 'Quote accepted! Coordinate final specifications with the supplier below.',
          type: 'ok',
        });
      }
    } catch (err) {
      setB2bBanner({ text: (err as Error).message, type: 'err' });
    } finally {
      setAcceptingQuoteId(null);
    }
  };

  const handleCloseRfq = async (rfqId: number) => {
    try {
      await apiFetch(`/api/rfqs/${rfqId}/close`, { method: 'POST' });
      await loadB2bWorkspace();
    } catch (err) {
      setB2bBanner({ text: (err as Error).message, type: 'err' });
    }
  };

  const handleSendContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactTarget) return;
    setContactError(null);
    setContactSending(true);
    try {
      await apiFetch('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          seller_id: contactTarget.sellerId,
          product_id: contactTarget.productId || null,
          subject: contactSubject.trim(),
          message: contactMessage.trim(),
        }),
      });
      setContactTarget(null);
      setStoreTab('workspace');
      setB2bBanner({
        text: `Inquiry sent to ${contactTarget.supplierName}. Conversation opened below.`,
        type: 'ok',
      });
      await loadB2bWorkspace();
    } catch (err) {
      setContactError((err as Error).message);
    } finally {
      setContactSending(false);
    }
  };

  const handleSendReply = async (inquiryId: number) => {
    const text = (replyDrafts[inquiryId] || '').trim();
    if (!text) return;
    setSendingReplyId(inquiryId);
    try {
      await apiFetch(`/api/inquiries/${inquiryId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      setReplyDrafts((prev) => ({ ...prev, [inquiryId]: '' }));
      await loadB2bWorkspace();
    } catch (err) {
      setB2bBanner({ text: (err as Error).message, type: 'err' });
    } finally {
      setSendingReplyId(null);
    }
  };

  const openReportModal = (target: {
    inquiryId?: number;
    rfqId?: number;
    reportedUserId: number;
    label: string;
  }) => {
    setReportTarget(target);
    setReportReason('Asked for direct bank transfer / Telebirr outside checkout');
    setReportDetails('');
    setReportError(null);
  };

  const handleSubmitBypassReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setReportError(null);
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
      setB2bBanner({
        text: 'Off-platform report submitted to iSaw market Operations. Keep your payment inside Escrow to stay protected.',
        type: 'ok',
      });
    } catch (err) {
      setReportError((err as Error).message);
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleProductSearchCheck = async (product: Product) => {
    setResearchLoading(true);
    setResearchData(null);
    try {
      const res = await apiFetch<{
        summary: string;
        sources: GroundingSource[];
      }>('/api/gemini/product-research', {
        method: 'POST',
        body: JSON.stringify({ product_id: product.id }),
      });
      setResearchData({ summary: res.summary, sources: res.sources || [] });
    } catch (err) {
      setResearchData({
        summary: '',
        sources: [],
        error: (err as Error).message || 'Could not fetch live search specs.',
      });
    } finally {
      setResearchLoading(false);
    }
  };

  const computeDetailPricing = (p: Product, qty: number) => {
    let bestDiscount = 0;
    for (const d of p.discounts || []) {
      const minOk = qty >= d.min_qty;
      const maxOk = d.max_qty == null || qty <= d.max_qty;
      if (minOk && maxOk && d.discount_percent > bestDiscount) {
        bestDiscount = d.discount_percent;
      }
    }
    const unitPrice = Math.round(p.base_price * (1 - bestDiscount / 100) * 100) / 100;
    return { unitPrice, bestDiscount };
  };

  const computePreviewDeliveryFee = (p: Product) => {
    if (p.delivery_type === 'free') return 0;
    if (p.delivery_type === 'custom' && p.custom_delivery_fee != null) {
      return Number(p.custom_delivery_fee);
    }
    if (!rates) return 50;
    if (rates.subcity_fees[previewZone] != null) return rates.subcity_fees[previewZone];
    if (rates.city_fees[previewZone] != null) return rates.city_fees[previewZone];
    return 50;
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Horizontal Search & Tools Toolbar */}
      <section
        aria-label="Marketplace search and tools"
        className="bg-white border border-neutral-200 rounded-xl p-3 sm:p-4 space-y-3"
      >
        {/* Row 1: Primary Horizontal Search + Filter/Sort/Action Tools */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (storeTab !== 'products') setStoreTab('products');
              }}
              placeholder={t('store.searchPlaceholder')}
              className="w-full pl-10 pr-9 py-2.5 min-h-[42px] text-sm rounded-lg border border-neutral-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 lg:pb-0 shrink-0">
            <select
              value={deliveryFilter}
              onChange={(e) => {
                setDeliveryFilter(e.target.value);
                if (storeTab !== 'products') setStoreTab('products');
              }}
              aria-label={t('store.allDeliveryModes')}
              className="px-3 py-2 min-h-[42px] text-xs font-medium rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 focus:outline-none focus:border-[#EA580C] cursor-pointer whitespace-nowrap shrink-0"
            >
              <option value="all">{t('store.allDeliveryModes')}</option>
              <option value="free">{t('store.freeDelivery')}</option>
              <option value="platform">{t('store.standardFleet')}</option>
              <option value="custom">{t('store.customFlatRate')}</option>
              <option value="cod_only">{t('store.codOnly')}</option>
            </select>

            <div className="relative inline-flex items-center shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-neutral-500 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(
                    e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'moq_asc'
                  );
                  if (storeTab !== 'products') setStoreTab('products');
                }}
                aria-label={t('store.sortFeatured')}
                className="pl-8 pr-3 py-2 min-h-[42px] text-xs font-medium rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 focus:outline-none focus:border-[#EA580C] cursor-pointer whitespace-nowrap shrink-0"
              >
                <option value="featured">{t('store.sortFeatured')}</option>
                <option value="price_asc">{t('store.sortPriceAsc')}</option>
                <option value="price_desc">{t('store.sortPriceDesc')}</option>
                <option value="moq_asc">{t('store.sortMoqAsc')}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setWishlistOnly((v) => !v);
                if (storeTab !== 'products') setStoreTab('products');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                wishlistOnly
                  ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${wishlistOnly ? 'fill-[#EA580C] text-[#C2410C]' : ''}`}
              />
              <span>{t('store.saved', { count: wishlistIds.length })}</span>
            </button>

            {onOpenDestinationPrompt && (
              <button
                type="button"
                onClick={onOpenDestinationPrompt}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs font-semibold rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                <span>
                  {activeDestination
                    ? t('store.shipTo', {
                        zone:
                          activeDestination.subcity_region &&
                          activeDestination.subcity_region !== 'Regional'
                            ? `${activeDestination.subcity_region}, Addis`
                            : activeDestination.city,
                      })
                    : t('store.setDestination')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openRfqModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('store.postRfq')}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Marketplace Tabs + Category Filters */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-3 border-t border-neutral-100">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg w-fit max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setStoreTab('products')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                storeTab === 'products'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {t('store.tabProducts', { count: filtered.length })}
            </button>
            <button
              type="button"
              onClick={() => setStoreTab('suppliers')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                storeTab === 'suppliers'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {t('store.tabSuppliers', { count: shops.length })}
            </button>
            <button
              type="button"
              onClick={() => setStoreTab('rfqs')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                storeTab === 'rfqs'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {t('store.tabRfqs')}
            </button>
            <button
              type="button"
              onClick={() => setStoreTab('workspace')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                storeTab === 'workspace'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {t('store.tabWorkspace', { count: myRfqs.length + inquiries.length })}
            </button>
          </div>

          {storeTab === 'products' && (
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg max-w-full overflow-x-auto">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      category === cat
                        ? 'bg-white text-[#C2410C] shadow-sm'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {translateCategory(cat)}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetCatalogFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:text-neutral-900 hover:border-neutral-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('store.resetFilters')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Catalog & Sourcing List */}
      <section id="catalog" className="space-y-5">
        {b2bBanner && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3 border ${
              b2bBanner.type === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]'
            }`}
          >
            <span>{b2bBanner.text}</span>
            <button
              type="button"
              onClick={() => setB2bBanner(null)}
              className="text-current hover:opacity-70 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: PRODUCTS CATALOG */}
        {storeTab === 'products' && (
          <div className="space-y-5">

            {shopFilter && (
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs">
                <div className="flex items-center gap-2 text-neutral-700">
                  <Store className="w-4 h-4 text-[#C2410C]" />
                  <span>
                    Showing listings from supplier:{' '}
                    <strong className="text-neutral-900">{shopFilter.name}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShopFilter(null)}
                  className="inline-flex items-center gap-1 font-semibold text-[#C2410C] hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  All Suppliers
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div
                    key={n}
                    className="bg-white border border-neutral-200 rounded-xl h-88 animate-pulse"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-xl py-16 text-center space-y-3">
                <Package className="w-10 h-10 text-neutral-300 mx-auto" />
                <p className="text-base font-semibold text-neutral-800">{t('store.noMatchingProducts')}</p>
                <p className="text-sm text-neutral-500">
                  {t('store.noMatchingProductsHint')}
                </p>
                <button
                  type="button"
                  onClick={() => openRfqModal({ title: search })}
                  className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                >
                  {t('hero.ctaRfq')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {filtered.map((product) => {
                  const isWished = wishlistIds.includes(product.id);
                  const isPlatform = product.seller_role === 'admin';
                  const isOwnItem = !!currentUserId && product.seller_id === currentUserId;
                  const shopLabel = product.shop_name || product.seller_name || 'iSaw market Flagship';
                  const moq = Math.max(1, product.moq || 1);
                  const unitLabel = product.unit_label || 'piece';
                  const leadDays = Math.max(1, product.lead_time_days || 3);
                  const inBagItem = cartItems.find((c) => c.product_id === product.id) || null;
                  const canAddMore = product.stock_qty >= moq && !isOwnItem;
                  const isCardBusy = addingId === product.id || buyingNowId === product.id;

                  return (
                    <article
                      key={product.id}
                      className={`bg-white border rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                        inBagItem ? 'border-[#EA580C]/60' : 'border-neutral-200'
                      }`}
                    >
                      <div
                        onClick={() => openDetail(product)}
                        className="relative aspect-[4/3] bg-neutral-100 overflow-hidden cursor-pointer"
                      >
                        {!imgErrors[product.id] ? (
                          <img
                            src={product.main_image}
                            alt={product.name_en}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setImgErrors((prev) => ({ ...prev, [product.id]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-neutral-400 p-4 text-center">
                            <Package className="w-10 h-10 mb-2" />
                            <span className="text-xs font-medium">{product.name_en}</span>
                          </div>
                        )}

                        <button
                          type="button"
                          aria-label="Toggle wishlist"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist(product.id);
                          }}
                          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${isWished ? 'fill-red-500 text-red-500' : ''}`}
                          />
                        </button>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                        <div>
                          <div className="text-xs text-neutral-500 flex items-center gap-1.5 flex-wrap">
                            <span>{translateCategory(product.category)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.condition}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                product.delivery_type === 'free'
                                  ? 'text-[#059669] font-semibold'
                                  : 'text-neutral-600 font-medium'
                              }
                            >
                              {product.delivery_type === 'free'
                                ? t('store.freeDelivery')
                                : product.delivery_type === 'cod_only'
                                ? t('store.codOnly')
                                : isPlatform
                                ? 'iSaw market Fleet'
                                : 'Fleet Pickup'}
                            </span>
                          </div>

                          <h3
                            onClick={() => openDetail(product)}
                            className="font-display text-base font-semibold text-[#0F172A] mt-1.5 cursor-pointer hover:text-[#C2410C] line-clamp-2"
                          >
                            {getProductName(product)}
                          </h3>

                          {lang !== 'am' && product.name_am && (
                            <p className="text-xs text-neutral-500 mt-0.5 line-clamp-1">
                              {product.name_am}
                            </p>
                          )}

                          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-neutral-600">
                            <button
                              type="button"
                              onClick={() =>
                                setShopFilter({
                                  shopId: product.shop_id ?? null,
                                  sellerId: product.seller_id,
                                  name: shopLabel,
                                })
                              }
                              className="inline-flex items-center gap-1.5 font-medium hover:text-[#C2410C] cursor-pointer min-w-0"
                            >
                              <Store className="w-3 h-3 text-[#0F172A] shrink-0" />
                              <span className="truncate">{shopLabel}</span>
                              {(product.shop_verified || isPlatform) && (
                                <ShieldCheck className="w-3 h-3 text-[#059669] shrink-0" />
                              )}
                            </button>
                            <span className="text-neutral-400 shrink-0">
                              {product.shop_city || 'Addis Ababa'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-neutral-100 space-y-3">
                          <div>
                            <div className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                              {formatETB(product.base_price)}
                              <span className="text-[11px] font-sans font-normal text-neutral-500">
                                {' '}
                                / {unitLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-neutral-800">
                                {t('store.minOrder', {
                                  moq,
                                  unit: `${unitLabel}${moq > 1 && lang === 'en' ? 's' : ''}`,
                                })}
                              </span>
                              <span>·</span>
                              <span>{t('store.leadDays', { days: leadDays })}</span>
                              {getSafeTikTokUrl(product.tiktok_url) && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1 text-neutral-700 font-medium">
                                    <Video className="w-3 h-3" />
                                    TikTok
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Clean Card Footer Actions */}
                          {isOwnItem ? (
                            <div className="px-3 py-2 rounded-lg bg-neutral-100 text-neutral-500 text-xs font-semibold text-center">
                              {t('store.yourShopItem')}
                            </div>
                          ) : product.stock_qty < moq ? (
                            <div className="px-3 py-2 rounded-lg bg-neutral-100 text-neutral-500 text-xs font-semibold text-center">
                              {t('store.insufficientStock')}
                            </div>
                          ) : inBagItem ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenCart?.()}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#EA580C] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  In Bag ({inBagItem.quantity}) · Checkout
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openContactModal({
                                    sellerId: product.seller_id,
                                    supplierName: shopLabel,
                                    productId: product.id,
                                    productName: product.name_en,
                                  })
                                }
                                title={t('store.contactSupplier')}
                                className="px-3 py-2 min-h-[38px] rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
                              >
                                {t('store.chat')}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isCardBusy || !canAddMore}
                                onClick={() => handleQuickAdd(product, moq)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <Plus className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {addingId === product.id
                                    ? t('store.adding')
                                    : t('store.addToBagQty', {
                                        qty: moq,
                                        unit: `${unitLabel}${moq > 1 && lang === 'en' ? 's' : ''}`,
                                      })}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openContactModal({
                                    sellerId: product.seller_id,
                                    supplierName: shopLabel,
                                    productId: product.id,
                                    productName: product.name_en,
                                  })
                                }
                                title={t('store.contactSupplier')}
                                className="px-3 py-2 min-h-[38px] rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
                              >
                                {t('store.chat')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VERIFIED SUPPLIERS DIRECTORY */}
        {storeTab === 'suppliers' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-neutral-900">
                  {t('store.suppliersHeading')}
                </h2>
                <p className="text-sm text-neutral-500 mt-0.5">
                  {t('store.suppliersSubheading')}
                </p>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={supplierSearch}
                  onChange={(e) => setSupplierSearch(e.target.value)}
                  placeholder={t('store.filterSupplierPlaceholder')}
                  className="pl-9 pr-4 py-2 text-sm rounded-lg border border-neutral-200 bg-white w-64 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            {shopsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-56 bg-white border border-neutral-200 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredShops.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-xl py-16 text-center">
                <Building2 className="w-10 h-10 text-neutral-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-neutral-800">No verified suppliers match</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredShops.map((shop) => {
                  const isOwnShop = !!currentUserId && shop.owner_user_id === currentUserId;
                  return (
                    <div
                      key={shop.id}
                      className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          {shop.logo_url ? (
                            <img
                              src={shop.logo_url}
                              alt={shop.shop_name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover border border-neutral-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center shrink-0">
                              <Store className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-bold text-neutral-900 flex items-center gap-1.5">
                              <span className="truncate">{shop.shop_name}</span>
                              {Boolean(shop.is_verified) && (
                                <ShieldCheck className="w-4 h-4 text-[#C2410C] shrink-0" />
                              )}
                            </h3>
                            <p className="text-xs text-neutral-500 mt-0.5">
                              {shop.category} · {shop.city}
                              {shop.subcity_region && shop.subcity_region !== 'Regional'
                                ? ` (${shop.subcity_region})`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {shop.description && (
                          <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                            {shop.description}
                          </p>
                        )}

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-100 text-xs">
                          <div>
                            <div className="text-[10px] text-neutral-500 uppercase">Catalog</div>
                            <div className="font-mono font-bold text-neutral-900 tabular-nums mt-0.5">
                              {shop.product_count ?? 0} SKUs
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-neutral-500 uppercase">Min. MOQ</div>
                            <div className="font-mono font-bold text-neutral-900 tabular-nums mt-0.5">
                              {shop.min_moq ?? 1}+
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-neutral-500 uppercase">Orders</div>
                            <div className="font-mono font-bold text-[#C2410C] tabular-nums mt-0.5">
                              {shop.order_count ?? 0}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShopFilter({
                              shopId: shop.id,
                              sellerId: shop.owner_user_id,
                              name: shop.shop_name,
                            });
                            setStoreTab('products');
                          }}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                        >
                          {t('store.browseSupplierStore')}
                        </button>
                        {!isOwnShop && (
                          <button
                            type="button"
                            onClick={() =>
                              openContactModal({
                                sellerId: shop.owner_user_id,
                                supplierName: shop.shop_name,
                              })
                            }
                            className="py-2 px-3 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                          >
                            {t('store.contactSupplier')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PUBLIC RFQ MARKETPLACE */}
        {storeTab === 'rfqs' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-neutral-900">
                  {t('store.rfqHeading')}
                </h2>
                <p className="text-sm text-neutral-500 mt-0.5">
                  {t('store.rfqSubheading')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openRfqModal()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer w-fit"
              >
                <FileText className="w-4 h-4" />
                {t('store.submitNewRfq')}
              </button>
            </div>

            {!currentUserId ? (
              <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-neutral-900">
                  {t('store.signInToRfq')}
                </p>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  All iSaw market sourcing requests and supplier quotes are linked to verified buyer &amp; merchant accounts.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAccount?.()}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                >
                  {t('store.signInRegister')}
                </button>
              </div>
            ) : b2bLoading && marketRfqs.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center text-sm text-neutral-500">
                Loading RFQ board...
              </div>
            ) : marketRfqs.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-neutral-800">No active RFQs right now</p>
                <p className="text-xs text-neutral-500">
                  Post the first wholesale Buying Request and let verified shops bid on your order.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {marketRfqs.map((rfq) => (
                  <div
                    key={rfq.id}
                    className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-[#C2410C]">
                          RFQ #{rfq.id} · {rfq.category} · Ship to {rfq.destination_city}
                        </div>
                        <h3 className="font-display text-base font-bold text-neutral-900 mt-1">
                          {rfq.title}
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 shrink-0">
                        {rfq.status}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-600 leading-relaxed">{rfq.details}</p>

                    <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-neutral-900 tabular-nums">
                          Qty: {rfq.quantity} {rfq.unit_label}
                        </span>
                        {rfq.target_unit_price && (
                          <span className="font-mono text-[#C2410C] tabular-nums">
                            Target: {formatETB(rfq.target_unit_price)}/{rfq.unit_label}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        {rfq.quote_count ?? 0} supplier quote{(rfq.quote_count ?? 0) === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BUYER MY RFQs & DIRECT SUPPLIER MESSAGES */}
        {storeTab === 'workspace' && (
          <div className="space-y-8">
            {!currentUserId ? (
              <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-neutral-900">
                  Sign in to view your RFQs, quotes, and supplier chat threads
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAccount?.()}
                  className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : (
              <>
                {/* My RFQs & Received Supplier Quotes */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-xl font-bold text-neutral-900">
                        My Buying Requests (RFQs) &amp; Quotes
                      </h2>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Compare competing unit prices, MOQs, and lead times, then accept a quote into your bag.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openRfqModal()}
                      className="px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                    >
                      + Post RFQ
                    </button>
                  </div>

                  {myRfqs.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
                      You have not submitted any buying requests yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {myRfqs.map((rfq) => (
                        <div
                          key={rfq.id}
                          className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="text-xs text-neutral-500">
                                RFQ #{rfq.id} · {rfq.category} · {rfq.quantity} {rfq.unit_label} →{' '}
                                {rfq.destination_city}
                                {rfq.target_unit_price
                                  ? ` · Target ${formatETB(rfq.target_unit_price)}/${rfq.unit_label}`
                                  : ''}
                              </div>
                              <h3 className="font-display text-base font-bold text-neutral-900 mt-0.5">
                                {rfq.title}
                              </h3>
                              <p className="text-xs text-neutral-600 mt-1">{rfq.details}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold uppercase px-2.5 py-1 rounded bg-neutral-100 text-neutral-700">
                                {rfq.status}
                              </span>
                              {(rfq.status === 'open' || rfq.status === 'quoted') && (
                                <button
                                  type="button"
                                  onClick={() => handleCloseRfq(rfq.id)}
                                  className="text-xs font-semibold text-neutral-500 hover:text-red-600 cursor-pointer"
                                >
                                  Close
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Quotes List */}
                          <div className="border-t border-neutral-100 pt-3 space-y-2.5">
                            <div className="text-xs font-semibold text-neutral-700">
                              Supplier Quotes ({rfq.quotes?.length || 0})
                            </div>
                            {!rfq.quotes || rfq.quotes.length === 0 ? (
                              <p className="text-xs text-neutral-500">
                                Waiting for verified suppliers to submit quotes...
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {rfq.quotes.map((q) => (
                                  <div
                                    key={q.id}
                                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                                      q.status === 'accepted'
                                        ? 'border-[#EA580C] bg-[#FFF7ED]'
                                        : q.status === 'rejected'
                                        ? 'border-neutral-200 bg-neutral-50 opacity-60'
                                        : 'border-neutral-200 bg-white'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="font-semibold text-neutral-900 flex items-center gap-1">
                                          <span>{q.shop_name || q.seller_name}</span>
                                          {Boolean(q.shop_verified) && (
                                            <ShieldCheck className="w-3.5 h-3.5 text-[#C2410C]" />
                                          )}
                                        </div>
                                        <div className="text-[11px] text-neutral-500">
                                          {q.shop_city || 'Addis Ababa'} · MOQ {q.moq} · Lead{' '}
                                          {q.lead_time_days}d
                                        </div>
                                      </div>
                                      <div className="text-right font-mono font-bold text-[#C2410C] tabular-nums">
                                        {formatETB(q.quoted_unit_price)}/{rfq.unit_label}
                                      </div>
                                    </div>

                                    {q.product_name && (
                                      <div className="text-[11px] text-neutral-600">
                                        Linked SKU: <strong>{q.product_name}</strong>
                                      </div>
                                    )}
                                    {q.note && (
                                      <p className="text-[11px] text-neutral-600 italic">
                                        &ldquo;{q.note}&rdquo;
                                      </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      {q.status === 'pending' && rfq.status !== 'closed' && (
                                        <button
                                          type="button"
                                          disabled={acceptingQuoteId === q.id}
                                          onClick={() => handleAcceptQuote(rfq, q.id)}
                                          className="px-3 py-1.5 rounded-lg bg-[#EA580C] text-white font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                                        >
                                          {acceptingQuoteId === q.id
                                            ? 'Accepting...'
                                            : q.product_id
                                            ? 'Accept & Add to Bag'
                                            : 'Accept Quote'}
                                        </button>
                                      )}
                                      {q.status === 'accepted' && (
                                        <span className="inline-flex items-center gap-1 font-semibold text-[#C2410C]">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Accepted Quote
                                        </span>
                                      )}
                                      {q.status === 'accepted' && q.product_id && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onAddToCart(
                                              q.product_id!,
                                              Math.max(1, q.moq, rfq.quantity),
                                              q.id
                                            )
                                          }
                                          className="px-2.5 py-1 rounded-lg border border-[#EA580C] text-[#C2410C] font-semibold hover:bg-[#FFF7ED] cursor-pointer"
                                        >
                                          Order Quoted Deal in Bag
                                        </button>
                                      )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openContactModal({
                                              sellerId: q.seller_id,
                                              supplierName: q.shop_name || q.seller_name || 'Supplier',
                                              productId: q.product_id,
                                              productName: rfq.title,
                                            })
                                          }
                                          className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-700 font-semibold hover:border-neutral-400 cursor-pointer"
                                        >
                                          Message Supplier
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openReportModal({
                                              rfqId: rfq.id,
                                              reportedUserId: q.seller_id,
                                              label: q.shop_name || q.seller_name || 'Supplier',
                                            })
                                          }
                                          className="px-2 py-1 rounded-lg text-[11px] font-medium text-neutral-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                        >
                                          Report Off-Platform
                                        </button>
                                      </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Supplier Chat Threads */}
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-neutral-900">
                      Direct Supplier Messages ({inquiries.length})
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Real-time inquiries between you and verified iSaw market merchants. Phone numbers, bank accounts, and external chat links are blocked before checkout to keep your order under Escrow protection.
                    </p>
                  </div>

                  {inquiries.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
                      No direct supplier inquiries yet. Click &ldquo;Chat&rdquo; on any product or &ldquo;Contact Supplier&rdquo; to start negotiating.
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
                              <h3 className="text-sm font-bold text-neutral-900">
                                {thread.subject}
                              </h3>
                              <p className="text-xs text-neutral-500">
                                Supplier: {thread.shop_name || thread.seller_name} · Buyer:{' '}
                                {thread.buyer_name}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  openReportModal({
                                    inquiryId: thread.id,
                                    reportedUserId:
                                      currentUserId === thread.buyer_id
                                        ? thread.seller_id
                                        : thread.buyer_id,
                                    label:
                                      currentUserId === thread.buyer_id
                                        ? thread.shop_name || thread.seller_name
                                        : thread.buyer_name,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-600 hover:border-red-300 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <ShieldAlert className="w-3 h-3" />
                                Report Off-Platform Deal
                              </button>
                              <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
                                {thread.status}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                            {thread.messages.map((m) => {
                              const isMine = m.sender_id === currentUserId;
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
                                    {m.sender_name} · {m.sender_role}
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
                                  handleSendReply(thread.id);
                                }
                              }}
                              placeholder="Write a reply..."
                              className="flex-1 px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                            />
                            <button
                              type="button"
                              disabled={sendingReplyId === thread.id}
                              onClick={() => handleSendReply(thread.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              Send
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Product Detail Modal */}
      {selectedProduct &&
        (() => {
          const moq = Math.max(1, selectedProduct.moq || 1);
          const unitLabel = selectedProduct.unit_label || 'piece';
          const leadDays = Math.max(1, selectedProduct.lead_time_days || 3);
          const isOwnItem = !!currentUserId && selectedProduct.seller_id === currentUserId;
          const shopLabel =
            selectedProduct.shop_name || selectedProduct.seller_name || 'iSaw market Flagship';
          const { unitPrice, bestDiscount } = computeDetailPricing(selectedProduct, detailQty);
          const gallery =
            selectedProduct.gallery_images && selectedProduct.gallery_images.length > 0
              ? selectedProduct.gallery_images
              : [selectedProduct.main_image];
          const previewFee = computePreviewDeliveryFee(selectedProduct);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
              <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-neutral-200 shadow-2xl">
                <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 sticky top-0 bg-white z-10">
                  <span className="text-xs font-medium text-neutral-500">
                    {selectedProduct.category} · {selectedProduct.condition} ·{' '}
                    {selectedProduct.stock_qty} {unitLabel}s ready
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200">
                      <img
                        src={activeImage || selectedProduct.main_image}
                        alt={selectedProduct.name_en}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {gallery.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto">
                        {gallery.map((imgUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveImage(imgUrl)}
                            className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                              (activeImage || selectedProduct.main_image) === imgUrl
                                ? 'border-[#EA580C]'
                                : 'border-neutral-200 opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={imgUrl}
                              alt={`${selectedProduct.name_en} view ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {selectedProduct.shop_logo ? (
                          <img
                            src={selectedProduct.shop_logo}
                            alt={shopLabel}
                            className="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center shrink-0">
                            <Store className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 flex items-center gap-1 truncate">
                            <span>{shopLabel}</span>
                            {(selectedProduct.shop_verified ||
                              selectedProduct.seller_role === 'admin') && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-500 truncate">
                            {selectedProduct.shop_city || 'Addis Ababa'}
                            {selectedProduct.shop_subcity
                              ? ` · ${selectedProduct.shop_subcity}`
                              : ''}{' '}
                            · Trade Assurance
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShopFilter({
                            shopId: selectedProduct.shop_id ?? null,
                            sellerId: selectedProduct.seller_id,
                            name: shopLabel,
                          });
                          setStoreTab('products');
                          setSelectedProduct(null);
                        }}
                        className="text-[11px] font-semibold text-[#C2410C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Store
                      </button>
                    </div>

                    {/* Interactive Zone Delivery Estimator */}
                    <div className="border border-neutral-200 rounded-xl p-3.5 bg-neutral-50/70 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-neutral-700 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                          Estimate Delivery Fee
                        </span>
                        <span className="font-mono font-bold text-[#C2410C] tabular-nums">
                          {previewFee === 0 ? 'FREE' : formatETB(previewFee)}
                        </span>
                      </div>
                      <select
                        value={previewZone}
                        onChange={(e) => setPreviewZone(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      >
                        <optgroup label="Addis Ababa Subcities">
                          {(rates?.addis_subcities || ['Bole', 'Kirkos', 'Yeka', 'Arada']).map(
                            (s) => (
                              <option key={s} value={s}>
                                Addis Ababa · {s}
                              </option>
                            )
                          )}
                        </optgroup>
                        <optgroup label="Regional Cities">
                          {(rates?.regional_cities || ['Adama', 'Hawassa', 'Bahir Dar']).map(
                            (c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            )
                          )}
                        </optgroup>
                      </select>
                    </div>

                    {(() => {
                      const safeTikTokUrl = getSafeTikTokUrl(selectedProduct.tiktok_url);
                      if (!safeTikTokUrl) return null;
                      const videoId = extractTikTokVideoId(safeTikTokUrl);
                      return (
                        <div className="border border-neutral-200 rounded-xl p-3.5 bg-neutral-50/70 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-neutral-800 inline-flex items-center gap-1.5">
                              <Video className="w-3.5 h-3.5 text-[#C2410C]" />
                              <span>{t('store.tiktokVideo')}</span>
                            </span>
                            <div className="flex items-center gap-2">
                              {videoId && (
                                <button
                                  type="button"
                                  onClick={() => setShowTikTokEmbed((v) => !v)}
                                  className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                                >
                                  {showTikTokEmbed
                                    ? t('store.hideVideo')
                                    : t('store.previewVideo')}
                                </button>
                              )}
                              <a
                                href={safeTikTokUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EA580C] text-white text-[11px] font-semibold hover:bg-[#C2410C] whitespace-nowrap"
                              >
                                <span>{t('store.watchOnTikTok')}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>

                          {showTikTokEmbed && videoId && (
                            <div className="rounded-lg overflow-hidden border border-neutral-200 bg-black aspect-[9/16] max-h-[420px] mx-auto">
                              <iframe
                                src={`https://www.tiktok.com/embed/v2/${videoId}`}
                                title={`${selectedProduct.name_en} TikTok Video`}
                                allow="encrypted-media; fullscreen"
                                className="w-full h-full border-0"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="flex flex-col justify-between gap-5">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-neutral-900">
                        {getProductName(selectedProduct)}
                      </h2>
                      {lang !== 'am' && selectedProduct.name_am && (
                        <p className="text-sm text-neutral-600 mt-1">{selectedProduct.name_am}</p>
                      )}

                      <div className="mt-4 flex items-baseline gap-2.5 flex-wrap">
                        <span className="font-mono text-2xl font-bold text-[#C2410C] tabular-nums">
                          {formatETB(unitPrice)}
                        </span>
                        <span className="text-xs text-neutral-500">/ {unitLabel}</span>
                        {bestDiscount > 0 && (
                          <span className="font-mono text-xs text-neutral-400 line-through tabular-nums">
                            {formatETB(selectedProduct.base_price)}
                          </span>
                        )}
                        {bestDiscount > 0 && (
                          <span className="text-xs font-semibold text-[#C2410C]">
                            {bestDiscount}% bulk discount applied
                          </span>
                        )}
                      </div>

                      {/* Wholesale Specs Strip */}
                      <div className="mt-3 grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
                        <div>
                          <div className="text-[10px] text-neutral-500 flex items-center gap-1">
                            <Layers className="w-3 h-3" /> Min. Order
                          </div>
                          <div className="font-mono font-bold text-neutral-900 mt-0.5">
                            {moq} {unitLabel}
                            {moq > 1 ? 's' : ''}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-neutral-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Lead Time
                          </div>
                          <div className="font-mono font-bold text-neutral-900 mt-0.5">
                            {leadDays} days
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-neutral-500">Supply Ability</div>
                          <div className="font-semibold text-neutral-900 mt-0.5 truncate">
                            {selectedProduct.supply_ability || '500 units / mo'}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 text-xs text-neutral-600 flex items-center gap-2">
                        <Truck className="w-4 h-4 text-neutral-400" />
                        <span>
                          {DELIVERY_TYPE_LABELS[selectedProduct.delivery_type]}
                          {selectedProduct.delivery_type === 'custom' &&
                          selectedProduct.custom_delivery_fee != null
                            ? ` (${formatETB(selectedProduct.custom_delivery_fee)})`
                            : ''}
                        </span>
                      </div>

                      {selectedProduct.description_am && (
                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAmharic(false)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                              !showAmharic
                                ? 'bg-neutral-900 text-white'
                                : 'bg-neutral-100 text-neutral-600'
                            }`}
                          >
                            English
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAmharic(true)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                              showAmharic
                                ? 'bg-neutral-900 text-white'
                                : 'bg-neutral-100 text-neutral-600'
                            }`}
                          >
                            አማርኛ
                          </button>
                        </div>
                      )}

                      <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                        {showAmharic && selectedProduct.description_am
                          ? selectedProduct.description_am
                          : getProductDescription(selectedProduct)}
                      </p>

                      {/* Direct Supplier Actions */}
                      {!isOwnItem && (
                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const prod = selectedProduct;
                              setSelectedProduct(null);
                              openContactModal({
                                sellerId: prod.seller_id,
                                supplierName: shopLabel,
                                productId: prod.id,
                                productName: prod.name_en,
                              });
                            }}
                            className="py-2 px-3 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-800 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                          >
                            {t('store.contactSupplier')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const prod = selectedProduct;
                              setSelectedProduct(null);
                              openRfqModal({
                                title: prod.name_en,
                                category: prod.category,
                                moq: Math.max(moq, detailQty),
                                unit: unitLabel,
                                targetPrice: prod.base_price,
                              });
                            }}
                            className="py-2 px-3 rounded-lg border border-[#EA580C] text-xs font-semibold text-[#C2410C] hover:bg-[#FFF7ED] cursor-pointer"
                          >
                            {t('store.requestBulkQuote')}
                          </button>
                        </div>
                      )}

                      {/* Live Google Search Spec Check & Assistant Link */}
                      <div className="mt-4 border border-neutral-200 rounded-xl p-3.5 bg-neutral-50/70 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={researchLoading}
                            onClick={() => handleProductSearchCheck(selectedProduct)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {researchLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Globe className="w-3.5 h-3.5" />
                            )}
                            {researchLoading
                              ? 'Searching Google for verified specs...'
                              : 'Verify Specs via Google Search'}
                          </button>

                          {onAskAssistant && (
                            <button
                              type="button"
                              onClick={() => {
                                const prompt = `Tell me about "${selectedProduct.name_en}" (${formatETB(
                                  selectedProduct.base_price
                                )}, MOQ ${moq} ${unitLabel}) and compare its real-world value and delivery options.`;
                                setSelectedProduct(null);
                                onAskAssistant(prompt);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700 hover:text-[#C2410C] cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              Ask Assistant
                            </button>
                          )}
                        </div>

                        {researchData && (
                          <div className="pt-2 border-t border-neutral-200 text-xs space-y-2">
                            {researchData.error ? (
                              <p className="text-red-700">{researchData.error}</p>
                            ) : (
                              <>
                                <p className="text-neutral-700 whitespace-pre-line leading-relaxed">
                                  {researchData.summary}
                                </p>
                                {researchData.sources.length > 0 && (
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    {researchData.sources.slice(0, 3).map((src, i) => (
                                      <a
                                        key={i}
                                        href={src.uri}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C2410C] hover:underline max-w-[200px] truncate"
                                      >
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                        <span className="truncate">{src.title}</span>
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-neutral-200 space-y-3">
                      {/* Wholesale Quick-Roll Quantity Selector */}
                      <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-neutral-200 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-neutral-700">
                            Order Quantity ({unitLabel}s)
                          </span>
                          <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                            {selectedProduct.stock_qty} available
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center border border-neutral-200 rounded-lg bg-white overflow-hidden">
                            <button
                              type="button"
                              disabled={detailQty <= moq}
                              onClick={() => setDetailQty((q) => Math.max(moq, q - 1))}
                              className="px-3 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={moq}
                              max={selectedProduct.stock_qty}
                              value={detailQty}
                              onChange={(e) => {
                                const val = Math.floor(Number(e.target.value));
                                if (!Number.isFinite(val)) return;
                                setDetailQty(
                                  Math.max(moq, Math.min(selectedProduct.stock_qty, val))
                                );
                              }}
                              aria-label="Detail order quantity"
                              className="w-16 text-center font-mono text-sm font-semibold tabular-nums py-2 border-x border-neutral-200 focus:outline-none focus:bg-[#FFF7ED]"
                            />
                            <button
                              type="button"
                              disabled={detailQty >= selectedProduct.stock_qty}
                              onClick={() =>
                                setDetailQty((q) => Math.min(selectedProduct.stock_qty, q + 1))
                              }
                              className="px-3 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          </div>

                          {[5, 10, 25].map((step) => (
                            <button
                              key={step}
                              type="button"
                              disabled={detailQty >= selectedProduct.stock_qty}
                              onClick={() =>
                                setDetailQty((q) => Math.min(selectedProduct.stock_qty, q + step))
                              }
                              className="px-2.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-mono font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer disabled:opacity-40"
                            >
                              +{step}
                            </button>
                          ))}
                        </div>

                        {/* Bulk Quantity Tiers inside Ordering Box */}
                        {selectedProduct.discounts.length > 0 && (
                          <div className="border border-neutral-200 rounded-lg overflow-hidden bg-white">
                            <div className="bg-neutral-50 px-3 py-1.5 text-[11px] font-semibold text-neutral-700 border-b border-neutral-200">
                              Bulk Quantity Tiers (Click to select)
                            </div>
                            <div className="divide-y divide-neutral-100">
                              {selectedProduct.discounts.map((d, idx) => {
                                const isTierActive =
                                  detailQty >= d.min_qty &&
                                  (d.max_qty == null || detailQty <= d.max_qty);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      const targetQty = Math.max(moq, d.min_qty);
                                      if (selectedProduct.stock_qty > 0) {
                                        setDetailQty(Math.min(selectedProduct.stock_qty, targetQty));
                                      }
                                    }}
                                    className={`w-full text-left px-3 py-1.5 flex items-center justify-between text-xs cursor-pointer hover:bg-[#FFF7ED]/50 transition-colors ${
                                      isTierActive ? 'bg-[#FFF7ED] font-semibold' : ''
                                    }`}
                                  >
                                    <span className="font-mono text-neutral-700">
                                      {d.min_qty}
                                      {d.max_qty ? `–${d.max_qty}` : '+'} {unitLabel}s
                                    </span>
                                    <span className="font-semibold text-[#C2410C]">
                                      {d.discount_percent}% off (
                                      {formatETB(
                                        selectedProduct.base_price * (1 - d.discount_percent / 100)
                                      )}
                                      /{unitLabel})
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Next Bulk Tier Nudge */}
                        {(() => {
                          const nextTier = [...(selectedProduct.discounts || [])]
                            .filter(
                              (d) =>
                                d.min_qty > detailQty &&
                                d.min_qty <= selectedProduct.stock_qty &&
                                d.discount_percent > bestDiscount
                            )
                            .sort((a, b) => a.min_qty - b.min_qty)[0];
                          if (!nextTier) return null;
                          return (
                            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px]">
                              <span className="text-neutral-700 inline-flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                                Add{' '}
                                <strong className="font-mono text-[#C2410C]">
                                  {nextTier.min_qty - detailQty}
                                </strong>{' '}
                                more for{' '}
                                <strong className="text-[#C2410C]">
                                  {nextTier.discount_percent}% off
                                </strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => setDetailQty(nextTier.min_qty)}
                                className="px-2 py-0.5 rounded bg-[#EA580C] text-white font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap"
                              >
                                Jump to {nextTier.min_qty}
                              </button>
                            </div>
                          );
                        })()}

                        {/* Live Subtotal + Delivery Summary */}
                        <div className="pt-2 border-t border-neutral-200 space-y-1 text-xs">
                          <div className="flex justify-between text-neutral-600">
                            <span>
                              Items ({detailQty} × {formatETB(unitPrice)})
                            </span>
                            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                              {formatETB(unitPrice * detailQty)}
                            </span>
                          </div>
                          <div className="flex justify-between text-neutral-600">
                            <span>Est. Delivery ({previewZone})</span>
                            <span className="font-mono tabular-nums">
                              {previewFee === 0 ? 'FREE' : formatETB(previewFee)}
                            </span>
                          </div>
                          <div className="flex justify-between font-bold text-sm text-neutral-900 pt-1">
                            <span>Estimated Total</span>
                            <span className="font-mono text-[#C2410C] tabular-nums">
                              {formatETB(unitPrice * detailQty + previewFee)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Dual Sticky-Friendly Buy Actions */}
                      <div className="sticky bottom-0 bg-white pt-2 pb-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={
                            selectedProduct.stock_qty < moq ||
                            addingId === selectedProduct.id ||
                            buyingNowId === selectedProduct.id ||
                            isOwnItem
                          }
                          onClick={async () => {
                            await handleQuickAdd(selectedProduct, detailQty, false);
                            setSelectedProduct(null);
                          }}
                          className="py-2.5 px-4 min-h-[42px] rounded-xl border-2 border-[#EA580C] bg-white text-[#C2410C] text-sm font-semibold hover:bg-[#FFF7ED] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isOwnItem
                            ? 'Your Shop Listing'
                            : selectedProduct.stock_qty < moq
                            ? `Insufficient Stock (MOQ ${moq})`
                            : addingId === selectedProduct.id
                            ? 'Adding...'
                            : 'Add to Bag'}
                        </button>

                        <button
                          type="button"
                          disabled={
                            selectedProduct.stock_qty < moq ||
                            addingId === selectedProduct.id ||
                            buyingNowId === selectedProduct.id ||
                            isOwnItem
                          }
                          onClick={async () => {
                            await handleQuickAdd(selectedProduct, detailQty, true);
                            setSelectedProduct(null);
                          }}
                          className="py-2.5 px-4 min-h-[42px] rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                        >
                          <span>
                            {buyingNowId === selectedProduct.id
                              ? 'Opening Checkout...'
                              : `Buy Now · ${formatETB(unitPrice * detailQty)}`}
                          </span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </button>
                      </div>

                      <p className="text-[11px] text-neutral-500">
                        Protected by iSaw market Trade Assurance · Minimum order {moq} {unitLabel}
                        {moq > 1 ? 's' : ''}.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Post RFQ Modal */}
      {rfqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitRfq}
            className="bg-white rounded-2xl max-w-lg w-full border border-neutral-200 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  Post Wholesale Buying Request (RFQ)
                </h3>
                <p className="text-xs text-neutral-500">
                  Verified iSaw market suppliers receive instant alerts to bid on your order.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRfqModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {rfqError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {rfqError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Product / Sourcing Title
                </label>
                <input
                  required
                  value={rfqTitle}
                  onChange={(e) => setRfqTitle(e.target.value)}
                  placeholder="e.g. 25x Studio Headphones for Addis Office"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Category
                  </label>
                  <select
                    value={rfqCategory}
                    onChange={(e) => setRfqCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    {BASE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={rfqQty}
                    onChange={(e) => setRfqQty(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Unit</label>
                  <select
                    value={rfqUnit}
                    onChange={(e) => setRfqUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Target Price / {rfqUnit} (ETB, optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rfqTargetPrice}
                    onChange={(e) => setRfqTargetPrice(e.target.value)}
                    placeholder="e.g. 4200"
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Destination City
                  </label>
                  <input
                    required
                    value={rfqDestCity}
                    onChange={(e) => setRfqDestCity(e.target.value)}
                    placeholder="Addis Ababa"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Specifications &amp; Delivery Requirements
                </label>
                <textarea
                  required
                  rows={3}
                  value={rfqDetails}
                  onChange={(e) => setRfqDetails(e.target.value)}
                  placeholder="Describe specs, warranty expectations, packaging, or required delivery timeline..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px] text-[#C2410C] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Trade Assurance Guard: Do not include phone numbers, bank accounts, or external chat links in your RFQ. Pay through iSaw market Escrow to keep 6-character handoff protection.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRfqModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rfqSubmitting}
                  className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                >
                  {rfqSubmitting ? 'Publishing...' : 'Publish Buying Request'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Contact Supplier Modal */}
      {contactTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <form
            onSubmit={handleSendContact}
            className="bg-white rounded-2xl max-w-md w-full border border-neutral-200 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  Contact {contactTarget.supplierName}
                </h3>
                <p className="text-xs text-neutral-500">
                  Direct wholesale messaging via iSaw market
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {contactError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {contactError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Subject</label>
                <input
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Message to Supplier
                </label>
                <textarea
                  required
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Ask about bulk pricing, stock availability, lead time, or custom packaging..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px] text-[#C2410C] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Keep all negotiations and payments inside iSaw market Escrow. Sharing phone numbers, CBE accounts, or Telegram/WhatsApp handles before checkout is blocked.
                </span>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setContactTarget(null)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contactSending}
                  className="px-5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                >
                  {contactSending ? 'Sending...' : 'Send Inquiry'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Report Off-Platform Solicitation Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitBypassReport}
            className="bg-white rounded-2xl max-w-md w-full border border-neutral-200 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                <div>
                  <h3 className="font-display text-base font-bold text-neutral-900">
                    Report Off-Platform Deal
                  </h3>
                  <p className="text-xs text-neutral-500">Account: {reportTarget.label}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {reportError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {reportError}
                </div>
              )}

              <p className="text-xs text-neutral-600">
                Off-platform cash or direct transfers void iSaw market Escrow protection and 6-character delivery verification. Operations Admin reviews every report.
              </p>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Violation Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                >
                  <option value="Asked for direct bank transfer / Telebirr outside checkout">
                    Asked for direct bank transfer / Telebirr outside checkout
                  </option>
                  <option value="Shared phone number or Telegram/WhatsApp to bypass Escrow">
                    Shared phone number or Telegram/WhatsApp to bypass Escrow
                  </option>
                  <option value="Refused iSaw market 6-character handoff verification">
                    Refused iSaw market 6-character handoff verification
                  </option>
                  <option value="Other off-platform solicitation">
                    Other off-platform solicitation
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Additional Context (optional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Briefly describe what happened..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="px-5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
                >
                  {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
