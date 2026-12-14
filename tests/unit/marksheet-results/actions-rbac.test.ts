import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

vi.mock('@/features/core-foundation/auth/dal', () => ({
  requireRole: vi.fn(async () => {
    throw new AppError('FORBIDDEN', 'Academic Staff permissions required.');
  }),
}));

import {
  publishAllResultsAction,
  setStudentPublishStatusAction,
  upsertGradeAction,
} from '@/features/marksheet-results/actions';

describe('Marksheet & Results server actions RBAC', () => {
  it('returns FORBIDDEN for non-STAFF callers on all grading and publishing actions', async () => {
    const r1 = await upsertGradeAction({});
    expect(r1).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r2 = await setStudentPublishStatusAction({});
    expect(r2).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    const r3 = await publishAllResultsAction();
    expect(r3).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });
});
