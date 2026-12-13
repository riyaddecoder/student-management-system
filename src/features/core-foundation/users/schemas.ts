import { z } from 'zod';
import { PasswordSchema } from '@/features/core-foundation/auth/password';

export const CreateAdminOrStaffUserSchema = z.object({
  email: z.email('Please enter a valid email address.').trim().toLowerCase(),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  role: z.enum(['ADMIN', 'STAFF']),
  onboardingMode: z.enum(['invite', 'temp_password']).default('invite'),
  sendEmail: z.boolean().default(true),
});

export const TargetUserActionSchema = z.object({
  userId: z.string().cuid('Invalid user identifier.'),
  sendEmail: z.boolean().default(true),
});

export const ToggleUserActiveSchema = z.object({
  userId: z.string().cuid('Invalid user identifier.'),
  isActive: z.boolean(),
});

export const CompleteTokenPasswordSchema = z
  .object({
    token: z.string().min(10, 'Invalid or missing token.'),
    newPassword: PasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const ForgotPasswordSchema = z.object({
  email: z.email('Please enter a valid email address.').trim().toLowerCase(),
});

export const ChangeOwnPasswordSchema = z
  .object({
    newPassword: PasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });
