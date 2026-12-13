import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { listActiveProgrammes } from '@/features/student-enrolment/service';
import { FeeFilterSchema } from '@/features/fees-payments/schemas';
import { listProgrammeFees, searchStudentLedgers } from '@/features/fees-payments/service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FeesWorkspace } from '@/components/fees/fees-workspace';

function pickSingleParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

async function FeesContent({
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
            Registry Administrator permissions are required to manage programme fees and student
            payment transactions.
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

  const serializedLedgers = ledgerResult.items.map((row) => ({
    studentRecordId: row.studentRecordId,
    studentId: row.studentId,
    fullName: row.fullName,
    email: row.email,
    programmeId: row.programmeId,
    programmeCode: row.programmeCode,
    programmeName: row.programmeName,
    academicYear: row.academicYear,
    enrolmentStatus: row.enrolmentStatus,
    configuredProgrammeFee: row.configuredProgrammeFee
      ? {
          id: row.configuredProgrammeFee.id,
          amountCents: row.configuredProgrammeFee.amountCents,
          dueDate: row.configuredProgrammeFee.dueDate.toISOString().slice(0, 10),
        }
      : null,
    studentFee: row.studentFee
      ? {
          studentFeeId: row.studentFee.studentFeeId,
          assignedAmountCents: row.studentFee.assignedAmountCents,
          paidCents: row.studentFee.paidCents,
          outstandingCents: row.studentFee.outstandingCents,
          dueDate: row.studentFee.dueDate.toISOString().slice(0, 10),
          daysOverdue: row.studentFee.daysOverdue,
          status: row.studentFee.status,
          payments: row.studentFee.payments.map((tx) => ({
            id: tx.id,
            amountCents: tx.amountCents,
            paymentDate: tx.paymentDate.toISOString().slice(0, 10),
            referenceNumber: tx.referenceNumber,
            notes: tx.notes,
            createdAt: tx.createdAt.toISOString(),
          })),
        }
      : null,
  }));

  const serializedProgrammeFees = programmeFees.map((pf) => ({
    ...pf,
    dueDate: pf.dueDate.toISOString().slice(0, 10),
  }));

  return (
    <FeesWorkspace
      ledgers={serializedLedgers}
      pagination={ledgerResult.pagination}
      stats={ledgerResult.stats}
      programmeFees={serializedProgrammeFees}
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
          Fees &amp; Payments
        </h1>
        <p className="text-sm text-slate-600">
          Configure programme fee schedules with due dates, assign student fee obligations, record
          payment transactions, and monitor real-time balances.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <FeesContent searchParamsPromise={searchParams} />
      </Suspense>
    </div>
  );
}
