import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { submitAssessmentFile } from '@/features/assessment-submission/service';
import { AppError, toErrorResponse } from '@/lib/errors';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const actor = await requireRole(['STUDENT']);
    const { id: assessmentId } = await context.params;
    const formData = await request.formData();
    const fileEntry = formData.get('file');

    if (!(fileEntry instanceof File)) {
      throw new AppError('VALIDATION_ERROR', 'Please attach a PDF or DOCX file to submit.');
    }

    const submission = await submitAssessmentFile(actor.id, assessmentId, fileEntry);
    revalidatePath('/assessments');

    return NextResponse.json(
      {
        submission: {
          id: submission.id,
          assessmentId: submission.assessmentId,
          storageKey: submission.storageKey,
          originalName: submission.originalName,
          mimeType: submission.mimeType,
          sizeBytes: submission.sizeBytes,
          submittedAt: submission.submittedAt.toISOString(),
          isLate: submission.isLate,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
