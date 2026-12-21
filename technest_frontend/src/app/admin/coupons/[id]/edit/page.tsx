'use client';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import CouponForm from '@/components/admin/CouponForm';
import { useRequireAdmin } from '@/hooks/useAuth';
import api from '@/lib/axios';

export default function EditCouponPage() {
  const { user } = useRequireAdmin();
  const { id } = useParams<{ id: string }>();

  const { data: coupon, isLoading } = useQuery({
    queryKey: ['admin', 'coupon', id],
    queryFn: async () => {
      const { data } = await api.get(`/coupons/${id}`);
      return data.data.coupon;
    },
    enabled: !!id && !!user,
  });

  if (!user || user.role !== 'admin') return null;

  if (isLoading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='animate-spin rounded-full h-8 w-8 border-b-2' style={{ borderColor: '#6f9400' }} />
      </div>
    );
  }

  if (!coupon) {
    return <div className='p-12 text-center text-sm' style={{ color: 'var(--tx3)' }}>Coupon not found</div>;
  }

  const expiresAt = coupon.expiresAt
    ? new Date(coupon.expiresAt).toISOString().slice(0, 10)
    : '';

  return (
    <CouponForm
      mode='edit'
      couponId={id}
      initial={{
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        minOrder: coupon.minOrder,
        maxUses: coupon.maxUses ?? '',
        expiresAt,
        isActive: coupon.isActive,
      }}
    />
  );
}
