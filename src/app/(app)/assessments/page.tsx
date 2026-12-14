import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import {
  listStaffAssessments,
  listStudentAssessments,
} from '@/features/assessment-submission/service';
import {
  listActiveProgrammes,
  listStudentsSummary,
} from '@/features/student-enrolment/service';
import { getEnv } from '@/lib/env';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StaffAssessmentsView } from '@/components/assessments/staff-assessments-view';
import { StudentAssessmentsView } from '@/components/assessments/student-assessments-view';

async function AssessmentsContent() {
  const actor = await requirePageUser();

  if (actor.role === 'STAFF') {
    const [assessments, programmes, allStudents] = await Promise.all([
      listStaffAssessments(),
      listActiveProgrammes(),
      listStudentsSummary(),
    ]);

    const serialized = assessments.map((a) => ({
      id: a.id,
      title: a.title,
      moduleCode: a.moduleCode,
      moduleName: a.moduleName,
      deadline: a.deadline.toISOString(),
      isOpen: a.isOpen,
      programmeId: a.programmeId,
      programmeCode: a.programmeCode,
      programmeName: a.programmeName,
      academicYear: a.academicYear,
      targetStudentId: a.targetStudentId,
      targetStudentStudentId: a.targetStudentStudentId,
      targetStudentName: a.targetStudentName,
      createdByName: a.createdByName,
      createdAt: a.createdAt.toISOString(),
      submissions: a.submissions.map((s) => ({
        id: s.id,
        assessmentId: s.assessmentId,
        studentId: s.studentId,
        studentName: s.studentName,
        programmeCode: s.programmeCode,
        storageKey: s.storageKey,
        originalName: s.originalName,
        mimeType: s.mimeType,
        sizeBytes: s.sizeBytes,
        submittedAt: s.submittedAt.toISOString(),
        isLate: s.isLate,
      })),
    }));

    const studentOptions = allStudents
      .filter((s) => s.status === 'ENROLLED')
      .map((s) => ({
        id: s.id,
        studentId: s.studentId,
        fullName: s.fullName,
        programmeId: s.programmeId,
        academicYear: s.academicYear,
      }));

    return (
      <StaffAssessmentsView
        assessments={serialized}
        programmes={programmes}
        students={studentOptions}
      />
    );
  }

  if (actor.role === 'STUDENT') {
    const env = getEnv();
    const { student, items } = await listStudentAssessments(actor.id);
    const serialized = items.map(({ assessment, submission, eligibility }) => ({
      assessment: {
        id: assessment.id,
        title: assessment.title,
        moduleCode: assessment.moduleCode,
        moduleName: assessment.moduleName,
        deadline: assessment.deadline.toISOString(),
        isOpen: assessment.isOpen,
        programmeId: assessment.programmeId,
        programmeCode: assessment.programmeCode,
        programmeName: assessment.programmeName,
        academicYear: assessment.academicYear,
        targetStudentId: assessment.targetStudentId,
        targetStudentStudentId: assessment.targetStudentStudentId,
        targetStudentName: assessment.targetStudentName,
        createdByName: assessment.createdByName,
        createdAt: assessment.createdAt.toISOString(),
      },
      submission: submission
        ? {
            id: submission.id,
            assessmentId: submission.assessmentId,
            studentId: submission.studentId,
            studentName: submission.studentName,
            programmeCode: submission.programmeCode,
            storageKey: submission.storageKey,
            originalName: submission.originalName,
            mimeType: submission.mimeType,
            sizeBytes: submission.sizeBytes,
            submittedAt: submission.submittedAt.toISOString(),
            isLate: submission.isLate,
          }
        : null,
      eligibility,
    }));

    return (
      <StudentAssessmentsView
        studentId={student.studentId}
        studentName={student.fullName}
        programmeCode={student.programmeCode}
        maxFileSizeMb={env.MAX_FILE_SIZE_MB}
        items={serialized}
      />
    );
  }

  return (
    <Card className="border-red-200">
      <CardHeader>
        <div className="flex items-center gap-2 text-red-700">
          <ShieldAlert className="h-5 w-5" />
          <CardTitle>403 — Access Denied</CardTitle>
        </div>
        <CardDescription>
          Academic Staff or Student portal access is required to manage or submit assessments.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
        >
          Return to overview
        </Link>
      </CardContent>
    </Card>
  );
}

export default function AssessmentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Assessment Submissions
        </h1>
        <p className="text-sm text-slate-600">
          Publish coursework assessments, upload PDF/DOCX submissions before deadlines, and track
          late submission flags.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <AssessmentsContent />
      </Suspense>
    </div>
  );
}
