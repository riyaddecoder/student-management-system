import type { Prisma } from '@prisma/client';

const MIN_ACADEMIC_YEAR = 2000;
const MAX_ACADEMIC_YEAR = 2100;

/**
 * Formats an academic year and 1-based sequence into a canonical SMS-YYYY-NNNN ID.
 */
export function formatStudentId(academicYear: number, sequenceNumber: number): string {
  if (!Number.isInteger(academicYear) || academicYear < MIN_ACADEMIC_YEAR || academicYear > MAX_ACADEMIC_YEAR) {
    throw new RangeError(`Academic year must be between ${MIN_ACADEMIC_YEAR} and ${MAX_ACADEMIC_YEAR}.`);
  }
  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError('Sequence number must be a positive integer.');
  }

  const padded = String(sequenceNumber).padStart(4, '0');
  return `SMS-${academicYear}-${padded}`;
}

/**
 * Atomically allocates the next Student ID for the given academic year inside a Prisma transaction.
 */
export async function allocateNextStudentId(
  academicYear: number,
  tx: Pick<Prisma.TransactionClient, 'studentSequence'>
): Promise<string> {
  const row = await tx.studentSequence.upsert({
    where: { year: academicYear },
    create: { year: academicYear, lastValue: 1 },
    update: { lastValue: { increment: 1 } },
    select: { lastValue: true },
  });

  return formatStudentId(academicYear, row.lastValue);
}
