import { useState, useEffect, type FormEvent } from 'react';
import { MapPin, Check, Plus, X, Truck } from 'lucide-react';
import type { Address, User } from '../types';
import { apiFetch, formatETB } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useFormTranslations } from '../lib/formTranslations';
import { tPlace, useExtraTranslations } from '../lib/amharicHelpers';

interface DestinationPromptModalProps {
  open: boolean;
  user: User | null;
  addresses: Address[];
  onClose: () => void;
  onDestinationConfirmed: (address: Address) => Promise<void> | void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ADDIS_SUBCITIES: Array<{ name: string; fee: number }> = [
  { name: 'Arada', fee: 40 },
  { name: 'Addis Ketema', fee: 45 },
  { name: 'Kirkos', fee: 45 },
  { name: 'Lideta', fee: 45 },
  { name: 'Bole', fee: 50 },
  { name: 'Nifas Silk-Lafto', fee: 55 },
  { name: 'Yeka', fee: 55 },
  { name: 'Gulele', fee: 60 },
  { name: 'Lemi Kura', fee: 60 },
  { name: 'Kolfe Keranio', fee: 65 },
  { name: 'Akaky Kaliti', fee: 70 },
];

const REGIONAL_CITIES: Array<{ name: string; fee: number }> = [
  { name: 'Adama', fee: 150 },
  { name: 'Jimma', fee: 180 },
  { name: 'Hawassa', fee: 200 },
  { name: 'Dire Dawa', fee: 220 },
  { name: 'Bahir Dar', fee: 250 },
  { name: 'Dessie', fee: 260 },
  { name: 'Gondar', fee: 280 },
  { name: 'Mekelle', fee: 350 },
];

export function DestinationPromptModal({
  open,
  user,
  addresses,
  onClose,
  onDestinationConfirmed,
  onToast,
}: DestinationPromptModalProps) {
  const { lang, t } = useI18n();
  const ft = useFormTranslations();
  const f = ft.forms;
  const extra = useExtraTranslations();
  const cd = extra.cartDest;
  const [mode, setMode] = useState<'select' | 'create'>('create');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [label, setLabel] = useState('Home');
  const [zone, setZone] = useState<'addis_ababa' | 'outside_addis'>('addis_ababa');
  const [subcity, setSubcity] = useState('Bole');
  const [regionalCity, setRegionalCity] = useState('Adama');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setError(null);
    setFullName(user.name || '');
    const cleanUserPhone = user.phone && /^(09|07)\d{8}$/.test(user.phone) ? user.phone : '';
    setPhone(cleanUserPhone);

    if (addresses.length > 0) {
      setMode('select');
      const def = addresses.find((a) => a.is_default) || addresses[0];
      setSelectedId(def.id);
    } else {
      setMode('create');
      setSelectedId(null);
    }
  }, [open, user, addresses]);

  if (!open || !user) return null;

  const estimatedFee =
    zone === 'addis_ababa'
      ? ADDIS_SUBCITIES.find((s) => s.name === subcity)?.fee ?? 50
      : REGIONAL_CITIES.find((c) => c.name === regionalCity)?.fee ?? 200;

  const handleConfirmExisting = async () => {
    const picked = addresses.find((a) => a.id === selectedId) || addresses[0];
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      if (!picked.is_default) {
        await apiFetch(`/api/user/addresses/${picked.id}/default`, { method: 'PATCH' });
      }
      await onDestinationConfirmed({ ...picked, is_default: 1 });
      onToast(
        `${cd.deliveringToToast} ${tPlace(picked.city, lang)}${
          picked.subcity_region ? ` · ${tPlace(picked.subcity_region, lang)}` : ''
        }`
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNew = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = fullName.trim();
    const rawPhone = phone.replace(/[\s()-]+/g, '').trim();
    const normPhone = rawPhone.startsWith('+251')
      ? `0${rawPhone.slice(4)}`
      : rawPhone.startsWith('251')
      ? `0${rawPhone.slice(3)}`
      : rawPhone;

    if (cleanName.length < 2) {
      setError('Enter the recipient full name.');
      return;
    }
    if (!/^(09|07)\d{8}$/.test(normPhone)) {
      setError('Enter a valid 10-digit Ethiopian mobile number starting with 09 or 07.');
      return;
    }
    if (street.trim().length < 3) {
      setError('Enter your street, building, or Kebele destination details.');
      return;
    }

    setBusy(true);
    try {
      const cityVal = zone === 'addis_ababa' ? 'Addis Ababa' : regionalCity;
      const subcityVal = zone === 'addis_ababa' ? subcity : 'Regional';

      const res = await apiFetch<{ success: boolean; address: Address }>('/api/user/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim() || 'Home',
          full_name: cleanName,
          phone_number: normPhone,
          destination_type: zone,
          city: cityVal,
          subcity_region: subcityVal,
          specific_address: street.trim(),
          landmark: landmark.trim() || undefined,
          is_default: true,
        }),
      });

      await onDestinationConfirmed(res.address);
      onToast(
        `${cd.savedDestToast}: ${tPlace(res.address.city, lang)}${
          res.address.subcity_region && res.address.subcity_region !== 'Regional'
            ? ` · ${tPlace(res.address.subcity_region, lang)}`
            : ''
        }`
      );
      setStreet('');
      setLandmark('');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="destination-modal-title"
        className="w-full max-w-lg bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="destination-modal-title"
                className="font-display text-lg font-bold text-neutral-900"
              >
                {t('dest.title')}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                {t('dest.subtitle', { name: user.name.split(' ')[0] })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination prompt"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {addresses.length > 0 && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('select');
                  setError(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'select' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {t('dest.savedTab', { count: addresses.length })}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setError(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'create' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {t('dest.newTab')}
              </button>
            </div>
          )}

          {mode === 'select' && addresses.length > 0 ? (
            <div className="space-y-3">
              <div className="space-y-2">
                {addresses.map((addr) => {
                  const active = selectedId === addr.id;
                  const zoneFee =
                    addr.destination_type === 'addis_ababa'
                      ? ADDIS_SUBCITIES.find((s) => s.name === addr.subcity_region)?.fee ?? 50
                      : REGIONAL_CITIES.find((c) => c.name === addr.city)?.fee ?? 200;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedId(addr.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        active
                          ? 'border-[#EA580C] bg-[#FFF7ED]'
                          : 'border-neutral-200 bg-white hover:border-neutral-400'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
                          <span>
                            {addr.label === 'Home'
                              ? f.addrLabelHome
                              : addr.label === 'Office'
                              ? f.addrLabelOffice
                              : addr.label === 'Warehouse'
                              ? f.addrLabelWarehouse
                              : addr.label === 'Other'
                              ? f.addrLabelOther
                              : addr.label}
                          </span>
                          <span className="text-neutral-300">·</span>
                          <span className="truncate">
                            {tPlace(addr.city, lang)}
                            {addr.subcity_region && addr.subcity_region !== 'Regional'
                              ? ` (${tPlace(addr.subcity_region, lang)})`
                              : ''}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-600 truncate">
                          {addr.specific_address}
                          {addr.landmark ? ` · ${cd.nearPrefix} ${addr.landmark}` : ''}
                        </p>
                        <div className="text-xs text-neutral-500 font-mono tabular-nums">
                          {addr.full_name} · {addr.phone_number}
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-mono text-xs font-semibold text-[#C2410C] tabular-nums">
                          {formatETB(zoneFee, lang)}
                        </div>
                        {active && (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#EA580C] text-white">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setMode('create')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {cd.addAnotherDest.replace(/^\+\s*/, '')}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                  >
                    {t('dest.skip')}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !selectedId}
                    onClick={handleConfirmExisting}
                    className="px-5 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busy ? cd.confirmingBtn : t('dest.confirmBtn')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveNew} className="space-y-3.5">
              {/* Zone Selector */}
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.deliveryRegionLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setZone('addis_ababa')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      zone === 'addis_ababa'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                    }`}
                  >
                    {f.insideAddisBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setZone('outside_addis')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      zone === 'outside_addis'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                    }`}
                  >
                    {f.regionalCityBtn}
                  </button>
                </div>
              </div>

              {/* Subcity or Regional City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {zone === 'addis_ababa' ? f.addisSubcityLabel : f.destCityLabel}
                  </label>
                  {zone === 'addis_ababa' ? (
                    <select
                      value={subcity}
                      onChange={(e) => setSubcity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                    >
                      {ADDIS_SUBCITIES.map((s) => (
                        <option key={s.name} value={s.name}>
                          {tPlace(s.name, lang)} ({formatETB(s.fee, lang)})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={regionalCity}
                      onChange={(e) => setRegionalCity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                    >
                      {REGIONAL_CITIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {tPlace(c.name, lang)} ({formatETB(c.fee, lang)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {f.addressLabelField}
                  </label>
                  <select
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#EA580C]"
                  >
                    <option value="Home">{f.addrLabelHome}</option>
                    <option value="Office">{f.addrLabelOffice}</option>
                    <option value="Warehouse">{f.addrLabelWarehouse}</option>
                    <option value="Other">{f.addrLabelOther}</option>
                  </select>
                </div>
              </div>

              {/* Fleet Fee Preview Bar */}
              <div className="px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-neutral-600">
                  <Truck className="w-4 h-4 text-[#C2410C]" />
                  <span>
                    <strong className="text-neutral-900">
                      {zone === 'addis_ababa'
                        ? `${tPlace(subcity, lang)}, ${extra.brand.addisFull}`
                        : tPlace(regionalCity, lang)}
                    </strong>
                  </span>
                </span>
                <span className="font-mono font-bold text-[#C2410C] tabular-nums">
                  {formatETB(estimatedFee, lang)}
                </span>
              </div>

              {/* Recipient Name & Ethiopian Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {f.recipientNameLabel}
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={f.recipientNameLabel}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                    {f.recipientPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              {/* Street & Landmark */}
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.streetBldgLabel}
                </label>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder={f.streetBldgLabel}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  {f.landmarkLabel}
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder={f.landmarkLabel}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                >
                  {t('dest.skipForNow')}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {busy ? ft.saving : t('dest.saveBtn')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
