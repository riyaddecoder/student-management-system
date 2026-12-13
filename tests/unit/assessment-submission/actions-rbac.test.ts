import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

vi.mock('@/features/core-foundation/auth/dal', () => ({
  requireRole: vi.fn(async () => {
    throw new AppError('FORBIDDEN', 'Academic Staff permissions required.');
  }),
}));

import {
  createAssessmentAction,
  toggleAssessmentOpenAction,
} from '@/features/assessment-submission/actions';

describe('Assessment Submission server actions RBAC', () => {
  it('returns FORBIDDEN for non-STAFF callers', async () => {
    const r1 = await createAssessmentAction({});
    expect(r1).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r2 = await toggleAssessmentOpenAction({});
    expect(r2).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });
});
