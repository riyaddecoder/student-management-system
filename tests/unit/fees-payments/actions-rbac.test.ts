import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

vi.mock('@/features/core-foundation/auth/dal', () => ({
  requireRole: vi.fn(async () => {
    throw new AppError('FORBIDDEN', 'Registry Administrator permissions required.');
  }),
}));

import {
  assignStudentFeeAction,
  recordPaymentAction,
  syncMissingProgrammeFeesAction,
  upsertProgrammeFeeAction,
} from '@/features/fees-payments/actions';

describe('Fees & Payments server actions RBAC', () => {
  it('returns FORBIDDEN for non-ADMIN callers on all fee & payment actions', async () => {
    const r1 = await upsertProgrammeFeeAction({});
    expect(r1).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r2 = await assignStudentFeeAction({});
    expect(r2).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r3 = await syncMissingProgrammeFeesAction();
    expect(r3).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r4 = await recordPaymentAction({});
    expect(r4).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });
});
