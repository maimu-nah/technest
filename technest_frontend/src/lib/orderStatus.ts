import { CheckCircle, Clock, Package, RotateCcw, Truck, XCircle } from 'lucide-react';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: '#e8a317',
  confirmed: '#5c7a0a',
  processing: '#8fbe0a',
  shipped: '#d18c0a',
  out_for_delivery: '#b07408',
  delivered: '#5f8c3a',
  cancelled: '#b42318',
  refunded: '#b42318',
};

export const ORDER_STATUS_ICONS: Record<string, any> = {
  pending: Clock,
  confirmed: CheckCircle,
  processing: Package,
  shipped: Truck,
  out_for_delivery: Truck,
  delivered: CheckCircle,
  cancelled: XCircle,
  refunded: RotateCcw,
};

export const orderStatusLabel = (status: string) =>
  ORDER_STATUS_LABELS[status] ?? status.replace(/_/g, ' ');

export const orderStatusColor = (status: string) =>
  ORDER_STATUS_COLORS[status] ?? '#6f9400';

export const orderStatusIcon = (status: string) =>
  ORDER_STATUS_ICONS[status] ?? Package;
