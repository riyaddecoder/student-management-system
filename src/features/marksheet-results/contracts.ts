export type ResultClassification = 'FAIL' | 'PASS' | 'MERIT' | 'DISTINCTION';

export interface MarksheetEntrySummary {
  gradeId: string;
  assessmentId: string;
  assessmentTitle: string;
  moduleCode: string;
  moduleName: string;
  score: number;
  classification: ResultClassification;
  gradedAt: Date;
}

export interface StudentMarksheetResult {
  published: boolean;
  publishedAt: Date | null;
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
  entries: MarksheetEntrySummary[];
}

export interface MarksheetLookupContract {
  getStudentMarksheet(studentUserId: string): Promise<StudentMarksheetResult>;
}
