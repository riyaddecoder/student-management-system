import type { ResultClassification } from '@/features/marksheet-results/contracts';

export interface SerializedMarksheetAssessment {
  id: string;
  title: string;
  moduleCode: string;
  moduleName: string;
  deadline: string;
  programmeId: string;
  programmeCode: string;
  academicYear: number;
  targetStudentId: string | null;
  targetStudentStudentId: string | null;
}

export interface SerializedMarksheetStudentRow {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  programmeId: string;
  programmeCode: string;
  academicYear: number;
  enrolmentStatus: string;
  isPublished: boolean;
  publishedAt: string | null;
  gradedCount: number;
  averageScore: number | null;
  overallClassification: ResultClassification | null;
}

export interface SerializedSubmissionContext {
  assessmentId: string;
  studentRecordId: string;
  isLate: boolean;
  originalName: string;
}

export interface SerializedGradeRow {
  id: string;
  assessmentId: string;
  studentRecordId: string;
  score: number;
  classification: ResultClassification;
  updatedAt: string;
}

export interface SerializedStaffMarksheetWorkbench {
  assessments: SerializedMarksheetAssessment[];
  students: SerializedMarksheetStudentRow[];
  submissions: SerializedSubmissionContext[];
  grades: SerializedGradeRow[];
}

export interface SerializedMarksheetEntry {
  gradeId: string;
  assessmentId: string;
  assessmentTitle: string;
  moduleCode: string;
  moduleName: string;
  score: number;
  classification: ResultClassification;
  gradedAt: string;
}

export interface SerializedStudentMarksheet {
  published: boolean;
  publishedAt: string | null;
  student: {
    id: string;
    studentId: string;
    fullName: string;
    programmeCode: string;
    programmeName: string;
    academicYear: number;
  };
  averageScore: number | null;
  overallClassification: ResultClassification | null;
  entries: SerializedMarksheetEntry[];
}

export const CLASSIFICATION_BADGE_VARIANT: Record<
  ResultClassification,
  'success' | 'default' | 'secondary' | 'destructive'
> = {
  DISTINCTION: 'success',
  MERIT: 'default',
  PASS: 'secondary',
  FAIL: 'destructive',
};

export const CLASSIFICATION_LABELS: Record<ResultClassification, string> = {
  DISTINCTION: 'Distinction',
  MERIT: 'Merit',
  PASS: 'Pass',
  FAIL: 'Fail',
};
