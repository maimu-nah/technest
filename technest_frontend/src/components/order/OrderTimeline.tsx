'use client';
import { motion } from 'framer-motion';
import { formatDate } from '@/lib/utils';
import { orderStatusColor, orderStatusIcon, orderStatusLabel } from '@/lib/orderStatus';

type HistoryEvent = {
  status: string;
  note?: string | null;
  updatedAt?: string | Date;
};

const statusOrder = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export function OrderTimeline({
  currentStatus,
  history,
}: {
  currentStatus: string;
  history?: HistoryEvent[];
}) {
  // Real status history is authoritative when available.
  if (history && history.length > 0) {
    return (
      <div className='relative'>
        {history.map((event, i) => {
          const Icon = orderStatusIcon(event.status);
          const color = orderStatusColor(event.status);
          return (
            <div key={`${event.status}-${i}`} className='flex items-start gap-4 mb-6 relative'>
              {i < history.length - 1 && (
                <div
                  className='absolute left-[15px] top-8 w-0.5 h-[calc(100%-1rem)]'
                  style={{ background: 'var(--border)' }}
                />
              )}
              <motion.div
                className='w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 relative z-10'
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: i * 0.1 + 0.2, type: 'spring' as const, stiffness: 400 }}
                style={{ background: `${color}20`, color }}
              >
                <Icon size={14} strokeWidth={2} />
              </motion.div>
              <motion.div
                className='pt-1 min-w-0'
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1, duration: 0.4 }}
              >
                <p className='font-medium' style={{ color: 'var(--tx)' }}>
                  {orderStatusLabel(event.status)}
                </p>
                {event.updatedAt && (
                  <p className='text-xs mt-0.5' style={{ color: 'var(--tx3)' }}>
                    {formatDate(event.updatedAt)}{' '}
                    {new Date(event.updatedAt).toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </p>
                )}
                {event.note && (
                  <p className='text-xs mt-1' style={{ color: 'var(--tx2)' }}>
                    {event.note}
                  </p>
                )}
              </motion.div>
            </div>
          );
        })}
      </div>
    );
  }

  const currentIdx = statusOrder.indexOf(currentStatus);
  return (
    <div className='relative'>
      {statusOrder.map((status, i) => {
        const done = currentIdx >= 0 && i <= currentIdx;
        const Icon = orderStatusIcon(status);
        return (
          <div key={status} className='flex items-start gap-4 mb-6 relative'>
            {i < statusOrder.length - 1 && (
              <div
                className='absolute left-[15px] top-8 w-0.5 h-8'
                style={{
                  background: done && i < currentIdx ? 'var(--accent)' : 'var(--border)',
                }}
              />
            )}
            <motion.div
              className='w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 relative z-10'
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.1 + 0.2, type: 'spring' as const, stiffness: 400 }}
              style={{
                background: done ? 'var(--accent)' : 'var(--surface)',
                color: done ? '#fff' : 'var(--tx3)',
                boxShadow: done ? '0 0 12px var(--accent-glow)' : 'none',
              }}
            >
              {i < currentIdx ? '✓' : <Icon size={14} />}
            </motion.div>
            <motion.div
              className='pt-1'
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
            >
              <p className='font-medium' style={{ color: done ? 'var(--tx)' : 'var(--tx3)' }}>
                {orderStatusLabel(status)}
              </p>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
