import { Suspense } from 'react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { listActiveProgrammes } from '@/features/student-enrolment/service';
import { FeeFilterSchema } from '@/features/fees-payments/schemas';
import { listProgrammeFees, searchStudentLedgers } from '@/features/fees-payments/service';
import { AdminFeesAccessDenied } from '@/components/fees/admin-access-denied';
import { FeesWorkspace } from '@/components/fees/fees-workspace';
import {
  pickSingleParam,
  serializeLedgerRows,
  serializeProgrammeFees,
} from '@/components/fees/serializers';

async function FeesContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageUser();
  if (actor.role !== 'ADMIN') {
    return (
      <AdminFeesAccessDenied description="Registry Administrator permissions are required to manage programme fees and student fee assignments." />
    );
  }

  const rawParams = await searchParamsPromise;
  const parsed = FeeFilterSchema.safeParse({
    query: pickSingleParam(rawParams.query),
    programmeId: pickSingleParam(rawParams.programmeId),
    status: pickSingleParam(rawParams.status),
    page: pickSingleParam(rawParams.page) || 1,
  });

  const filters = parsed.success
    ? parsed.data
    : { query: '', programmeId: '', status: '' as const, page: 1, pageSize: 20 };

  const [ledgerResult, programmeFees, programmes] = await Promise.all([
    searchStudentLedgers(filters),
    listProgrammeFees(),
    listActiveProgrammes(),
  ]);

  return (
    <FeesWorkspace
      ledgers={serializeLedgerRows(ledgerResult.items)}
      pagination={ledgerResult.pagination}
      stats={ledgerResult.stats}
      programmeFees={serializeProgrammeFees(programmeFees)}
      programmes={programmes}
      initialFilters={{
        query: filters.query,
        programmeId: filters.programmeId,
        status: filters.status,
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
          Programme Fees &amp; Assignment
        </h1>
        <p className="text-sm text-slate-600">
          Configure tuition fee schedules with due dates per programme and assign student fee
          obligations.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <FeesContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
