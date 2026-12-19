'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  ShoppingBag, Copy, Check, Lightbulb, ArrowRight, ArrowLeft, Package, Truck,
} from 'lucide-react';
import PageTransition from '@/components/layout/PageTransition';
import { OrderTimeline } from '@/components/order/OrderTimeline';
import { useRequireAuth } from '@/hooks/useAuth';
import { formatPrice, formatDate } from '@/lib/utils';
import { orderStatusColor, orderStatusIcon, orderStatusLabel } from '@/lib/orderStatus';
import api from '@/lib/axios';

function AnimatedCheck() {
  return (
    <svg width={72} height={72} viewBox='0 0 72 72' fill='none'>
      <motion.circle
        cx={36} cy={36} r={32}
        stroke='currentColor'
        strokeWidth={3}
        strokeLinecap='round'
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
        style={{ color: '#5f8c3a' }}
      />
      <motion.path
        d='M22 37l10 10 18-20'
        stroke='currentColor'
        strokeWidth={3.5}
        strokeLinecap='round'
        strokeLinejoin='round'
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, delay: 0.3, ease: 'easeInOut' }}
        style={{ color: '#5f8c3a' }}
      />
    </svg>
  );
}

const shippingEstimates: Record<string, string> = {
  standard: '5-7 business days',
  express: '2-3 business days',
  overnight: 'Next business day',
};

function MessageState({ title, message }: { title: string; message: string }) {
  return (
    <div className='relative z-10 max-w-lg mx-auto px-4 py-16 text-center'>
      <h1 className='text-2xl font-bold mb-2' style={{ color: 'var(--tx)' }}>{title}</h1>
      <p className='text-sm mb-8' style={{ color: 'var(--tx2)' }}>{message}</p>
      <Link href='/account/orders'
        className='inline-flex items-center gap-2 font-medium px-6 py-3 rounded-xl'
        style={{ border: '1px solid var(--border)', color: 'var(--tx2)' }}>
        View my orders <ArrowRight size={15} />
      </Link>
    </div>
  );
}

function OrderConfirmationContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const { user } = useRequireAuth();
  const [copied, setCopied] = useState(false);

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', orderId],
    enabled: !!user && !!orderId,
    queryFn: async () => {
      const { data } = await api.get(`/orders/${orderId}`);
      return data.data.order;
    },
  });

  const copyOrderId = () => {
    if (!orderId) return;
    navigator.clipboard.writeText(orderId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!user) return null;

  if (!orderId) {
    return <MessageState title='No order selected' message='Open an order from your account to see its confirmation.' />;
  }
  if (isLoading) {
    return (
      <div className='relative z-10 max-w-lg mx-auto px-4 py-24 text-center'>
        <div className='w-10 h-10 mx-auto rounded-full border-2 border-t-transparent animate-spin'
          style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        <p className='text-sm mt-4' style={{ color: 'var(--tx2)' }}>Loading your order…</p>
      </div>
    );
  }
  if (isError || !order) {
    return <MessageState title='Order unavailable' message='We couldn’t load this order. Check your account orders for details.' />;
  }

  const StatusIcon = orderStatusIcon(order.status);
  const statusColor = orderStatusColor(order.status);
  const detailHref = `/account/orders/${order._id || order.id || orderId}`;

  return (
    <div className='relative min-h-screen overflow-hidden' style={{ background: 'var(--bg)' }}>
      <div className='fixed top-0 right-0 w-[600px] h-[600px] pointer-events-none'
        style={{
          background: 'linear-gradient(225deg, var(--accent-dim) 0%, transparent 60%)',
          clipPath: 'polygon(100% 0, 0 0, 100% 100%)',
        }}
      />
      <div className='fixed bottom-0 left-0 w-[400px] h-[400px] pointer-events-none opacity-40'
        style={{
          background: 'radial-gradient(ellipse at 30% 70%, rgba(95,140,58,0.08) 0%, transparent 60%)',
        }}
      />
      <div className='fixed inset-0 pointer-events-none opacity-[0.03]'
        style={{
          backgroundImage: 'radial-gradient(circle, var(--tx) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className='relative z-10 max-w-lg mx-auto px-4 py-16'>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 22 }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 250, damping: 12, delay: 0.1 }}
            className='flex justify-center mb-6'
            style={{ color: '#5f8c3a' }}
          >
            <AnimatedCheck />
          </motion.div>

          <div className='text-center mb-8'>
            <h1 className='text-[2.5rem] leading-tight font-extrabold tracking-tight mb-1'
              style={{ color: 'var(--tx)', fontFamily: 'var(--font-family-display)' }}>
              Order placed
            </h1>
            <p className='text-base' style={{ color: 'var(--tx2)' }}>
              Your order is {orderStatusLabel(order.status).toLowerCase()}
            </p>
          </div>

          {orderId && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className='rounded-xl px-4 py-3 mb-4'
              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div className='flex items-center justify-between gap-3'>
                <div className='flex items-center gap-3 min-w-0'>
                  <div className='w-2 h-2 rounded-full flex-shrink-0' style={{ background: statusColor }} />
                  <span className='text-xs uppercase tracking-widest flex-shrink-0' style={{ color: 'var(--tx3)' }}>Order</span>
                  <span className='font-mono text-sm truncate' style={{ color: 'var(--tx)' }}>{orderId}</span>
                </div>
                <button
                  onClick={copyOrderId}
                  className='flex items-center gap-1.5 text-xs font-medium rounded-lg px-3 py-1.5 transition-all duration-200 flex-shrink-0'
                  style={{
                    background: copied ? 'rgba(95,140,58,0.12)' : 'var(--card)',
                    color: copied ? '#5f8c3a' : 'var(--tx2)',
                    border: '1px solid',
                    borderColor: copied ? 'rgba(95,140,58,0.2)' : 'var(--border)',
                  }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className='flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs' style={{ color: 'var(--tx2)' }}>
                <span className='inline-flex items-center gap-1.5'>
                  <StatusIcon size={13} style={{ color: statusColor }} />
                  {orderStatusLabel(order.status)}
                </span>
                <span>{formatDate(order.createdAt)}</span>
                <span>{order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? 's' : ''}</span>
                <span>{formatPrice(order.total ?? 0)}</span>
              </div>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className='rounded-2xl p-6 mb-4'
            style={{ background: 'var(--card)', border: '1px solid var(--card-bdr)' }}
          >
            <h3 className='font-bold text-sm mb-5 text-[var(--tx)]' style={{ fontFamily: 'var(--font-family-display)' }}>
              Order Journey
            </h3>
            <OrderTimeline
              currentStatus={order.status}
              history={order.statusHistory}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55 }}
            className='rounded-2xl p-5 mb-8'
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <h3 className='font-bold text-sm mb-3' style={{ color: 'var(--tx)' }}>Delivery</h3>
            <div className='flex flex-wrap gap-x-6 gap-y-2 text-xs' style={{ color: 'var(--tx2)' }}>
              <span className='inline-flex items-center gap-1.5'>
                <Truck size={13} style={{ color: 'var(--accent)' }} />
                {order.shippingMethod
                  ? shippingEstimates[order.shippingMethod] ?? order.shippingMethod
                  : 'Shipping method to be confirmed'}
              </span>
              <span className='inline-flex items-center gap-1.5'>
                <Package size={13} style={{ color: 'var(--accent)' }} />
                {order.trackingNumber
                  ? `Tracking: ${order.carrier ? `${order.carrier} · ` : ''}${order.trackingNumber}`
                  : 'Tracking details not available yet'}
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className='rounded-2xl p-6 mb-8 text-center'
            style={{ background: 'var(--accent-dim)', border: '1px solid rgba(143,190,10,0.15)' }}
          >
            <Lightbulb size={16} className='inline-block mr-1.5 -mt-0.5' style={{ color: 'var(--accent)' }} />
            <p className='text-sm font-medium text-[var(--tx)] mb-1'>Pro Tip</p>
            <p className='text-xs' style={{ color: 'var(--tx2)' }}>
              Track your order anytime from your account dashboard.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className='flex flex-col gap-3'
          >
            <Link href='/products'
              className='flex items-center justify-center gap-2 font-bold py-4 rounded-2xl text-white transition-all duration-300'
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))' }}
            >
              <ShoppingBag size={18} />
              Continue Shopping
            </Link>
            <Link href={detailHref}
              className='flex items-center justify-center gap-2 font-medium py-3.5 rounded-2xl transition-all duration-200'
              style={{
                border: '1px solid var(--border)',
                color: 'var(--tx2)',
                background: 'var(--card)',
                backdropFilter: 'blur(12px)',
              }}
            >
              <ArrowRight size={16} />
              View Order Details
            </Link>
            <Link href='/'
              className='flex items-center justify-center gap-1.5 text-center text-sm py-2 transition-colors'
              style={{ color: 'var(--tx3)' }}
            >
              <ArrowLeft size={14} />
              Back to Home
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <PageTransition>
      <Suspense fallback={
        <div className='flex items-center justify-center min-h-[60vh]' style={{ background: 'var(--bg)' }}>
          <div className='w-10 h-10 rounded-full border-2 border-t-transparent animate-spin'
            style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        </div>
      }>
        <OrderConfirmationContent />
      </Suspense>
    </PageTransition>
  );
}
