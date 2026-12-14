import { NextResponse } from 'next/server';
import { unstable_rethrow } from 'next/navigation';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { CohortStudentLookupSchema } from '@/features/student-enrolment/schemas';
import { searchCohortStudents } from '@/features/student-enrolment/service';
import { AppError, toAPIError } from '@/lib/errors';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireRole(['ADMIN', 'STAFF']);
    const url = new URL(request.url);
    const parsed = CohortStudentLookupSchema.safeParse({
      programmeId: url.searchParams.get('programmeId') ?? '',
      academicYear: url.searchParams.get('academicYear') ?? '',
      query: url.searchParams.get('q') ?? url.searchParams.get('query') ?? '',
      limit: url.searchParams.get('limit') ?? undefined,
    });

    if (!parsed.success) {
      throw new AppError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Invalid cohort lookup parameters.',
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await searchCohortStudents(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    unstable_rethrow(err);
    const { body, statusCode } = toAPIError(err);
    return NextResponse.json(body, { status: statusCode });
  }
}
