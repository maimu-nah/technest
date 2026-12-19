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
  stock?: number;
}

interface BackendCartItem {
  productId: string;
  variantSku: string;
  name: string;
  image?: string | null;
  price: number;
  quantity: number;
  stock?: number | null;
  product?: {
    slug?: string;
    variants?: {
      sku: string;
      color?: string | null;
      storage?: string | null;
      stock?: number;
    }[];
  };
}

const stockLimit = (item?: { stock?: number }) =>
  typeof item?.stock === 'number' ? Math.max(0, item.stock) : Infinity;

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
    stock: item.stock ?? variant?.stock ?? undefined,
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
          const existing = get().items.find((i) => i.variantSku === item.variantSku);
          const limit = existing ? stockLimit(existing) : stockLimit(item);
          const added = Math.min(
            item.quantity,
            Math.max(0, limit - (existing?.quantity ?? 0))
          );
          if (added <= 0) return;

          set((s) => {
            const current = s.items.find((i) => i.variantSku === item.variantSku);
            if (current) {
              return {
                items: s.items.map((i) =>
                  i.variantSku === item.variantSku
                    ? { ...i, quantity: i.quantity + added }
                    : i
                ),
              };
            }
            return { items: [...s.items, { ...item, quantity: added }] };
          });
          push(
            api.post('/cart/add', {
              productId: item.productId,
              variantSku: item.variantSku,
              quantity: added,
            })
          );
        },

        removeItem: (sku) => {
          set((s) => ({ items: s.items.filter((i) => i.variantSku !== sku) }));
          push(api.delete(`/cart/items/${encodeURIComponent(sku)}`));
        },

        updateQty: (sku, qty) => {
          const item = get().items.find((i) => i.variantSku === sku);
          if (!item) return;

          const next = Math.min(Math.max(qty, 1), stockLimit(item));
          if (next <= 0) {
            get().removeItem(sku);
            return;
          }
          if (next === item.quantity) return;

          set((s) => ({
            items: s.items.map((i) => (i.variantSku === sku ? { ...i, quantity: next } : i)),
          }));
          push(
            api.put(`/cart/items/${encodeURIComponent(sku)}`, { quantity: next })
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
