import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  X,
  Trash2,
  MapPin,
  Plus,
  ShieldAlert,
  Upload,
  CheckCircle2,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  ShoppingBag,
  Heart,
  Sparkles,
  CreditCard,
  Truck,
  ArrowRight,
  Package,
} from 'lucide-react';
import type { CartItem, Address, User, EscrowAccountsConfig, Product } from '../types';
import { apiFetch, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useFormTranslations } from '../lib/formTranslations';
import {
  useExtraTranslations,
  tPlace,
  tDeliveryType,
  tUnit,
  tPaymentMethod,
} from '../lib/amharicHelpers';

interface EstimateResponse {
  breakdown: Array<{
    cart_id: number;
    product_id: number;
    unit_price: number;
    discount_percent: number;
    line_total: number;
    delivery_fee: number;
    delivery_handler: 'platform' | 'seller';
    delivery_type: string;
  }>;
  total_items: number;
  total_delivery: number;
  grand_total: number;
  city: string;
  subcity: string | null;
  is_addis: boolean;
  cod_only_required: boolean;
  has_third_party_items?: boolean;
  cod_allowed?: boolean;
  cod_conflict?: boolean;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  items: CartItem[];
  products?: Product[];
  onRefreshCart: () => Promise<void>;
  onAddToCart?: (productId: number, qty?: number) => Promise<void>;
  onToggleWishlist?: (productId: number) => Promise<void>;
  onOrderPlaced: (orderId: number) => void;
  onOpenAccount: () => void;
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

const REGIONAL_CITIES = [
  'Adama',
  'Bahir Dar',
  'Dessie',
  'Dire Dawa',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Mekelle',
];

type CheckoutStep = 'items' | 'delivery' | 'payment';

export function CartDrawer({
  open,
  onClose,
  user,
  items,
  products = [],
  onRefreshCart,
  onAddToCart,
  onToggleWishlist,
  onOrderPlaced,
  onOpenAccount,
  onToast,
}: CartDrawerProps) {
  const { lang, t, getProductName } = useI18n();
  const ft = useFormTranslations();
  const f = ft.forms;
  const extra = useExtraTranslations();
  const isAm = lang === 'am';
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | ''>('');
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'Telebirr' | 'CBE'>('COD');
  const [paymentRef, setPaymentRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [copiedEscrow, setCopiedEscrow] = useState(false);
  const [qtyDrafts, setQtyDrafts] = useState<Record<number, string>>({});
  const [updatingCartId, setUpdatingCartId] = useState<number | null>(null);
  const [addingRecId, setAddingRecId] = useState<number | null>(null);

  const [openSections, setOpenSections] = useState<Record<CheckoutStep, boolean>>({
    items: true,
    delivery: true,
    payment: true,
  });
  const [activeStep, setActiveStep] = useState<CheckoutStep>('items');

  const itemsSectionRef = useRef<HTMLDivElement | null>(null);
  const deliverySectionRef = useRef<HTMLDivElement | null>(null);
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);

  const [escrowAccounts, setEscrowAccounts] = useState<EscrowAccountsConfig>({
    telebirr_number: '0949497301',
    telebirr_name: 'iSaw market Escrow (Telebirr)',
    cbe_account: '1000259612474',
    cbe_name: 'iSaw market Escrow (CBE)',
  });

  // Inline new address form
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newLabel, setNewLabel] = useState('Home');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newZone, setNewZone] = useState<'addis_ababa' | 'outside_addis'>('addis_ababa');
  const [newCity, setNewCity] = useState('Addis Ababa');
  const [newSubcity, setNewSubcity] = useState('Bole');
  const [newStreet, setNewStreet] = useState('');
  const [newLandmark, setNewLandmark] = useState('');

  useEffect(() => {
    setSelectedIds((prev) => {
      const currentIds = items.map((i) => i.cart_id);
      if (prev.length === 0 && items.length > 0) return currentIds;
      const kept = prev.filter((id) => currentIds.includes(id));
      const added = currentIds.filter((id) => !prev.includes(id));
      return [...kept, ...added];
    });
    setQtyDrafts((prev) => {
      const next: Record<number, string> = {};
      for (const item of items) {
        next[item.cart_id] = String(item.quantity);
      }
      return Object.keys(next).length === 0 && Object.keys(prev).length === 0 ? prev : next;
    });
  }, [items]);

  useEffect(() => {
    if (!proofFile) {
      setProofPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(proofFile);
    setProofPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [proofFile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const loadAddresses = useCallback(async () => {
    if (!user) {
      setAddresses([]);
      setSelectedAddressId('');
      return;
    }
    try {
      const list = await apiFetch<Address[]>('/api/user/addresses');
      setAddresses(list);
      setSelectedAddressId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0];
          return def.id;
        }
        return '';
      });
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    setSelectedAddressId('');
    setAddresses([]);
    setEstimate(null);
  }, [user?.id]);

  useEffect(() => {
    if (open) {
      apiFetch<EscrowAccountsConfig>('/api/escrow/accounts')
        .then((cfg) => setEscrowAccounts(cfg))
        .catch(() => {});
    }
    if (open && user) {
      loadAddresses();
      setNewFullName(user.name);
      setNewPhone(
        user.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
          ? user.phone
          : ''
      );
    }
  }, [open, user, loadAddresses]);

  const selectedItems = items.filter((i) => selectedIds.includes(i.cart_id));
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;
  const userRealPhone =
    user?.phone && !user.phone.startsWith('google:') && !user.phone.startsWith('firebase:')
      ? user.phone
      : '';
  const smsRecipientPhone = selectedAddress?.phone_number || userRealPhone;
  const hasThirdPartySelected = selectedItems.some((i) => i.seller_role !== 'admin');
  const hasCodOnlySelected = selectedItems.some((i) => i.delivery_type === 'cod_only');
  const codDisallowed = hasThirdPartySelected || estimate?.cod_allowed === false;
  const codOnlyBlocked = hasCodOnlySelected || !!estimate?.cod_only_required;
  const hasPaymentConflict = (codDisallowed && codOnlyBlocked) || !!estimate?.cod_conflict;

  const clientSubtotal = useMemo(
    () =>
      Math.round(
        selectedItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) * 100
      ) / 100,
    [selectedItems]
  );

  const quickPicks = useMemo(() => {
    const inBagIds = new Set(items.map((i) => i.product_id));
    return products
      .filter((p) => p.is_active && p.stock_qty >= Math.max(1, p.moq || 1))
      .filter((p) => !user || p.seller_id !== user.id)
      .filter((p) => !inBagIds.has(p.id))
      .slice(0, 3);
  }, [products, items, user]);

  useEffect(() => {
    if (codDisallowed && !codOnlyBlocked && paymentMethod === 'COD') {
      setPaymentMethod('Telebirr');
    } else if (codOnlyBlocked && !codDisallowed && paymentMethod !== 'COD') {
      setPaymentMethod('COD');
    }
  }, [codDisallowed, codOnlyBlocked, paymentMethod]);

  useEffect(() => {
    if (!open || !user || !selectedAddressId || selectedIds.length === 0) {
      setEstimate(null);
      return;
    }
    apiFetch<EstimateResponse>(
      `/api/cart/delivery-estimate?address_id=${selectedAddressId}&cart_ids=${selectedIds.join(',')}`
    )
      .then((res) => {
        setEstimate(res);
      })
      .catch(() => setEstimate(null));
  }, [open, user, selectedAddressId, selectedIds, items]);

  const jumpToStep = (step: CheckoutStep) => {
    setActiveStep(step);
    setOpenSections((prev) => ({ ...prev, [step]: true }));
    const refMap: Record<CheckoutStep, React.RefObject<HTMLDivElement | null>> = {
      items: itemsSectionRef,
      delivery: deliverySectionRef,
      payment: paymentSectionRef,
    };
    requestAnimationFrame(() => {
      refMap[step].current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const toggleSection = (step: CheckoutStep) => {
    setOpenSections((prev) => ({ ...prev, [step]: !prev[step] }));
    setActiveStep(step);
  };

  const toggleSelect = (cartId: number) => {
    setSelectedIds((prev) =>
      prev.includes(cartId) ? prev.filter((id) => id !== cartId) : [...prev, cartId]
    );
  };

  const updateQty = async (cartId: number, qty: number) => {
    if (qty < 1) return;
    setUpdatingCartId(cartId);
    try {
      await apiFetch('/api/cart/update', {
        method: 'PUT',
        body: JSON.stringify({ cart_item_id: cartId, new_quantity: qty }),
      });
      await onRefreshCart();
    } catch (err) {
      onToast((err as Error).message, 'err');
      const existing = items.find((i) => i.cart_id === cartId);
      if (existing) {
        setQtyDrafts((prev) => ({ ...prev, [cartId]: String(existing.quantity) }));
      }
    } finally {
      setUpdatingCartId(null);
    }
  };

  const commitDraftQty = (item: CartItem) => {
    const raw = qtyDrafts[item.cart_id];
    const parsed = Math.floor(Number(raw));
    const moq = Math.max(1, item.moq || 1);
    const maxStock = Math.max(moq, item.stock_qty);
    if (!Number.isFinite(parsed) || parsed < moq) {
      setQtyDrafts((prev) => ({ ...prev, [item.cart_id]: String(item.quantity) }));
      if (Number.isFinite(parsed) && parsed < moq) {
        onToast(
          isAm
            ? `ዝቅተኛው የትዕዛዝ መጠን ${moq} ${tUnit(item.unit_label || 'piece', lang)} ነው`
            : `Minimum order quantity is ${moq} ${item.unit_label || 'piece'}(s)`,
          'err'
        );
      }
      return;
    }
    const clamped = Math.min(maxStock, parsed);
    if (clamped !== item.quantity) {
      void updateQty(item.cart_id, clamped);
    } else {
      setQtyDrafts((prev) => ({ ...prev, [item.cart_id]: String(item.quantity) }));
    }
  };

  const removeItem = async (cartId: number) => {
    try {
      await apiFetch(`/api/cart/${cartId}`, { method: 'DELETE' });
      await onRefreshCart();
      onToast(isAm ? 'ከዘንቢል ተወግዷል' : 'Removed from bag');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const saveItemForLater = async (item: CartItem) => {
    try {
      if (onToggleWishlist) {
        await onToggleWishlist(item.product_id);
      }
      await apiFetch(`/api/cart/${item.cart_id}`, { method: 'DELETE' });
      await onRefreshCart();
      onToast(isAm ? 'በተወዳጆች ተቀምጦ ከዘንቢል ተወግዷል' : 'Saved to wishlist & removed from bag');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleSaveAddress = async () => {
    if (!newStreet.trim() || !newFullName.trim() || !newPhone.trim()) {
      onToast(
        isAm
          ? 'እባክዎ የተቀባይ ስም፣ ስልክ እና የጎዳና አድራሻ ይሙሉ'
          : 'Complete recipient name, phone, and street address',
        'err'
      );
      return;
    }
    try {
      const cityVal = newZone === 'addis_ababa' ? 'Addis Ababa' : newCity;
      const subcityVal = newZone === 'addis_ababa' ? newSubcity : 'Regional';
      const res = await apiFetch<{ success: boolean; address: Address }>('/api/user/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: newLabel.trim() || 'Address',
          full_name: newFullName.trim(),
          phone_number: newPhone.trim(),
          destination_type: newZone,
          city: cityVal,
          subcity_region: subcityVal,
          specific_address: newStreet.trim(),
          landmark: newLandmark.trim(),
          is_default: true,
        }),
      });
      await loadAddresses();
      setSelectedAddressId(res.address.id);
      setShowAddAddress(false);
      setNewStreet('');
      setNewLandmark('');
      onToast(extra.cartDest.savedDestToast);
      jumpToStep('payment');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleCheckout = async () => {
    if (!selectedAddressId) {
      onToast(extra.cartDest.selectAddressBtn, 'err');
      jumpToStep('delivery');
      return;
    }
    if (selectedIds.length === 0) {
      onToast(isAm ? 'ለማዘዝ ቢያንስ አንድ እቃ ይምረጡ' : 'Select at least one item to order', 'err');
      jumpToStep('items');
      return;
    }
    if (hasPaymentConflict) {
      onToast(
        isAm
          ? 'የዋና መጋዘን በር ላይ ክፍያ ብቻ እቃዎች ከሌሎች ሻጮች እቃ ጋር አብረው አይታዘዙም። አንዱን አይምረጡ።'
          : 'Admin COD-Only items cannot be combined with third-party shop items. Uncheck one to proceed.',
        'err'
      );
      jumpToStep('items');
      return;
    }
    if (codDisallowed && paymentMethod === 'COD') {
      onToast(
        isAm
          ? 'የተረጋገጡ ሻጮች ትዕዛዝ በቅድሚያ የቴሌብር ወይም የንግድ ባንክ ክፍያ ይፈልጋል።'
          : 'Third-party shop orders require upfront Telebirr or CBE payment.',
        'err'
      );
      jumpToStep('payment');
      return;
    }
    if (codOnlyBlocked && paymentMethod !== 'COD') {
      onToast(
        isAm
          ? 'የተመረጠው እቃ በር ላይ ክፍያ ብቻ ስለሆነ ሌላ የክፍያ ዘዴ መጠቀም አይቻልም።'
          : 'One or more selected items require Cash on Delivery (COD).',
        'err'
      );
      jumpToStep('payment');
      return;
    }
    if (paymentMethod === 'Telebirr' || paymentMethod === 'CBE') {
      const trimmedRef = paymentRef.trim();
      if (!trimmedRef) {
        onToast(
          isAm
            ? `እባክዎ የ${tPaymentMethod(paymentMethod, lang)} የግብይት መለያ ቁጥርዎን ያስገቡ`
            : `Enter your ${paymentMethod} transaction reference`,
          'err'
        );
        jumpToStep('payment');
        return;
      }
      if (!/^[A-Za-z0-9._-]{4,64}$/.test(trimmedRef)) {
        onToast(
          isAm
            ? 'የግብይት መለያ ቁጥሩ ከ4–64 ፊደላት ወይም ቁጥሮች መሆን አለበት።'
            : 'Transaction reference must be 4–64 letters, numbers, dots, underscores, or hyphens.',
          'err'
        );
        jumpToStep('payment');
        return;
      }
    }

    setPlacing(true);
    try {
      const formData = new FormData();
      formData.append('address_id', String(selectedAddressId));
      formData.append('selected_cart_ids', JSON.stringify(selectedIds));
      formData.append('payment_method', paymentMethod);
      if (paymentRef.trim()) formData.append('payment_reference', paymentRef.trim());
      if (proofFile) formData.append('proof_image', proofFile);

      const res = await apiFetch<{ success: boolean; orderId: number }>('/api/orders/place', {
        method: 'POST',
        body: formData,
      });

      await onRefreshCart();
      setPaymentRef('');
      setProofFile(null);
      onToast(
        smsRecipientPhone
          ? isAm
            ? `ትዕዛዝ #${res.orderId} ተልኳል — የማረጋገጫ አጭር መልዕክት ወደ ${smsRecipientPhone} ተልኳል`
            : `Order #${res.orderId} placed — SMS confirmation sent to ${smsRecipientPhone}`
          : isAm
          ? `ትዕዛዝ #${res.orderId} በተሳካ ሁኔታ ተልኳል`
          : `Order #${res.orderId} placed successfully`
      );
      onOrderPlaced(res.orderId);
      onClose();
    } catch (err) {
      onToast((err as Error).message, 'err');
    } finally {
      setPlacing(false);
    }
  };

  const itemsReady = selectedIds.length > 0 && !hasPaymentConflict;
  const deliveryReady = Boolean(selectedAddressId);
  const paymentReady =
    !hasPaymentConflict &&
    (paymentMethod === 'COD'
      ? !codDisallowed
      : !codOnlyBlocked && /^[A-Za-z0-9._-]{4,64}$/.test(paymentRef.trim()));

  const displayedItemsTotal = estimate ? estimate.total_items : clientSubtotal;
  const displayedDelivery = estimate ? estimate.total_delivery : null;
  const displayedGrandTotal = estimate ? estimate.grand_total : clientSubtotal;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-200 ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      {/* Slide-over Drawer */}
      <div
        className={`relative w-full max-w-xl bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl transform transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-neutral-900 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#EA580C] shrink-0" />
              <span className="truncate">{t('cart.title')}</span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 truncate">
              {t('cart.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAm ? 'ዘንቢል ዝጋ' : 'Close shopping bag'}
            className="p-2 min-w-[40px] min-h-[40px] rounded-lg text-neutral-500 hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive 3-Step Quick-Roll Navigation */}
        {user && items.length > 0 && (
          <div className="px-5 sm:px-6 py-2.5 bg-[#F8FAFC] border-b border-neutral-200 flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                {
                  key: 'items' as const,
                  num: '1',
                  label: isAm ? `እቃዎች (${selectedIds.length})` : `Items (${selectedIds.length})`,
                  done: itemsReady,
                  icon: ShoppingBag,
                },
                {
                  key: 'delivery' as const,
                  num: '2',
                  label: selectedAddress
                    ? tPlace(selectedAddress.city, lang)
                    : isAm
                    ? 'መድረሻ'
                    : 'Delivery',
                  done: deliveryReady,
                  icon: Truck,
                },
                {
                  key: 'payment' as const,
                  num: '3',
                  label:
                    paymentMethod === 'COD'
                      ? t('cart.cashOnDelivery')
                      : tPaymentMethod(paymentMethod, lang),
                  done: paymentReady,
                  icon: CreditCard,
                },
              ] as const
            ).map((step, idx) => {
              const isCurrent = activeStep === step.key;
              const StepIcon = step.icon;
              return (
                <div key={step.key} className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => jumpToStep(step.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[#0F172A] text-white'
                        : step.done
                        ? 'bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] hover:bg-[#FFEDD5]'
                        : 'bg-white text-neutral-600 border border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {step.done && !isCurrent ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                    ) : (
                      <StepIcon className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {step.num}. {step.label}
                    </span>
                  </button>
                  {idx < 2 && <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />}
                </div>
              );
            })}
          </div>
        )}

        {/* Body (Smooth Scrollable) */}
        <div className="flex-1 overflow-y-auto scroll-smooth px-5 sm:px-6 py-5 space-y-5">
          {!user ? (
            <div className="space-y-5">
              <div className="border border-neutral-200 rounded-xl p-7 text-center space-y-3 bg-[#F8FAFC]">
                <ShoppingBag className="w-9 h-9 text-[#EA580C] mx-auto" />
                <p className="text-sm font-semibold text-neutral-900">
                  {t('cart.signInTitle')}
                </p>
                <p className="text-xs text-neutral-500">
                  {extra.cartDest.signInBody}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccount();
                  }}
                  className="px-5 py-2.5 min-h-[40px] rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                >
                  {t('store.signInRegister')}
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="space-y-5">
              <div className="border border-neutral-200 rounded-xl py-10 px-6 text-center bg-[#F8FAFC] space-y-2">
                <ShoppingBag className="w-9 h-9 text-neutral-400 mx-auto" />
                <p className="text-sm font-semibold text-neutral-800">{t('cart.emptyTitle')}</p>
                <p className="text-xs text-neutral-500">
                  {t('cart.emptySubtitle')}
                </p>
              </div>

              {quickPicks.length > 0 && onAddToCart && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span>{extra.cartDest.quickAddHeading}</span>
                  </div>
                  <div className="space-y-2.5">
                    {quickPicks.map((p) => {
                      const moq = Math.max(1, p.moq || 1);
                      const unitLabel = p.unit_label || 'piece';
                      return (
                        <div
                          key={p.id}
                          className="p-3 rounded-xl border border-neutral-200 bg-white flex items-center gap-3"
                        >
                          <img
                            src={p.main_image}
                            alt={getProductName(p)}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover bg-neutral-100 border border-neutral-200 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-neutral-900 truncate">
                              {getProductName(p)}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-mono tabular-nums mt-0.5">
                              {formatETB(p.base_price, lang)} / {tUnit(unitLabel, lang)} ·{' '}
                              {isAm ? extra.storefront.minMoqLabel : 'MOQ'} {moq}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={addingRecId === p.id}
                            onClick={async () => {
                              setAddingRecId(p.id);
                              try {
                                await onAddToCart(p.id, moq);
                              } finally {
                                setAddingRecId(null);
                              }
                            }}
                            className="px-3 py-2 min-h-[38px] rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            {addingRecId === p.id
                              ? extra.storefront.addingBtn
                              : `+ ${extra.cartDest.addQtyPrefix} ${moq}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* STEP 1: BAG ITEMS */}
              <div
                ref={itemsSectionRef}
                className="border border-neutral-200 rounded-xl overflow-hidden bg-white scroll-mt-4"
              >
                <button
                  type="button"
                  onClick={() => toggleSection('items')}
                  className="w-full px-4 py-3 bg-neutral-50/80 border-b border-neutral-200 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-neutral-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <span className="w-5 h-5 rounded-md bg-[#0F172A] text-white inline-flex items-center justify-center text-[11px] font-mono">
                      1
                    </span>
                    <span>{t('cart.selectedItems', { selected: selectedIds.length, total: items.length })}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-[#C2410C] tabular-nums">
                      {formatETB(clientSubtotal, lang)}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${
                        openSections.items ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {openSections.items && (
                  <div>
                    <div className="px-4 py-2 bg-white border-b border-neutral-100 flex items-center justify-between text-xs">
                      <span className="text-neutral-500">
                        {extra.cartDest.checkItemsHint}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds(
                            selectedIds.length === items.length ? [] : items.map((i) => i.cart_id)
                          )
                        }
                        className="font-semibold text-[#C2410C] hover:underline cursor-pointer"
                      >
                        {selectedIds.length === items.length ? t('cart.deselectAll') : t('cart.selectAll')}
                      </button>
                    </div>

                    <div className="divide-y divide-neutral-200">
                      {items.map((item) => {
                        const estItem = estimate?.breakdown.find((b) => b.cart_id === item.cart_id);
                        const checked = selectedIds.includes(item.cart_id);
                        const moq = Math.max(1, item.moq || 1);
                        const unitLabel = item.unit_label || 'piece';
                        const atMoqFloor = item.quantity <= moq;
                        const atStockCap = item.quantity >= item.stock_qty;
                        const isBusy = updatingCartId === item.cart_id;

                        // Find next bulk discount tier from full product catalog
                        const catalogProd = products.find((p) => p.id === item.product_id);
                        const nextDiscountTier = !item.rfq_quote_id && catalogProd?.discounts?.length
                          ? [...catalogProd.discounts]
                              .filter(
                                (d) =>
                                  d.min_qty > item.quantity &&
                                  d.min_qty <= item.stock_qty &&
                                  d.discount_percent > item.discount_percent
                              )
                              .sort((a, b) => a.min_qty - b.min_qty)[0]
                          : undefined;

                        return (
                          <div
                            key={item.cart_id}
                            className={`p-4 flex gap-3 items-start transition-colors ${
                              checked ? 'bg-white' : 'bg-neutral-50/70 opacity-75'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelect(item.cart_id)}
                              aria-label={`Select ${item.name_en}`}
                              className="mt-1.5 w-4 h-4 accent-[#EA580C] cursor-pointer shrink-0"
                            />
                            {item.main_image ? (
                              <img
                                src={item.main_image}
                                alt={item.name_en}
                                referrerPolicy="no-referrer"
                                className="w-16 h-16 rounded-lg object-cover bg-neutral-100 border border-neutral-200 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
                                <Package className="w-5 h-5 text-neutral-400" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="text-sm font-semibold text-neutral-900 truncate">
                                    {getProductName(item)}
                                  </h4>
                                  {item.rfq_quote_id && (
                                    <span className="inline-block mt-0.5 text-[10px] font-semibold text-[#C2410C]">
                                      {extra.cartDest.negotiatedRfqQuote} · {formatETB(item.unit_price, lang)}/
                                      {tUnit(unitLabel, lang)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {onToggleWishlist && (
                                    <button
                                      type="button"
                                      onClick={() => saveItemForLater(item)}
                                      className="p-1.5 rounded-md text-neutral-400 hover:text-[#EA580C] hover:bg-[#FFF7ED] cursor-pointer"
                                      title={isAm ? 'ለበኋላ አስቀምጥ' : 'Save for later'}
                                      aria-label={isAm ? 'ለበኋላ አስቀምጥ' : 'Save item for later'}
                                    >
                                      <Heart className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeItem(item.cart_id)}
                                    className="p-1.5 rounded-md text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                    aria-label={extra.cartDest.removeBtn}
                                    title={extra.cartDest.removeBtn}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                <span>
                                  {item.seller_role === 'admin'
                                    ? extra.cartDest.platformFleet
                                    : extra.cartDest.verifiedSupplierFleet}
                                </span>
                                <span>·</span>
                                <span>
                                  {isAm ? extra.storefront.minMoqLabel : 'MOQ'} {moq}{' '}
                                  {tUnit(unitLabel, lang)}
                                </span>
                                <span>·</span>
                                <span>
                                  {estItem
                                    ? estItem.delivery_fee === 0
                                      ? tDeliveryType('free', lang)
                                      : `+ ${formatETB(estItem.delivery_fee, lang)} ${tDeliveryType(
                                          'deliverySuffix',
                                          lang
                                        )}`
                                    : tDeliveryType(item.delivery_type, lang)}
                                </span>
                                {item.discount_percent > 0 && !item.rfq_quote_id && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[#C2410C] font-semibold">
                                      {item.discount_percent}% {extra.cartDest.bulkOffSuffix}
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* Interactive Quantity Stepper + Direct Input + Quick +5 */}
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="flex items-center border border-neutral-200 rounded-lg bg-white overflow-hidden">
                                    <button
                                      type="button"
                                      disabled={atMoqFloor || isBusy}
                                      title={
                                        atMoqFloor
                                          ? isAm
                                            ? `ዝቅተኛው የትዕዛዝ መጠን ${moq} ${tUnit(unitLabel, lang)} ነው`
                                            : `Minimum order quantity is ${moq} ${unitLabel}`
                                          : isAm
                                          ? 'መጠን ቀንስ'
                                          : 'Decrease quantity'
                                      }
                                      onClick={() => updateQty(item.cart_id, item.quantity - 1)}
                                      className="px-2.5 py-1.5 text-xs font-semibold hover:bg-neutral-100 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="number"
                                      min={moq}
                                      max={item.stock_qty}
                                      value={qtyDrafts[item.cart_id] ?? String(item.quantity)}
                                      onChange={(e) =>
                                        setQtyDrafts((prev) => ({
                                          ...prev,
                                          [item.cart_id]: e.target.value,
                                        }))
                                      }
                                      onBlur={() => commitDraftQty(item)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.currentTarget.blur();
                                        }
                                      }}
                                      aria-label={`${extra.storefront.orderQtyLabel}: ${getProductName(item)}`}
                                      className="w-12 text-center font-mono text-xs font-semibold tabular-nums py-1 border-x border-neutral-200 focus:outline-none focus:bg-[#FFF7ED]"
                                    />
                                    <button
                                      type="button"
                                      disabled={atStockCap || isBusy}
                                      onClick={() => updateQty(item.cart_id, item.quantity + 1)}
                                      className="px-2.5 py-1.5 text-xs font-semibold hover:bg-neutral-100 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                    >
                                      +
                                    </button>
                                  </div>

                                  {item.stock_qty - item.quantity >= 5 && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => updateQty(item.cart_id, item.quantity + 5)}
                                      className="px-2 py-1.5 rounded-lg border border-neutral-200 text-[11px] font-mono font-semibold text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer disabled:opacity-40"
                                      title={extra.cartDest.add5Tooltip}
                                    >
                                      +5
                                    </button>
                                  )}
                                </div>

                                <div className="text-right">
                                  <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                                    {formatETB(item.unit_price * item.quantity, lang)}
                                  </div>
                                  <div className="font-mono text-[10px] text-neutral-500 tabular-nums">
                                    {formatETB(item.unit_price, lang)}/{tUnit(unitLabel, lang)}
                                  </div>
                                </div>
                              </div>

                              {/* Interactive Bulk Quantity Tiers inside Ordering Box */}
                              {!item.rfq_quote_id && catalogProd && catalogProd.discounts.length > 0 && (
                                <div className="mt-2.5 space-y-1.5">
                                  <div className="text-[11px] font-semibold text-neutral-600">
                                    {extra.cartDest.bulkQuantityTiers}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {catalogProd.discounts.map((d, idx) => {
                                      const isTierActive =
                                        item.quantity >= d.min_qty &&
                                        (d.max_qty == null || item.quantity <= d.max_qty);
                                      const targetQty = Math.max(moq, d.min_qty);
                                      const unavailable = targetQty > item.stock_qty;
                                      return (
                                        <button
                                          key={idx}
                                          type="button"
                                          disabled={isBusy || unavailable}
                                          onClick={() => updateQty(item.cart_id, targetQty)}
                                          className={`px-2 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                            isTierActive
                                              ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C] font-bold'
                                              : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C]'
                                          }`}
                                        >
                                          {d.min_qty}
                                          {d.max_qty ? `–${d.max_qty}` : '+'} · {d.discount_percent}%{' '}
                                          {extra.storefront.offLabel}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {nextDiscountTier && (
                                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[11px]">
                                      <span className="text-neutral-700">
                                        {extra.storefront.addMoreBefore}{' '}
                                        <strong className="font-mono text-[#C2410C]">
                                          {nextDiscountTier.min_qty - item.quantity}
                                        </strong>{' '}
                                        {extra.storefront.forLabel}{' '}
                                        <strong className="text-[#C2410C]">
                                          {nextDiscountTier.discount_percent}% {extra.storefront.offLabel}
                                        </strong>
                                      </span>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => updateQty(item.cart_id, nextDiscountTier.min_qty)}
                                        className="px-2 py-0.5 rounded bg-[#EA580C] text-white font-semibold hover:bg-[#C2410C] cursor-pointer whitespace-nowrap shrink-0"
                                      >
                                        {extra.cartDest.applyBtn} ({nextDiscountTier.min_qty})
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => jumpToStep('delivery')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
                      >
                        <span>{extra.cartDest.continueDelivery}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 2: DELIVERY ADDRESS */}
              <div
                ref={deliverySectionRef}
                className="border border-neutral-200 rounded-xl overflow-hidden bg-white scroll-mt-4"
              >
                <button
                  type="button"
                  onClick={() => toggleSection('delivery')}
                  className="w-full px-4 py-3 bg-neutral-50/80 border-b border-neutral-200 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-neutral-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-[#0F172A] text-white inline-flex items-center justify-center text-[11px] font-mono shrink-0">
                      2
                    </span>
                    <span className="truncate">{t('cart.deliveryDestination')}</span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {selectedAddress && (
                      <span className="text-xs font-medium text-neutral-600 truncate max-w-[160px]">
                        {selectedAddress.subcity_region && selectedAddress.subcity_region !== 'Regional'
                          ? tPlace(selectedAddress.subcity_region, lang)
                          : tPlace(selectedAddress.city, lang)}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${
                        openSections.delivery ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {openSections.delivery && (
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                        {addresses.length > 0 ? extra.cartDest.tapDestHint : extra.cartDest.addDestHint}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddAddress((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {showAddAddress ? t('cart.cancel') : t('cart.addAddress')}
                      </button>
                    </div>

                    {!showAddAddress ? (
                      addresses.length === 0 ? (
                        <div className="p-4 rounded-lg border border-dashed border-neutral-300 text-center space-y-2">
                          <p className="text-xs text-neutral-600">
                            {extra.cartDest.noSavedAddr}
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowAddAddress(true)}
                            className="px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
                          >
                            + {extra.cartDest.addDeliveryAddrBtn}
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                          {addresses.map((a) => {
                            const active = selectedAddressId === a.id;
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => setSelectedAddressId(a.id)}
                                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                                  active
                                    ? 'border-[#EA580C] bg-[#FFF7ED]/70'
                                    : 'border-neutral-200 bg-white hover:border-neutral-300'
                                }`}
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                                    <span>{a.label}</span>
                                    <span className="font-normal text-neutral-400">·</span>
                                    <span className="font-medium text-neutral-700 truncate">
                                      {a.full_name}
                                    </span>
                                  </div>
                                  <div className="text-xs text-neutral-600">
                                    {tPlace(a.city, lang)}
                                    {a.subcity_region ? ` (${tPlace(a.subcity_region, lang)})` : ''} —{' '}
                                    {a.specific_address}
                                  </div>
                                  <div className="text-[11px] font-mono text-neutral-500">
                                    {a.phone_number}
                                    {a.landmark ? ` · ${extra.cartDest.nearPrefix} ${a.landmark}` : ''}
                                  </div>
                                </div>
                                <span
                                  className={`w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                                    active ? 'border-[#EA580C] bg-[#EA580C]' : 'border-neutral-300'
                                  }`}
                                >
                                  {active && <Check className="w-2.5 h-2.5 text-white" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                            placeholder={`${f.addressLabelField} (${f.addrLabelHome}, ${f.addrLabelOffice})`}
                            className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          />
                          <select
                            value={newZone}
                            onChange={(e) =>
                              setNewZone(e.target.value as 'addis_ababa' | 'outside_addis')
                            }
                            className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          >
                            <option value="addis_ababa">{f.insideAddisBtn}</option>
                            <option value="outside_addis">{f.outsideAddisOpt}</option>
                          </select>
                        </div>

                        {newZone === 'addis_ababa' ? (
                          <select
                            value={newSubcity}
                            onChange={(e) => setNewSubcity(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          >
                            {ADDIS_SUBCITIES.map((s) => (
                              <option key={s} value={s}>
                                {tPlace(s, lang)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={newCity}
                            onChange={(e) => setNewCity(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          >
                            {REGIONAL_CITIES.map((c) => (
                              <option key={c} value={c}>
                                {tPlace(c, lang)}
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={newFullName}
                            onChange={(e) => setNewFullName(e.target.value)}
                            placeholder={f.recipientNameLabel}
                            className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          />
                          <input
                            value={newPhone}
                            onChange={(e) => setNewPhone(e.target.value)}
                            placeholder={ft.phonePlaceholder}
                            className="px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          />
                        </div>

                        <input
                          value={newStreet}
                          onChange={(e) => setNewStreet(e.target.value)}
                          placeholder={f.streetBldgLabel}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                        />
                        <input
                          value={newLandmark}
                          onChange={(e) => setNewLandmark(e.target.value)}
                          placeholder={f.landmarkLabel}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                        />
                        <button
                          type="button"
                          onClick={handleSaveAddress}
                          className="w-full py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                        >
                          {f.saveUseAddressBtn}
                        </button>
                      </div>
                    )}

                    {selectedAddressId && !showAddAddress && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => jumpToStep('payment')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
                        >
                          <span>{extra.cartDest.continuePayment}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* STEP 3: PAYMENT METHOD */}
              <div
                ref={paymentSectionRef}
                className="border border-neutral-200 rounded-xl overflow-hidden bg-white scroll-mt-4"
              >
                <button
                  type="button"
                  onClick={() => toggleSection('payment')}
                  className="w-full px-4 py-3 bg-neutral-50/80 border-b border-neutral-200 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-neutral-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <span className="w-5 h-5 rounded-md bg-[#0F172A] text-white inline-flex items-center justify-center text-[11px] font-mono">
                      3
                    </span>
                    <span>{t('cart.paymentMethod')}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-[#C2410C]">
                      {paymentMethod === 'COD'
                        ? t('cart.cashOnDelivery')
                        : tPaymentMethod(paymentMethod, lang)}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${
                        openSections.payment ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {openSections.payment && (
                  <div className="p-4 space-y-3">
                    {hasPaymentConflict ? (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                        <span>
                          {extra.cartDest.paymentConflict}:{' '}
                          {isAm
                            ? 'በር ላይ ክፍያ ብቻ የሚጠይቁ እቃዎች ከሌሎች ሻጮች እቃ ጋር አብረው አይታዘዙም። ለመቀጠል አንዱን አይምረጡ።'
                            : 'Admin COD-Only items require Cash on Delivery, while third-party shop items require upfront Telebirr or CBE payment. Uncheck one group above to place separate orders.'}
                        </span>
                      </div>
                    ) : codOnlyBlocked ? (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{extra.cartDest.codOnlyBlocked}</span>
                      </div>
                    ) : codDisallowed ? (
                      <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs text-[#C2410C] flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#C2410C]" />
                        <span>
                          <strong>{extra.cartDest.codDisallowed}</strong> {extra.cartDest.codBypassNote}
                        </span>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-3 gap-2">
                      {(['COD', 'Telebirr', 'CBE'] as const).map((method) => {
                        const disabled =
                          hasPaymentConflict ||
                          (method === 'COD' ? codDisallowed : codOnlyBlocked);
                        const active = !hasPaymentConflict && paymentMethod === method;
                        return (
                          <button
                            key={method}
                            type="button"
                            disabled={disabled}
                            onClick={() => setPaymentMethod(method)}
                            className={`py-2.5 px-3 min-h-[42px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                            }`}
                          >
                            {method === 'COD'
                              ? t('cart.cashOnDelivery')
                              : tPaymentMethod(method, lang)}
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'COD' && !codDisallowed && !hasPaymentConflict ? (
                      <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                        {isAm
                          ? 'የመደብሩ በር ላይ ክፍያ ትዕዛዞች የባንክ ማረጋገጫ ሳያስፈልጋቸው በቀጥታ ወደ መላኪያ ይገባሉ።'
                          : 'Admin Flagship COD orders bypass transfer verification and enter agent dispatch immediately.'}
                      </p>
                    ) : (
                      <div className="space-y-3 pt-2 border-t border-neutral-100">
                        <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 flex items-center justify-between gap-2">
                          {paymentMethod === 'CBE' ? (
                            <div>
                              {extra.cartDest.cbeTransferBefore}{' '}
                              <strong className="font-mono text-neutral-900">
                                {escrowAccounts.cbe_account}
                              </strong>{' '}
                              <span className="text-neutral-500">
                                ({tPlace(escrowAccounts.cbe_name, lang)})
                              </span>{' '}
                              {extra.cartDest.cbeTransferMid}{' '}
                              <strong className="font-mono text-[#C2410C]">
                                {formatETB(displayedGrandTotal, lang)}
                              </strong>{' '}
                              {extra.cartDest.cbeTransferAfter}
                            </div>
                          ) : (
                            <div>
                              {extra.cartDest.telebirrBefore}{' '}
                              <strong className="font-mono text-neutral-900">
                                {escrowAccounts.telebirr_number}
                              </strong>{' '}
                              <span className="text-neutral-500">
                                ({tPlace(escrowAccounts.telebirr_name, lang)})
                              </span>{' '}
                              {extra.cartDest.telebirrMid}{' '}
                              <strong className="font-mono text-[#C2410C]">
                                {formatETB(displayedGrandTotal, lang)}
                              </strong>{' '}
                              {extra.cartDest.telebirrAfter}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const acct =
                                paymentMethod === 'CBE'
                                  ? escrowAccounts.cbe_account
                                  : escrowAccounts.telebirr_number;
                              navigator.clipboard?.writeText(acct);
                              setCopiedEscrow(true);
                              setTimeout(() => setCopiedEscrow(false), 1800);
                              onToast(`${extra.cartDest.escrowCopiedToast} (${acct})`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-[#EA580C] hover:text-[#C2410C] cursor-pointer shrink-0 font-semibold text-[11px]"
                            title={extra.cartDest.copyBtn}
                          >
                            {copiedEscrow ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#059669]" />
                                <span>{extra.cartDest.copiedBtn}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{extra.cartDest.copyBtn}</span>
                              </>
                            )}
                          </button>
                        </div>

                        <input
                          value={paymentRef}
                          onChange={(e) => setPaymentRef(e.target.value)}
                          placeholder={
                            paymentMethod === 'CBE'
                              ? f.transRefPlaceholderCbe
                              : f.transRefPlaceholderTelebirr
                          }
                          className="w-full px-3 py-2.5 text-xs font-mono rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                        />

                        {proofPreviewUrl && proofFile ? (
                          <div className="p-2.5 rounded-lg border border-neutral-200 bg-neutral-50 flex items-center gap-3">
                            <img
                              src={proofPreviewUrl}
                              alt={t('cart.uploadReceipt')}
                              className="w-12 h-12 rounded-md object-cover border border-neutral-200 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-neutral-900 truncate">
                                {proofFile.name}
                              </div>
                              <div className="text-[11px] text-neutral-500 font-mono">
                                {Math.max(1, Math.round(proofFile.size / 1024))} {extra.cartDest.readyKbSuffix}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setProofFile(null)}
                              className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-600 hover:text-red-600 hover:border-red-300 cursor-pointer"
                            >
                              {extra.cartDest.removeBtn}
                            </button>
                          </div>
                        ) : (
                          <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-600 cursor-pointer hover:border-[#EA580C] hover:bg-[#FFF7ED]/30 transition-colors">
                            <Upload className="w-4 h-4 text-[#EA580C] shrink-0" />
                            <span className="truncate">{t('cart.uploadReceipt')}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                if (!file) {
                                  setProofFile(null);
                                  return;
                                }
                                if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
                                  onToast(extra.cartDest.invalidImageType, 'err');
                                  e.target.value = '';
                                  return;
                                }
                                if (file.size > 5 * 1024 * 1024) {
                                  onToast(extra.cartDest.imageTooLarge, 'err');
                                  e.target.value = '';
                                  return;
                                }
                                setProofFile(file);
                              }}
                              className="hidden"
                            />
                          </label>
                        )}

                        <p className="text-[11px] text-neutral-500 leading-relaxed">
                          {extra.cartDest.privateReceiptNote}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Totals & Place Order */}
        {user && items.length > 0 && (
          <div className="p-5 sm:p-6 border-t border-neutral-200 bg-neutral-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>{t('cart.itemsSubtotal')}</span>
                <span className="font-mono tabular-nums">
                  {formatETB(displayedItemsTotal, lang)}
                </span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>
                  {t('cart.deliveryLabel', {
                    zone: estimate
                      ? estimate.is_addis
                        ? `${extra.brand.addisShort} · ${tPlace(estimate.subcity, lang)}`
                        : tPlace(estimate.city, lang)
                      : selectedAddress
                      ? tPlace(selectedAddress.city, lang)
                      : extra.cartDest.selectAddress,
                  })}
                </span>
                <span className="font-mono tabular-nums">
                  {displayedDelivery === null
                    ? '—'
                    : displayedDelivery === 0
                    ? tDeliveryType('freeShort', lang)
                    : formatETB(displayedDelivery, lang)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-base text-neutral-900 pt-2 border-t border-neutral-200">
                <span>{t('cart.totalDue')}</span>
                <span className="font-mono text-[#C2410C] tabular-nums">
                  {formatETB(displayedGrandTotal, lang)}
                </span>
              </div>
            </div>

            {smsRecipientPhone && (
              <div className="text-[11px] text-neutral-500 flex items-center justify-between gap-2">
                <span>{extra.cartDest.smsAlertsWillSend}</span>
                <span className="font-mono font-semibold text-neutral-700">{smsRecipientPhone}</span>
              </div>
            )}

            <button
              type="button"
              disabled={placing || selectedIds.length === 0 || !selectedAddressId || hasPaymentConflict}
              onClick={handleCheckout}
              className="w-full py-3 min-h-[44px] rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>
                {placing
                  ? t('cart.processingOrder')
                  : hasPaymentConflict
                  ? extra.cartDest.separateConflictBtn
                  : !selectedAddressId
                  ? extra.cartDest.selectAddressBtn
                  : `${t('cart.placeOrder', {
                      method:
                        paymentMethod === 'COD'
                          ? t('cart.cashOnDelivery')
                          : tPaymentMethod(paymentMethod, lang),
                    })} · ${formatETB(displayedGrandTotal, lang)}`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
