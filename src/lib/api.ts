import type { User } from '../types';

const TOKEN_KEY = 'ethiomarket_token';
const USER_KEY = 'ethiomarket_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: User) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

function isAmharicActive(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem('isaw_lang') === 'am';
  } catch {
    return false;
  }
}

export function formatETB(amount: number | string | null | undefined, lang?: string): string {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const am = lang ? lang === 'am' : isAmharicActive();
  return am ? `${formatted} ብር` : `ETB ${formatted}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DELIVERY_TYPE_LABELS: Record<string, string> = {
  platform: 'Standard Fleet',
  free: 'Free Delivery',
  custom: 'Custom Flat Rate',
  cod_only: 'Cash on Delivery Only',
};

export const STATUS_LABELS: Record<string, string> = {
  awaiting_payment: 'Awaiting Payment Verification',
  unassigned: 'Awaiting Agent Assignment',
  assigned: 'Agent Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'En Route to Buyer',
  pending_approval: 'Code Submitted · Pending Admin',
  waiting_seller_shipment: 'Seller Packing · Awaiting Pickup',
  shipped: 'Shipped by Seller',
  delivered: 'Delivered & Verified',
  cancelled: 'Cancelled',
};

export function statusBadgeStyle(status: string): string {
  switch (status) {
    case 'delivered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'on_the_way':
    case 'picked_up':
    case 'shipped':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
    case 'pending_approval':
    case 'awaiting_payment':
    case 'waiting_seller_shipment':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
    case 'unassigned':
    case 'cancelled':
      return 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]';
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  }
}

export function getSafeTikTokUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) return null;
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractTikTokVideoId(raw?: string | null): string | null {
  const safe = getSafeTikTokUrl(raw);
  if (!safe) return null;
  const match = safe.match(/\/(?:video|v)\/(\d{8,25})/i);
  return match ? match[1] : null;
}

