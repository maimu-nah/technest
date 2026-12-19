'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider, useSession } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { useWishlistStore } from '@/store/wishlistStore';
import { useCartStore } from '@/store/cartStore';
import api from '@/lib/axios';

function WishlistSync() {
  const { data: session, status } = useSession();
  const fetchWishlist = useWishlistStore((s) => s.fetchWishlist);
  const resetWishlist = useWishlistStore((s) => s.resetWishlist);
  const syncedUserId = useRef<string | null>(null);

  const userId = (session?.user as any)?.id || session?.user?.email || '';

  useEffect(() => {
    if (status === 'authenticated') {
      if (syncedUserId.current !== userId) {
        syncedUserId.current = userId;
        void fetchWishlist();
      }
    } else if (status === 'unauthenticated') {
      syncedUserId.current = null;
      resetWishlist();
    }
  }, [status, userId, fetchWishlist, resetWishlist]);

  return null;
}

function CartSync() {
  const { data: session, status } = useSession();
  const hydrateFromBackend = useCartStore((s) => s.hydrateFromBackend);
  const setSynced = useCartStore((s) => s.setSynced);
  const syncedUserId = useRef<string | null>(null);

  const userId = (session?.user as any)?.id || session?.user?.email || '';

  useEffect(() => {
    if (status === 'unauthenticated') {
      syncedUserId.current = null;
      setSynced(false);
      return;
    }
    if (status !== 'authenticated' || !userId || syncedUserId.current === userId) {
      return;
    }

    syncedUserId.current = userId;
    let cancelled = false;

    const sync = async () => {
      try {
        const { items, couponCode } = useCartStore.getState();
        const { data } = await api.post('/cart/sync', {
          items: items.map((item) => ({
            productId: item.productId,
            variantSku: item.variantSku,
            quantity: item.quantity,
          })),
          couponCode,
        });
        if (!cancelled) {
          hydrateFromBackend(data.data.cart);
          setSynced(true);
        }
      } catch {
        // Keep the local cart usable; a later session change retries.
        if (!cancelled) setSynced(false);
      }
    };

    void sync();
    return () => {
      cancelled = true;
    };
  }, [status, userId, hydrateFromBackend, setSynced]);

  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <SessionProvider>
      <WishlistSync />
      <CartSync />
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster position='top-right' />
      </QueryClientProvider>
    </SessionProvider>
  );
}
