'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import PageTransition from '@/components/layout/PageTransition';
import { useRequireAdmin } from '@/hooks/useAuth';
import api from '@/lib/axios';
import { couponSchema, type CouponFormData, type CouponFormInput } from '@/lib/validations/coupon.schemas';

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl text-sm outline-none transition-all';
const inputStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--card-bdr)',
  color: 'var(--tx)',
};

function Field({ label, hint, error, children }: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className='block space-y-1.5'>
      <span className='block text-xs font-semibold uppercase tracking-wider' style={{ color: 'var(--tx2)' }}>
        {label}
      </span>
      {children}
      {error ? (
        <span className='block text-xs' style={{ color: '#e06a5c' }}>{error}</span>
      ) : hint ? (
        <span className='block text-[11px]' style={{ color: 'var(--tx3)' }}>{hint}</span>
      ) : null}
    </label>
  );
}

export default function NewCouponPage() {
  const router = useRouter();
  const { user } = useRequireAdmin();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CouponFormInput, unknown, CouponFormData>({
    resolver: zodResolver(couponSchema),
    defaultValues: {
      code: '',
      type: 'percent',
      value: 0,
      minOrder: 0,
      maxUses: null,
      expiresAt: null,
      isActive: true,
    },
  });

  const type = watch('type');

  const onSubmit = async (values: CouponFormData) => {
    try {
      await api.post('/coupons', {
        code: values.code.trim().toUpperCase(),
        type: values.type,
        value: Number(values.value),
        minOrder: Number(values.minOrder ?? 0),
        maxUses: values.maxUses == null ? null : Number(values.maxUses),
        expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : null,
        isActive: values.isActive,
      });
      toast.success('Coupon created');
      router.push('/admin/coupons');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create coupon');
    }
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <PageTransition>
      <div className='p-6 lg:p-8 max-w-3xl mx-auto'>
        {/* Header */}
        <div className='flex items-center gap-4 mb-7'>
          <Link href='/admin/coupons' className='transition-colors' style={{ color: 'var(--tx3)' }}>
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className='text-xl font-bold' style={{ color: 'var(--tx)' }}>New Coupon</h1>
            <p className='text-sm mt-0.5' style={{ color: 'var(--tx3)' }}>
              Create a discount code for your store
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className='space-y-6' noValidate>
          <section className='rounded-2xl p-6 space-y-5'
            style={{ background: 'var(--card)', border: '1px solid var(--card-bdr)' }}>
            <h2 className='text-sm font-bold uppercase tracking-wider' style={{ color: 'var(--tx2)' }}>
              Coupon Details
            </h2>

            <div className='grid sm:grid-cols-2 gap-5'>
              <Field label='Code *' error={errors.code?.message}>
                <input
                  {...register('code')}
                  className={inputCls}
                  style={inputStyle}
                  placeholder='e.g. TECH20'
                  autoFocus
                />
              </Field>

              <Field label='Discount Type *' error={errors.type?.message}>
                <select {...register('type')} className={inputCls} style={inputStyle}>
                  <option value='percent'>Percentage (%)</option>
                  <option value='fixed'>Fixed amount ($)</option>
                </select>
              </Field>

              <Field
                label={type === 'percent' ? 'Percentage (%) *' : 'Amount ($) *'}
                error={errors.value?.message}
                hint={type === 'percent' ? 'Between 1 and 100' : 'Fixed discount amount'}
              >
                <input
                  {...register('value')}
                  type='number'
                  min={type === 'percent' ? 1 : 0.01}
                  max={type === 'percent' ? 100 : undefined}
                  step='0.01'
                  className={inputCls}
                  style={inputStyle}
                  placeholder={type === 'percent' ? '20' : '10.00'}
                />
              </Field>

              <Field label='Minimum Order ($)' error={errors.minOrder?.message} hint='Leave at 0 for no minimum'>
                <input
                  {...register('minOrder')}
                  type='number'
                  min='0'
                  step='0.01'
                  className={inputCls}
                  style={inputStyle}
                  placeholder='0.00'
                />
              </Field>

              <Field label='Max Uses' error={errors.maxUses?.message} hint='Leave blank for unlimited uses'>
                <input
                  {...register('maxUses')}
                  type='number'
                  min='0'
                  step='1'
                  className={inputCls}
                  style={inputStyle}
                  placeholder='Unlimited'
                />
              </Field>

              <Field label='Expires At' error={errors.expiresAt?.message as string | undefined} hint='Leave blank for no expiry'>
                <input
                  {...register('expiresAt')}
                  type='date'
                  className={inputCls}
                  style={inputStyle}
                />
              </Field>
            </div>

            <label className='flex items-center gap-2.5 cursor-pointer'>
              <input {...register('isActive')} type='checkbox' className='w-4 h-4 accent-[#6f9400]' />
              <span className='text-sm' style={{ color: 'var(--tx2)' }}>Coupon is active</span>
            </label>
          </section>

          <div className='flex items-center justify-end gap-3'>
            <Link href='/admin/coupons'
              className='px-4 py-2.5 rounded-xl text-sm font-semibold transition-all'
              style={{ background: 'var(--surface)', color: 'var(--tx2)', border: '1px solid var(--card-bdr)' }}>
              Cancel
            </Link>
            <button
              type='submit'
              disabled={isSubmitting}
              className='flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60'
              style={{ background: 'linear-gradient(135deg, #6f9400, #8fbe0a)' }}>
              <Save size={15} strokeWidth={1.5} />
              {isSubmitting ? 'Creating...' : 'Create Coupon'}
            </button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
