import { Suspense } from 'react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { listActiveProgrammes } from '@/features/student-enrolment/service';
import { ProgrammeFeeFilterSchema } from '@/features/fees-payments/schemas';
import { searchProgrammeFees, searchStudentLedgers } from '@/features/fees-payments/service';
import { AdminFeesAccessDenied } from '@/components/fees/admin-access-denied';
import { FeesWorkspace } from '@/components/fees/fees-workspace';
import { pickSingleParam, serializeProgrammeFees } from '@/components/fees/serializers';

async function FeesContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageUser();
  if (actor.role !== 'ADMIN') {
    return (
      <AdminFeesAccessDenied description="Registry Administrator permissions are required to manage programme fees." />
    );
  }

  const rawParams = await searchParamsPromise;
  const parsed = ProgrammeFeeFilterSchema.safeParse({
    programmeId: pickSingleParam(rawParams.programmeId),
    academicYear: pickSingleParam(rawParams.academicYear),
    page: pickSingleParam(rawParams.page) || 1,
  });

  const filters = parsed.success
    ? parsed.data
    : { programmeId: '', academicYear: '' as const, page: 1, pageSize: 20 };

  const [ledgerResult, feeResult, programmes] = await Promise.all([
    searchStudentLedgers({ query: '', programmeId: '', status: '', page: 1, pageSize: 1 }),
    searchProgrammeFees(filters),
    listActiveProgrammes(),
  ]);

  return (
    <FeesWorkspace
      stats={ledgerResult.stats}
      programmeFees={serializeProgrammeFees(feeResult.items)}
      pagination={feeResult.pagination}
      totalConfiguredCount={feeResult.totalConfiguredCount}
      distinctYears={feeResult.distinctYears}
      programmes={programmes}
      initialFilters={{
        programmeId: filters.programmeId,
        academicYear: filters.academicYear === '' ? '' : String(filters.academicYear),
      }}
    />
  );
}

export default function FeesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Programme Fees
        </h1>
        <p className="text-sm text-slate-600">
          Configure tuition fee schedules and payment due dates per programme and academic year.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <FeesContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
