import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(date));
}

export function calculateDiscount(base: number, compare: number): number {
  return Math.round((1 - base / compare) * 100);
}

/**
 * The price customers pay for the cheapest configuration. Cards, catalog
 * filters and sorting all use this value instead of basePrice/first variant.
 */
export function getEffectivePrice(product: {
  basePrice: number;
  variants?: { price: number }[];
}): number {
  if (!product.variants?.length) return product.basePrice;
  return Math.min(...product.variants.map((variant) => Number(variant.price)));
}
