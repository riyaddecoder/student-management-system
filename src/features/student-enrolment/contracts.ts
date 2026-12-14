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

export interface CohortStudentOption {
  id: string;
  studentId: string;
  fullName: string;
  programmeId: string;
  academicYear: number;
}

export interface CohortStudentLookupResult {
  totalCount: number;
  students: CohortStudentOption[];
}

export interface StudentLookupContract {
  getStudentById(id: string): Promise<StudentSummary | null>;
  getStudentByUserId(userId: string): Promise<StudentSummary | null>;
  listActiveProgrammes(): Promise<ProgrammeSummary[]>;
  listStudentsSummary(): Promise<StudentSummary[]>;
  searchCohortStudents(filter: {
    programmeId: string;
    academicYear: number;
    query?: string;
    limit?: number;
  }): Promise<CohortStudentLookupResult>;
}
