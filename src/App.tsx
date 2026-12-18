import { useState, useEffect, useCallback } from 'react';
import { Navbar, type AppView } from './components/Navbar';
import { AccountModal } from './components/AccountModal';
import { StorefrontView } from './components/StorefrontView';
import { CartDrawer } from './components/CartDrawer';
import { BuyerTrackerView } from './components/BuyerTrackerView';
import { SellerHubView } from './components/SellerHubView';
import { AgentConsoleView } from './components/AgentConsoleView';
import { AdminControlView } from './components/AdminControlView';
import { ServicesView } from './components/ServicesView';
import { MisaFoodsView } from './components/MisaFoodsView';
import { DelalawView } from './components/DelalawView';
import { DelalawView } from './components/DelalawView';
import { AssistantDrawer } from './components/AssistantDrawer';
import { DestinationPromptModal } from './components/DestinationPromptModal';
import { Footer } from './components/Footer';
import { MessageSquare } from 'lucide-react';
import type { Address, CartItem, NotificationItem, Product, User } from './types';
import {
  apiFetch,
  clearSession,
  getStoredToken,
  getStoredUser,
  saveSession,
} from './lib/api';
import { useI18n } from './lib/i18n';

interface ToastState {
  id: number;
  message: string;
  type: 'ok' | 'err';
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const { t } = useI18n();
  const [view, setView] = useState<AppView>(() => {
    if (typeof window === 'undefined') return 'shop';
    if (window.location.pathname === '/services') return 'services';
    if (window.location.pathname === '/misa-150' || window.location.pathname === '/foods') return 'misa150';
    if (window.location.pathname === '/delalaw' || window.location.pathname === '/broker') return 'delalaw';
    return 'shop';
  });
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);

  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [destinationPromptOpen, setDestinationPromptOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState<string | null>(null);
  const [trackOrderId, setTrackOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [syncTick, setSyncTick] = useState(0);

  const showToast = useCallback(
    (
      message: string,
      type: 'ok' | 'err' = 'ok',
      action?: { label: string; onClick: () => void }
    ) => {
      const id = Date.now();
      setToast({
        id,
        message,
        type,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4000);
    },
    []
  );

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const list = await apiFetch<Product[]>('/api/products');
      setProducts(list);
    } catch {
      // ignore initial error
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadUserData = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setCartItems([]);
      setWishlistIds([]);
      setNotifications([]);
      setAddresses([]);
      return;
    }
    try {
      const [cart, wish, notifs, addrList] = await Promise.all([
        apiFetch<CartItem[]>('/api/cart'),
        apiFetch<number[]>('/api/wishlist'),
        apiFetch<NotificationItem[]>('/api/notifications'),
        apiFetch<Address[]>('/api/user/addresses'),
      ]);
      setCartItems(cart);
      setWishlistIds(wish);
      setNotifications(notifs);
      setAddresses(addrList);
    } catch {
      // ignore if session expired
    }
  }, []);

  // Bootstrap catalog and validate existing user session if present
  useEffect(() => {
    loadProducts();
    const existingToken = getStoredToken();
    const existingUser = getStoredUser();
    if (existingToken && existingUser) {
      apiFetch<{ user: User }>('/api/auth/me')
        .then((res) => {
          saveSession(existingToken, res.user);
          setUser(res.user);
          loadUserData(res.user);
        })
        .catch(() => {
          clearSession();
          setUser(null);
        });
    } else {
      setUser(null);
    }
  }, [loadProducts, loadUserData]);

  // Real-time Server-Sent Events (SSE) subscription for live delivery & notification updates
  useEffect(() => {
    if (!user) return;
    const token = getStoredToken();
    if (!token) return;

    const source = new EventSource(`/api/events/stream?token=${encodeURIComponent(token)}`);
    const handleSync = (event: Event) => {
      setSyncTick((t) => t + 1);
      loadProducts();
      apiFetch<NotificationItem[]>('/api/notifications')
        .then(setNotifications)
        .catch(() => {});
      try {
        const raw = (event as MessageEvent).data;
        const parsed = raw ? (JSON.parse(raw) as { kind?: string }) : null;
        if (parsed?.kind === 'shop_moderated') {
          apiFetch<{ user: User }>('/api/auth/me')
            .then((res) => {
              saveSession(token, res.user);
              setUser(res.user);
            })
            .catch(() => {});
        }
      } catch {
        // Ignore non-JSON payloads
      }
    };
    source.addEventListener('delivery:sync', handleSync);
    return () => {
      source.removeEventListener('delivery:sync', handleSync);
      source.close();
    };
  }, [user?.id, loadProducts]);

  useEffect(() => {
    if (view === 'admin' && user?.role !== 'admin') {
      setView('shop');
    } else if (view === 'agent' && user?.role !== 'agent' && user?.role !== 'admin') {
      setView('shop');
    }
  }, [view, user?.role]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetPath =
      view === 'services'
        ? '/services'
        : view === 'misa150'
        ? '/misa-150'
        : view === 'delalaw'
        ? '/delalaw'
        : '/';
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }, [view]);

  const handleAuthChange = useCallback(
    (nextUser: User | null) => {
      setUser(nextUser);
      loadUserData(nextUser);
    },
    [loadUserData]
  );

  const handleUserUpdate = useCallback((nextUser: User) => {
    setUser(nextUser);
    const token = getStoredToken();
    if (token) {
      saveSession(token, nextUser);
    }
  }, []);

  const handleAddToCart = async (
    productId: number,
    quantity = 1,
    rfqQuoteId?: number,
    openBagImmediately = false
  ) => {
    if (!user) {
      setAccountOpen(true);
      showToast(t('toast.signInToBag'), 'err');
      return;
    }
    try {
      await apiFetch('/api/cart/add', {
        method: 'POST',
        body: JSON.stringify({
          product_id: productId,
          quantity,
          ...(rfqQuoteId ? { rfq_quote_id: rfqQuoteId } : {}),
        }),
      });
      await loadUserData(user);
      if (openBagImmediately) {
        setCartOpen(true);
      } else {
        showToast(t('toast.addedToBag'), 'ok', {
          label: `${t('nav.bag')} →`,
          onClick: () => setCartOpen(true),
        });
      }
    } catch (err) {
      showToast((err as Error).message, 'err');
    }
  };

  const handleUpdateCartQty = async (cartItemId: number, newQuantity: number) => {
    if (!user) return;
    try {
      await apiFetch('/api/cart/update', {
        method: 'PUT',
        body: JSON.stringify({ cart_item_id: cartItemId, new_quantity: newQuantity }),
      });
      await loadUserData(user);
    } catch (err) {
      showToast((err as Error).message, 'err');
    }
  };

  const handleRemoveCartItem = async (cartItemId: number) => {
    if (!user) return;
    try {
      await apiFetch(`/api/cart/${cartItemId}`, { method: 'DELETE' });
      await loadUserData(user);
      showToast('Removed from bag');
    } catch (err) {
      showToast((err as Error).message, 'err');
    }
  };

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      setAccountOpen(true);
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean }>('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId }),
      });
      setWishlistIds((prev) =>
        res.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
      );
    } catch (err) {
      showToast((err as Error).message, 'err');
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const activeDestination = addresses.find((a) => a.is_default) || addresses[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activeView={view}
        onNavigate={setView}
        user={user}
        cartCount={totalBagCount}
        unreadNotifications={unreadCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <main className="flex-1">
        {view === 'shop' && (
          <StorefrontView
            products={products}
            loading={loadingProducts}
            wishlistIds={wishlistIds}
            cartItems={cartItems}
            currentUserId={user?.id}
            syncTick={syncTick}
            activeDestination={activeDestination}
            onOpenAccount={() => setAccountOpen(true)}
            onOpenDestinationPrompt={() => {
              if (!user) {
                setAccountOpen(true);
                showToast(t('toast.signInToDest'));
                return;
              }
              setDestinationPromptOpen(true);
            }}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            onUpdateCartQty={handleUpdateCartQty}
            onRemoveCartItem={handleRemoveCartItem}
            onOpenCart={() => setCartOpen(true)}
            onAskAssistant={(prompt) => {
              setAssistantPrompt(prompt);
              setAssistantOpen(true);
            }}
          />
        )}

        {view === 'services' && <ServicesView user={user} onToast={showToast} />}

        {view === 'misa150' && (
          <MisaFoodsView
            user={user}
            syncTick={syncTick}
            onOpenAccount={() => setAccountOpen(true)}
            onToast={showToast}
          />
        )}

        {view === 'delalaw' && (
          <DelalawView user={user} syncTick={syncTick} onToast={showToast} />
        )}

        {view === 'delalaw' && (
          <DelalawView user={user} syncTick={syncTick} onToast={showToast} />
        )}

        {view === 'track' && (
          <BuyerTrackerView
            user={user}
            initialOrderId={trackOrderId}
            syncTick={syncTick}
            onOpenAccount={() => setAccountOpen(true)}
            onToast={showToast}
          />
        )}

        {view === 'seller' && (
          <SellerHubView
            user={user}
            syncTick={syncTick}
            onOpenAccount={() => setAccountOpen(true)}
            onRefreshCatalog={loadProducts}
            onUserUpdate={handleUserUpdate}
            onToast={showToast}
          />
        )}

        {view === 'agent' && (user?.role === 'agent' || user?.role === 'admin') && (
          <AgentConsoleView
            user={user}
            syncTick={syncTick}
            onOpenAccount={() => setAccountOpen(true)}
            onToast={showToast}
          />
        )}

        {view === 'admin' && user?.role === 'admin' && (
          <AdminControlView
            user={user}
            syncTick={syncTick}
            onOpenAccount={() => setAccountOpen(true)}
            onToast={showToast}
          />
        )}
      </main>

      <Footer
        user={user}
        onNavigate={setView}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        user={user}
        items={cartItems}
        products={products}
        onRefreshCart={() => loadUserData(user)}
        onAddToCart={(productId, qty) => handleAddToCart(productId, qty)}
        onToggleWishlist={handleToggleWishlist}
        onOrderPlaced={(orderId) => {
          setTrackOrderId(orderId);
          setView('track');
          loadProducts();
          loadUserData(user);
        }}
        onOpenAccount={() => setAccountOpen(true)}
        onToast={showToast}
      />

      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        notifications={notifications}
        onAuthChange={handleAuthChange}
        onGoogleSignedIn={({ user: googleUser }) => {
          if (googleUser.role === 'customer' || googleUser.role === 'seller') {
            setDestinationPromptOpen(true);
          }
        }}
        onRefreshNotifications={() => loadUserData(user)}
        onNavigate={setView}
        onToast={showToast}
      />

      <DestinationPromptModal
        open={destinationPromptOpen}
        user={user}
        addresses={addresses}
        onClose={() => setDestinationPromptOpen(false)}
        onDestinationConfirmed={async () => {
          const token = getStoredToken();
          if (token) {
            try {
              const me = await apiFetch<{ user: User }>('/api/auth/me');
              saveSession(token, me.user);
              setUser(me.user);
            } catch {
              // ignore
            }
          }
          await loadUserData(user);
        }}
        onToast={showToast}
      />

      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        user={user}
        initialPrompt={assistantPrompt}
        onConsumeInitialPrompt={() => setAssistantPrompt(null)}
      />

      <button
        type="button"
        onClick={() => setAssistantOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#0F172A] text-white text-xs font-semibold shadow-lg hover:bg-[#EA580C] transition-colors cursor-pointer"
        aria-label="Open iSaw market AI Assistant"
      >
        <MessageSquare className="w-4 h-4 text-[#FB923C]" />
        <span>{t('assistant.askButton')}</span>
      </button>

      {toast && (
        <div
          role="status"
          className={`fixed top-20 right-5 z-[60] px-4 py-3 rounded-xl text-xs font-semibold shadow-lg border flex items-center gap-3 transition-all ${
            toast.type === 'err'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-[#0F172A] text-white border-slate-700'
          }`}
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                setToast(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
