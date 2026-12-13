import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { StudentFilterSchema } from '@/features/student-enrolment/schemas';
import { listActiveProgrammes, searchStudents } from '@/features/student-enrolment/service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EnrolmentWorkspace } from '@/components/enrolment/enrolment-workspace';

function pickSingleParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

async function EnrolmentContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageUser();
  if (actor.role !== 'ADMIN') {
    return (
      <Card className="border-red-200">
        <CardHeader>
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="h-5 w-5" />
            <CardTitle>403 — Access Denied</CardTitle>
          </div>
          <CardDescription>
            Registry Administrator permissions are required to view and manage student enrolment records.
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

  const rawParams = await searchParamsPromise;
  const parsed = StudentFilterSchema.safeParse({
    query: pickSingleParam(rawParams.query),
    programmeId: pickSingleParam(rawParams.programmeId),
    status: pickSingleParam(rawParams.status),
    page: pickSingleParam(rawParams.page) || 1,
  });

  const filters = parsed.success
    ? parsed.data
    : { query: '', programmeId: '', status: '' as const, page: 1, pageSize: 20 };

  const [result, programmes] = await Promise.all([
    searchStudents(filters),
    listActiveProgrammes(),
  ]);

  const serializedStudents = result.items.map((item) => ({
    ...item,
    dateOfBirth: item.dateOfBirth.toISOString().slice(0, 10),
  }));

  return (
    <EnrolmentWorkspace
      students={serializedStudents}
      pagination={result.pagination}
      programmes={programmes}
      initialFilters={{
        query: filters.query,
        programmeId: filters.programmeId,
        status: filters.status,
      }}
    />
  );
}

export default function EnrolmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Student Enrolment
        </h1>
        <p className="text-sm text-slate-600">
          Create and update student records with collision-safe SMS-YYYY-NNNN IDs, programme
          assignments, and linked portal accounts.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <EnrolmentContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
