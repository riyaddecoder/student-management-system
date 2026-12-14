import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import {
  getStaffMarksheetWorkbench,
  getStudentMarksheet,
} from '@/features/marksheet-results/service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StaffMarksheetView } from '@/components/marksheets/staff-marksheet-view';
import { StudentMarksheetView } from '@/components/marksheets/student-marksheet-view';

async function MarksheetsContent() {
  const actor = await requirePageUser();

  if (actor.role === 'STAFF') {
    const wb = await getStaffMarksheetWorkbench();
    const serialized = {
      assessments: wb.assessments.map((a) => ({
        id: a.id,
        title: a.title,
        moduleCode: a.moduleCode,
        moduleName: a.moduleName,
        deadline: a.deadline.toISOString(),
        programmeId: a.programmeId,
        programmeCode: a.programmeCode,
        academicYear: a.academicYear,
        targetStudentId: a.targetStudentId,
        targetStudentStudentId: a.targetStudentStudentId,
      })),
      students: wb.students.map((s) => ({
        ...s,
        publishedAt: s.publishedAt ? s.publishedAt.toISOString() : null,
      })),
      submissions: wb.submissions,
      grades: wb.grades.map((g) => ({
        ...g,
        updatedAt: g.updatedAt.toISOString(),
      })),
    };

    return <StaffMarksheetView workbench={serialized} />;
  }

  if (actor.role === 'STUDENT') {
    const marksheet = await getStudentMarksheet(actor.id);
    const serialized = {
      published: marksheet.published,
      publishedAt: marksheet.publishedAt ? marksheet.publishedAt.toISOString() : null,
      student: marksheet.student,
      averageScore: marksheet.averageScore,
      overallClassification: marksheet.overallClassification,
      entries: marksheet.entries.map((entry) => ({
        ...entry,
        gradedAt: entry.gradedAt.toISOString(),
      })),
    };

    return <StudentMarksheetView marksheet={serialized} />;
  }

  return (
    <Card className="border-red-200">
      <CardHeader>
        <div className="flex items-center gap-2 text-red-700">
          <ShieldAlert className="h-5 w-5" />
          <CardTitle>403 — Access Denied</CardTitle>
        </div>
        <CardDescription>
          Academic Staff or Student access is required to grade or view published marksheets.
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

export default function MarksheetsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Marksheet &amp; Results
        </h1>
        <p className="text-sm text-slate-600">
          Record numeric grades (0–100), apply Pass/Merit/Distinction classifications, and publish
          or withhold student marksheets.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <MarksheetsContent />
      </Suspense>
    </div>
  );
}
