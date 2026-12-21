'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import PageTransition from '@/components/layout/PageTransition';
import api from '@/lib/axios';
import { couponSchema, type CouponFormData, type CouponFormInput } from '@/lib/validations/coupon.schemas';

export interface CouponInitialValues {
  code: string;
  type: 'percent' | 'fixed';
  value: number | string;
  minOrder: number | string;
  maxUses: number | string | null;
  expiresAt: string | null;
  isActive: boolean;
}

interface CouponFormProps {
  mode: 'create' | 'edit';
  couponId?: string;
  initial?: CouponInitialValues;
}

const inputCls = 'w-full px-3.5 py-2.5 rounded-xl text-sm outline-none transition-all';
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

function buildPayload(values: CouponFormData) {
  return {
    code: values.code.trim().toUpperCase(),
    type: values.type,
    value: Number(values.value),
    minOrder: Number(values.minOrder ?? 0),
    maxUses: values.maxUses == null ? null : Number(values.maxUses),
    expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : null,
    isActive: values.isActive,
  };
}

export default function CouponForm({ mode, couponId, initial }: CouponFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [type, setType] = useState<'percent' | 'fixed'>(initial?.type ?? 'percent');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CouponFormInput, unknown, CouponFormData>({
    resolver: zodResolver(couponSchema),
    defaultValues: {
      code: initial?.code ?? '',
      type: initial?.type ?? 'percent',
      value: initial?.value ?? 0,
      minOrder: initial?.minOrder ?? 0,
      maxUses: initial?.maxUses ?? '',
      expiresAt: initial?.expiresAt ?? '',
      isActive: initial?.isActive ?? true,
    },
  });

  const mutation = useMutation({
    mutationFn: (payload: object) =>
      mode === 'create'
        ? api.post('/coupons', payload)
        : api.patch(`/coupons/${couponId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      if (mode === 'edit' && couponId) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'coupon', couponId] });
      }
      toast.success(mode === 'create' ? 'Coupon created' : 'Coupon updated');
      router.push('/admin/coupons');
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || 'Failed to save coupon');
    },
  });

  const onSubmit = (values: CouponFormData) => mutation.mutate(buildPayload(values));

  return (
    <PageTransition>
      <div className='p-6 lg:p-8 max-w-3xl mx-auto'>
        {/* Header */}
        <div className='flex items-center gap-4 mb-7'>
          <Link href='/admin/coupons' className='transition-colors' style={{ color: 'var(--tx3)' }}>
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className='text-xl font-bold' style={{ color: 'var(--tx)' }}>
              {mode === 'create' ? 'New Coupon' : 'Edit Coupon'}
            </h1>
            <p className='text-sm mt-0.5' style={{ color: 'var(--tx3)' }}>
              {mode === 'create'
                ? 'Create a discount code for your store'
                : 'Update the discount code details below'}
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
                <select
                  {...register('type', {
                    onChange: (e) => setType(e.target.value as 'percent' | 'fixed'),
                  })}
                  className={inputCls}
                  style={inputStyle}
                >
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

              <Field label='Max Uses' error={errors.maxUses?.message as string | undefined} hint='Leave blank for unlimited uses'>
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
              disabled={mutation.isPending}
              className='flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60'
              style={{ background: 'linear-gradient(135deg, #6f9400, #8fbe0a)' }}>
              <Save size={15} strokeWidth={1.5} />
              {mutation.isPending
                ? (mode === 'create' ? 'Creating...' : 'Saving...')
                : (mode === 'create' ? 'Create Coupon' : 'Save Changes')}
            </button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
