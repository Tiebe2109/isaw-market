import { useState, useEffect, useCallback } from 'react';
import { X, Trash2, MapPin, Plus, ShieldAlert, Upload, CheckCircle2, Copy } from 'lucide-react';
import type { CartItem, Address, User, EscrowAccountsConfig } from '../types';
import { apiFetch, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';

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
  onRefreshCart: () => Promise<void>;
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

export function CartDrawer({
  open,
  onClose,
  user,
  items,
  onRefreshCart,
  onOrderPlaced,
  onOpenAccount,
  onToast,
}: CartDrawerProps) {
  const { t, getProductName } = useI18n();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | ''>('');
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'Telebirr' | 'CBE'>('COD');
  const [paymentRef, setPaymentRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [placing, setPlacing] = useState(false);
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
  }, [items]);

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
        .catch(() => {
          // keep default escrow numbers
        });
    }
    if (open && user) {
      loadAddresses();
      setNewFullName(user.name);
      setNewPhone(user.phone && !user.phone.startsWith('google:') ? user.phone : '');
    }
  }, [open, user, loadAddresses]);

  const selectedItems = items.filter((i) => selectedIds.includes(i.cart_id));
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;
  const userRealPhone = user?.phone && !user.phone.startsWith('google:') ? user.phone : '';
  const smsRecipientPhone = selectedAddress?.phone_number || userRealPhone;
  const hasThirdPartySelected = selectedItems.some((i) => i.seller_role !== 'admin');
  const hasCodOnlySelected = selectedItems.some((i) => i.delivery_type === 'cod_only');
  const codDisallowed = hasThirdPartySelected || estimate?.cod_allowed === false;
  const codOnlyBlocked = hasCodOnlySelected || !!estimate?.cod_only_required;
  const hasPaymentConflict = (codDisallowed && codOnlyBlocked) || !!estimate?.cod_conflict;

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

  if (!open) return null;

  const toggleSelect = (cartId: number) => {
    setSelectedIds((prev) =>
      prev.includes(cartId) ? prev.filter((id) => id !== cartId) : [...prev, cartId]
    );
  };

  const updateQty = async (cartId: number, qty: number) => {
    if (qty < 1) return;
    try {
      await apiFetch('/api/cart/update', {
        method: 'PUT',
        body: JSON.stringify({ cart_item_id: cartId, new_quantity: qty }),
      });
      await onRefreshCart();
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const removeItem = async (cartId: number) => {
    try {
      await apiFetch(`/api/cart/${cartId}`, { method: 'DELETE' });
      await onRefreshCart();
      onToast('Removed from bag');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleSaveAddress = async () => {
    if (!newStreet.trim() || !newFullName.trim() || !newPhone.trim()) {
      onToast('Complete recipient name, phone, and street address', 'err');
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
      onToast('Delivery address saved');
    } catch (err) {
      onToast((err as Error).message, 'err');
    }
  };

  const handleCheckout = async () => {
    if (!selectedAddressId) {
      onToast('Select or add a delivery address', 'err');
      return;
    }
    if (selectedIds.length === 0) {
      onToast('Select at least one item to order', 'err');
      return;
    }
    if (hasPaymentConflict) {
      onToast(
        'Admin COD-Only items cannot be combined with third-party shop items. Uncheck one to proceed.',
        'err'
      );
      return;
    }
    if (codDisallowed && paymentMethod === 'COD') {
      onToast('Third-party shop orders require upfront Telebirr or CBE payment.', 'err');
      return;
    }
    if (codOnlyBlocked && paymentMethod !== 'COD') {
      onToast('One or more selected items require Cash on Delivery (COD).', 'err');
      return;
    }
    if ((paymentMethod === 'Telebirr' || paymentMethod === 'CBE')) {
      const trimmedRef = paymentRef.trim();
      if (!trimmedRef) {
        onToast(`Enter your ${paymentMethod} transaction reference`, 'err');
        return;
      }
      if (!/^[A-Za-z0-9._-]{4,64}$/.test(trimmedRef)) {
        onToast('Transaction reference must be 4–64 letters, numbers, dots, underscores, or hyphens.', 'err');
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
          ? `Order #${res.orderId} placed — SMS confirmation sent to ${smsRecipientPhone}`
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


  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="w-full max-w-xl bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-neutral-900">
              {t('cart.title')}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {t('cart.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {!user ? (
            <div className="border border-neutral-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-neutral-900">
                {t('cart.signInTitle')}
              </p>
              <p className="text-xs text-neutral-500">
                Sign in or create an account with your phone/email and password to save addresses and place orders.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0A6640] text-white text-xs font-semibold hover:bg-[#085233] cursor-pointer"
              >
                {t('store.signInRegister')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="border border-neutral-200 rounded-xl py-16 text-center">
              <p className="text-sm font-semibold text-neutral-800">{t('cart.emptyTitle')}</p>
              <p className="text-xs text-neutral-500 mt-1">
                {t('cart.emptySubtitle')}
              </p>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                  <span>{t('cart.selectedItems', { selected: selectedIds.length, total: items.length })}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === items.length ? [] : items.map((i) => i.cart_id)
                      )
                    }
                    className="text-[#0A6640] hover:underline cursor-pointer"
                  >
                    {selectedIds.length === items.length ? t('cart.deselectAll') : t('cart.selectAll')}
                  </button>
                </div>

                <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden">
                  {items.map((item) => {
                    const estItem = estimate?.breakdown.find((b) => b.cart_id === item.cart_id);
                    const checked = selectedIds.includes(item.cart_id);
                    const moq = Math.max(1, item.moq || 1);
                    const unitLabel = item.unit_label || 'piece';
                    const atMoqFloor = item.quantity <= moq;
                    return (
                      <div key={item.cart_id} className="p-4 flex gap-3.5 items-start bg-white">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(item.cart_id)}
                          className="mt-1.5 w-4 h-4 accent-[#0A6640] cursor-pointer"
                        />
                        <img
                          src={item.main_image}
                          alt={item.name_en}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-lg object-cover bg-neutral-100 border border-neutral-200 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-neutral-900 truncate">
                                {getProductName(item)}
                              </h4>
                              {item.rfq_quote_id && (
                                <span className="inline-block mt-0.5 text-[10px] font-semibold text-[#0A6640]">
                                  Negotiated RFQ Quote · {formatETB(item.unit_price)}/{unitLabel}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.cart_id)}
                              className="text-neutral-400 hover:text-red-600 cursor-pointer shrink-0"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{item.seller_role === 'admin' ? 'Platform Fleet' : 'Verified Supplier Fleet'}</span>
                            <span>·</span>
                            <span>
                              MOQ {moq} {unitLabel}
                            </span>
                            <span>·</span>
                            <span>
                              {estItem
                                ? estItem.delivery_fee === 0
                                  ? 'Free delivery'
                                  : `+ ${formatETB(estItem.delivery_fee)} delivery`
                                : item.delivery_type}
                            </span>
                            {item.discount_percent > 0 && !item.rfq_quote_id && (
                              <>
                                <span>·</span>
                                <span className="text-[#0A6640] font-semibold">
                                  {item.discount_percent}% bulk off
                                </span>
                              </>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="flex items-center border border-neutral-200 rounded-lg">
                                <button
                                  type="button"
                                  disabled={atMoqFloor}
                                  title={
                                    atMoqFloor
                                      ? `Minimum order quantity is ${moq} ${unitLabel}`
                                      : 'Decrease quantity'
                                  }
                                  onClick={() => updateQty(item.cart_id, item.quantity - 1)}
                                  className="px-2.5 py-1 text-xs font-semibold hover:bg-neutral-100 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  −
                                </button>
                                <span className="px-2.5 font-mono text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.cart_id, item.quantity + 1)}
                                  className="px-2.5 py-1 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                              <span className="text-[11px] text-neutral-500">
                                {unitLabel}{item.quantity > 1 ? 's' : ''}
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                                {formatETB(item.unit_price * item.quantity)}
                              </div>
                              <div className="font-mono text-[10px] text-neutral-500 tabular-nums">
                                {formatETB(item.unit_price)}/{unitLabel}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="border border-neutral-200 rounded-xl p-4 space-y-3 bg-neutral-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700">
                    <MapPin className="w-4 h-4 text-[#0A6640]" />
                    <span>{t('cart.deliveryDestination')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddAddress((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A6640] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {showAddAddress ? t('cart.cancel') : t('cart.addAddress')}
                  </button>
                </div>

                {!showAddAddress ? (
                  addresses.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No saved addresses yet. Click &ldquo;Add Address&rdquo; above.
                    </p>
                  ) : (
                    <select
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0A6640]"
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}: {a.city}
                          {a.subcity_region ? ` (${a.subcity_region})` : ''} — {a.specific_address}
                        </option>
                      ))}
                    </select>
                  )
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        placeholder="Label (Home, Office)"
                        className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                      />
                      <select
                        value={newZone}
                        onChange={(e) =>
                          setNewZone(e.target.value as 'addis_ababa' | 'outside_addis')
                        }
                        className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                      >
                        <option value="addis_ababa">Inside Addis Ababa</option>
                        <option value="outside_addis">Outside Addis (Regional)</option>
                      </select>
                    </div>

                    {newZone === 'addis_ababa' ? (
                      <select
                        value={newSubcity}
                        onChange={(e) => setNewSubcity(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                      >
                        {ADDIS_SUBCITIES.map((s) => (
                          <option key={s} value={s}>
                            {s} Subcity
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                      >
                        {REGIONAL_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={newFullName}
                        onChange={(e) => setNewFullName(e.target.value)}
                        placeholder="Recipient Name"
                        className="px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                      />
                      <input
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="09xxxxxxxx"
                        className="px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white"
                      />
                    </div>

                    <input
                      value={newStreet}
                      onChange={(e) => setNewStreet(e.target.value)}
                      placeholder="Street, building, floor, or Kebele"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                    />
                    <input
                      value={newLandmark}
                      onChange={(e) => setNewLandmark(e.target.value)}
                      placeholder="Nearby landmark (optional)"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveAddress}
                      className="w-full py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                    >
                      Save Address
                    </button>
                  </div>
                )}
              </div>

              {/* Payment Method */}
              <div className="border border-neutral-200 rounded-xl p-4 space-y-3">
                <div className="text-xs font-semibold text-neutral-700">{t('cart.paymentMethod')}</div>

                {hasPaymentConflict ? (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    <span>
                      Checkout conflict: Admin COD-Only items require Cash on Delivery, while third-party shop items require upfront Telebirr or CBE payment. Uncheck one group above to place separate orders.
                    </span>
                  </div>
                ) : codOnlyBlocked ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      One or more selected Admin Flagship items are Cash on Delivery (COD) only. Digital transfers are disabled for this order.
                    </span>
                  </div>
                ) : codDisallowed ? (
                  <div className="p-3 rounded-lg bg-[#F3FAF6] border border-[#B7E1CD] text-xs text-[#0A6640] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#0A6640]" />
                    <span>
                      <strong>iSaw market Trade Assurance:</strong> Verified supplier wholesale orders use upfront Telebirr or CBE escrow until your 6-character delivery handoff code is verified. Cash on Delivery is available only for Flagship listings.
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
                        className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? 'border-[#0A6640] bg-[#E6F4EE] text-[#0A6640]'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        {method === 'COD' ? t('cart.cashOnDelivery') : method}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'COD' && !codDisallowed && !hasPaymentConflict ? (
                  <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0A6640]" />
                    Admin Flagship COD orders bypass transfer verification and enter agent dispatch immediately.
                  </p>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-neutral-100">
                    <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 flex items-center justify-between gap-2">
                      {paymentMethod === 'CBE' ? (
                        <div>
                          Transfer exact total to{' '}
                          <strong className="font-mono text-neutral-900">
                            CBE {escrowAccounts.cbe_account}
                          </strong>{' '}
                          <span className="text-neutral-500">({escrowAccounts.cbe_name})</span> and enter your FT reference below.
                        </div>
                      ) : (
                        <div>
                          Send via Telebirr to{' '}
                          <strong className="font-mono text-neutral-900">
                            {escrowAccounts.telebirr_number}
                          </strong>{' '}
                          <span className="text-neutral-500">({escrowAccounts.telebirr_name})</span> and paste your transaction reference below.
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
                          onToast(`Copied ${paymentMethod} escrow account (${acct})`);
                        }}
                        className="p-1.5 rounded border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A6640] hover:text-[#0A6640] cursor-pointer shrink-0"
                        title="Copy escrow account"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder={
                        paymentMethod === 'CBE' ? 'Transaction ID (e.g. FT26050D5LKK)' : 'Telebirr Ref ID'
                      }
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0A6640]"
                    />
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-600 cursor-pointer hover:border-[#0A6640]">
                      <Upload className="w-4 h-4 text-neutral-500" />
                      <span className="truncate">
                        {proofFile ? proofFile.name : t('cart.uploadReceipt')}
                      </span>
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
                            onToast('Only PNG, JPG, WEBP, or GIF receipt screenshots are accepted.', 'err');
                            e.target.value = '';
                            return;
                          }
                          if (file.size > 5 * 1024 * 1024) {
                            onToast('Receipt image must be 5 MB or smaller.', 'err');
                            e.target.value = '';
                            return;
                          }
                          setProofFile(file);
                        }}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[11px] text-neutral-500 leading-relaxed">
                      Receipts are stored privately in encrypted access-controlled storage, checked for duplicate references, and visible only to you and Operations Admins.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Totals & Place Order */}
        {user && items.length > 0 && (
          <div className="p-6 border-t border-neutral-200 bg-neutral-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>{t('cart.itemsSubtotal')}</span>
                <span className="font-mono tabular-nums">
                  {formatETB(estimate?.total_items ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>
                  {t('cart.deliveryLabel', {
                    zone: estimate
                      ? estimate.is_addis
                        ? `Addis · ${estimate.subcity}`
                        : estimate.city
                      : '...',
                  })}
                </span>
                <span className="font-mono tabular-nums">
                  {estimate && estimate.total_delivery === 0
                    ? 'FREE'
                    : formatETB(estimate?.total_delivery ?? 0)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-base text-neutral-900 pt-2 border-t border-neutral-200">
                <span>{t('cart.totalDue')}</span>
                <span className="font-mono text-[#0A6640] tabular-nums">
                  {formatETB(estimate?.grand_total ?? 0)}
                </span>
              </div>
            </div>

            {smsRecipientPhone && (
              <div className="text-[11px] text-neutral-500 flex items-center justify-between gap-2">
                <span>Order &amp; delivery SMS alerts will be sent to</span>
                <span className="font-mono font-semibold text-neutral-700">{smsRecipientPhone}</span>
              </div>
            )}

            <button
              type="button"
              disabled={placing || selectedIds.length === 0 || !selectedAddressId || hasPaymentConflict}
              onClick={handleCheckout}
              className="w-full py-3 rounded-xl bg-[#0A6640] text-white text-sm font-semibold hover:bg-[#085233] transition-colors cursor-pointer disabled:opacity-50"
            >
              {placing
                ? t('cart.processingOrder')
                : hasPaymentConflict
                ? 'Separate Conflicting Items to Order'
                : t('cart.placeOrder', { method: paymentMethod })}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
