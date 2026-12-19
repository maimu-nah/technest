import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '@/lib/axios';
import toast from 'react-hot-toast';

export interface WishlistItem {
  _id: string;
  name: string;
  brand: string;
  slug: string;
  basePrice: number;
  price: number;
  comparePrice?: number;
  variantSku: string;
  image: string;
  variantColor?: string;
  variantStorage?: string;
  stock?: number;
}

interface WishlistStore {
  items: WishlistItem[];
  isLoading: boolean;
  error: string | null;

  isInWishlist: (productId: string) => boolean;
  fetchWishlist: () => Promise<void>;
  toggleWishlist: (product: WishlistItem) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  clearWishlist: () => Promise<boolean>;
  resetWishlist: () => void;
}

const getErrorMessage = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

const toWishlistItem = (
  product: any,
  cached?: WishlistItem
): WishlistItem => {
  const variants: any[] = Array.isArray(product?.variants) ? product.variants : [];
  const variant =
    variants.find((v) => v?.sku === cached?.variantSku) ?? variants[0];

  return {
    _id: product?._id || product?.id || '',
    name: product?.name || cached?.name || '',
    brand: product?.brand || cached?.brand || '',
    slug: product?.slug || cached?.slug || '',
    basePrice: product?.basePrice ?? cached?.basePrice ?? 0,
    price:
      variant?.price ??
      product?.basePrice ??
      cached?.price ??
      cached?.basePrice ??
      0,
    comparePrice: product?.comparePrice ?? cached?.comparePrice,
    variantSku: variant?.sku ?? cached?.variantSku ?? '',
    image: variant?.images?.[0] ?? cached?.image ?? '',
    variantColor: variant?.color ?? cached?.variantColor,
    variantStorage: variant?.storage ?? cached?.variantStorage,
    stock: variant?.stock ?? cached?.stock,
  };
};

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      items: [],
      isLoading: false,
      error: null,

      isInWishlist: (productId) =>
        get().items.some((i) => i._id === productId),

      fetchWishlist: async () => {
        try {
          set({ isLoading: true, error: null });

          const { data } = await api.get('/users/wishlist');
          const products: any[] = data?.data?.products ?? [];
          const cachedById = new Map(
            get().items.map((item) => [item._id, item])
          );

          const items = products
            .map((product) =>
              toWishlistItem(
                product,
                cachedById.get(product?._id || product?.id)
              )
            )
            .filter((item) => item._id);

          set({ items, isLoading: false, error: null });
        } catch (err: any) {
          set({
            isLoading: false,
            error: getErrorMessage(err, 'Failed to load your wishlist'),
          });
        }
      },

      toggleWishlist: async (product) => {
        const already = get().isInWishlist(product._id);
        const previous = get().items;

        set({
          items: already
            ? previous.filter((i) => i._id !== product._id)
            : [...previous, product],
          error: null,
        });

        try {
          if (already) {
            await api.delete(`/users/wishlist/${product._id}`);
            toast.success('Removed from wishlist');
          } else {
            await api.post(`/users/wishlist/${product._id}`);
            toast.success('Saved to wishlist!');
          }
        } catch (err: any) {
          set({
            items: previous,
            error: getErrorMessage(err, 'Failed to update your wishlist'),
          });
          toast.error('Failed to update wishlist. Please try again.');
        }
      },

      removeFromWishlist: async (productId) => {
        const previous = get().items;
        set({
          items: previous.filter((i) => i._id !== productId),
          error: null,
        });

        try {
          await api.delete(`/users/wishlist/${productId}`);
        } catch (err: any) {
          set({
            items: previous,
            error: getErrorMessage(err, 'Failed to remove item from wishlist'),
          });
          toast.error('Failed to remove item. Please try again.');
        }
      },

      clearWishlist: async () => {
        try {
          set({ error: null });
          await api.delete('/users/wishlist');
          set({ items: [], error: null });
          return true;
        } catch (err: any) {
          set({
            error: getErrorMessage(err, 'Failed to clear your wishlist'),
          });
          toast.error('Failed to clear wishlist. Please try again.');
          return false;
        }
      },

      resetWishlist: () => set({ items: [], isLoading: false, error: null }),
    }),
    {
      name: 'tv-wishlist',
      partialize: (state) => ({ items: state.items }),
    }
  )
);
