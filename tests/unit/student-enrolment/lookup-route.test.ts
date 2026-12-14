import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

const { requireRoleMock, searchCohortStudentsMock } = vi.hoisted(() => ({
  requireRoleMock: vi.fn(),
  searchCohortStudentsMock: vi.fn(),
}));

vi.mock('@/features/core-foundation/auth/dal', () => ({
  requireRole: requireRoleMock,
}));

vi.mock('@/features/student-enrolment/service', () => ({
  searchCohortStudents: searchCohortStudentsMock,
}));

import { GET } from '@/app/api/students/lookup/route';

describe('GET /api/students/lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    requireRoleMock.mockRejectedValueOnce(new AppError('UNAUTHENTICATED', 'Authentication required.'));

    const res = await GET(
      new Request('http://localhost:3000/api/students/lookup?programmeId=prog-1&academicYear=2025')
    );

    expect(res.status).toBe(401);
    expect(searchCohortStudentsMock).not.toHaveBeenCalled();
  });

  it('returns 403 when called by STUDENT role', async () => {
    requireRoleMock.mockRejectedValueOnce(new AppError('FORBIDDEN', 'Staff or Admin role required.'));

    const res = await GET(
      new Request('http://localhost:3000/api/students/lookup?programmeId=prog-1&academicYear=2025')
    );

    expect(res.status).toBe(403);
    expect(requireRoleMock).toHaveBeenCalledWith(['ADMIN', 'STAFF']);
    expect(searchCohortStudentsMock).not.toHaveBeenCalled();
  });

  it('returns 422 when programmeId or academicYear is invalid', async () => {
    requireRoleMock.mockResolvedValueOnce({ id: 'staff-1', role: 'STAFF' });

    const res = await GET(
      new Request('http://localhost:3000/api/students/lookup?programmeId=&academicYear=abc')
    );

    expect(res.status).toBe(422);
    expect(searchCohortStudentsMock).not.toHaveBeenCalled();
  });

  it('caps limit <= 20 and returns cohort lookup results for STAFF/ADMIN', async () => {
    requireRoleMock.mockResolvedValueOnce({ id: 'staff-1', role: 'STAFF' });
    searchCohortStudentsMock.mockResolvedValueOnce({
      totalCount: 42,
      students: [
        {
          id: 'stu-1',
          studentId: 'SMS-2025-0001',
          fullName: 'Alice Turing',
          programmeId: 'prog-1',
          academicYear: 2025,
        },
      ],
    });

    const res = await GET(
      new Request(
        'http://localhost:3000/api/students/lookup?programmeId=prog-1&academicYear=2025&q=Alice&limit=99'
      )
    );

    expect(res.status).toBe(200);
    expect(searchCohortStudentsMock).toHaveBeenCalledWith({
      programmeId: 'prog-1',
      academicYear: 2025,
      query: 'Alice',
      limit: 20,
    });
    const json = await res.json();
    expect(json).toEqual({
      totalCount: 42,
      students: [
        {
          id: 'stu-1',
          studentId: 'SMS-2025-0001',
          fullName: 'Alice Turing',
          programmeId: 'prog-1',
          academicYear: 2025,
        },
      ],
    });
  });
});
