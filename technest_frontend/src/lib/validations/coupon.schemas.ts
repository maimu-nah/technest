import { z } from 'zod';

const optionalNumber = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? null : value),
  z.coerce.number().int().nonnegative().nullable(),
);

const optionalDate = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? null : value),
  z.coerce.date().nullable(),
);

export const couponSchema = z
  .object({
    code: z.string().trim().min(1, 'Code is required').max(50, 'Code is too long'),
    type: z.enum(['percent', 'fixed']),
    value: z.coerce.number().positive('Value must be greater than 0'),
    minOrder: z.coerce.number().nonnegative('Minimum order cannot be negative').default(0),
    maxUses: optionalNumber,
    expiresAt: optionalDate,
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'percent' && data.value > 100) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Percentage cannot exceed 100',
      });
    }
  });

export type CouponFormInput = z.input<typeof couponSchema>;
export type CouponFormData = z.output<typeof couponSchema>;
