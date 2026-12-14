import { Suspense } from 'react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { listActiveProgrammes } from '@/features/student-enrolment/service';
import {
  FeeFilterSchema,
  PaymentTransactionFilterSchema,
} from '@/features/fees-payments/schemas';
import {
  listPaymentTransactions,
  searchStudentLedgers,
} from '@/features/fees-payments/service';
import { AdminFeesAccessDenied } from '@/components/fees/admin-access-denied';
import { PaymentsWorkspace } from '@/components/fees/payments-workspace';
import {
  pickSingleParam,
  serializeLedgerRows,
  serializeTransactionRows,
} from '@/components/fees/serializers';

async function PaymentsContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageUser();
  if (actor.role !== 'ADMIN') {
    return (
      <AdminFeesAccessDenied description="Registry Administrator permissions are required to monitor student balances and record payment transactions." />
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

  const txFilters = PaymentTransactionFilterSchema.parse({
    query: filters.query,
    programmeId: filters.programmeId,
    page: 1,
    pageSize: 25,
  });

  const [ledgerResult, txResult, programmes] = await Promise.all([
    searchStudentLedgers(filters),
    listPaymentTransactions(txFilters),
    listActiveProgrammes(),
  ]);

  return (
    <PaymentsWorkspace
      ledgers={serializeLedgerRows(ledgerResult.items)}
      pagination={ledgerResult.pagination}
      stats={ledgerResult.stats}
      transactions={serializeTransactionRows(txResult.items)}
      totalCollectedCents={txResult.totalCollectedCents}
      programmes={programmes}
      initialFilters={{
        query: filters.query,
        programmeId: filters.programmeId,
        status: filters.status,
      }}
    />
  );
}

export default function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Payments &amp; Student Ledgers
        </h1>
        <p className="text-sm text-slate-600">
          Track real-time outstanding balances, record tuition payments, and review payment
          transactions.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <PaymentsContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
