import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '@/lib/axios';

interface CartItem {
  productId: string;
  variantSku: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  slug?: string;
  variantColor?: string;
  variantStorage?: string;
}

interface BackendCartItem {
  productId: string;
  variantSku: string;
  name: string;
  image?: string | null;
  price: number;
  quantity: number;
  product?: {
    slug?: string;
    variants?: { sku: string; color?: string | null; storage?: string | null }[];
  };
}

interface CartStore {
  items: CartItem[];
  couponCode: string | null;
  discount: number;
  synced: boolean;
  setSynced: (synced: boolean) => void;
  hydrateFromBackend: (cart: {
    items: BackendCartItem[];
    couponCode?: string | null;
    discount?: number;
  }) => void;
  addItem: (item: CartItem) => void;
  removeItem: (sku: string) => void;
  updateQty: (sku: string, qty: number) => void;
  applyCoupon: (code: string, discount: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getCount: () => number;
}

const fromBackendItem = (item: BackendCartItem): CartItem => {
  const variant = item.product?.variants?.find((v) => v.sku === item.variantSku);
  return {
    productId: item.productId,
    variantSku: item.variantSku,
    name: item.name,
    image: item.image ?? '',
    price: item.price,
    quantity: item.quantity,
    slug: item.product?.slug,
    variantColor: variant?.color ?? undefined,
    variantStorage: variant?.storage ?? undefined,
  };
};

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => {
      // Local state stays authoritative for the UI. Backend calls are
      // fire-and-forget; the next login/cart sync reconciles any difference.
      const push = (request: Promise<unknown>) => {
        if (get().synced) void request.catch(() => undefined);
      };

      return {
        items: [],
        couponCode: null,
        discount: 0,
        synced: false,

        setSynced: (synced) => set({ synced }),
        hydrateFromBackend: (cart) =>
          set({
            items: (cart.items ?? []).map(fromBackendItem),
            couponCode: cart.couponCode ?? null,
            discount: cart.discount ?? 0,
          }),

        addItem: (item) => {
          set((s) => {
            const existing = s.items.find((i) => i.variantSku === item.variantSku);
            if (existing) {
              return {
                items: s.items.map((i) =>
                  i.variantSku === item.variantSku
                    ? { ...i, quantity: i.quantity + item.quantity }
                    : i
                ),
              };
            }
            return { items: [...s.items, item] };
          });
          push(
            api.post('/cart/add', {
              productId: item.productId,
              variantSku: item.variantSku,
              quantity: item.quantity,
            })
          );
        },

        removeItem: (sku) => {
          set((s) => ({ items: s.items.filter((i) => i.variantSku !== sku) }));
          push(api.delete(`/cart/items/${encodeURIComponent(sku)}`));
        },

        updateQty: (sku, qty) => {
          set((s) => ({
            items: s.items.map((i) => (i.variantSku === sku ? { ...i, quantity: qty } : i)),
          }));
          push(
            api.put(`/cart/items/${encodeURIComponent(sku)}`, { quantity: qty })
          );
        },

        applyCoupon: (code, discount) => set({ couponCode: code, discount }),
        clearCart: () => {
          set({ items: [], couponCode: null, discount: 0 });
          push(api.delete('/cart'));
        },

        getTotal: () => {
          const s = get();
          return s.items.reduce((n, i) => n + i.price * i.quantity, 0) - s.discount;
        },
        getCount: () => get().items.reduce((n, i) => n + i.quantity, 0),
      };
    },
    {
      name: 'tv-cart',
      partialize: (state) => ({
        items: state.items,
        couponCode: state.couponCode,
        discount: state.discount,
      }),
    }
  )
);
