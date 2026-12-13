export type EnrolmentStatus = 'ENROLLED' | 'DEFERRED' | 'WITHDRAWN' | 'COMPLETED';

export interface ProgrammeSummary {
  id: string;
  code: string;
  name: string;
}

export interface StudentSummary {
  id: string;
  studentId: string;
  userId: string;
  fullName: string;
  email: string;
  dateOfBirth: Date;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  status: EnrolmentStatus;
}

export interface StudentLookupContract {
  getStudentById(id: string): Promise<StudentSummary | null>;
  getStudentByUserId(userId: string): Promise<StudentSummary | null>;
  listActiveProgrammes(): Promise<ProgrammeSummary[]>;
  listStudentsSummary(): Promise<StudentSummary[]>;
}
