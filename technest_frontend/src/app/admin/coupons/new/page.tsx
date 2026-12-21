'use client';
import CouponForm from '@/components/admin/CouponForm';
import { useRequireAdmin } from '@/hooks/useAuth';

export default function NewCouponPage() {
  const { user } = useRequireAdmin();
  if (!user || user.role !== 'admin') return null;

  return <CouponForm mode='create' />;
}
