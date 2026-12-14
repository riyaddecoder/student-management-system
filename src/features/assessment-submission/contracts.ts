export interface AssessmentSummary {
  id: string;
  title: string;
  moduleCode: string;
  moduleName: string;
  deadline: Date;
  isOpen: boolean;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  targetStudentId: string | null;
  targetStudentStudentId: string | null;
  targetStudentName: string | null;
  createdById: string;
  createdByName: string;
  createdAt: Date;
}

export interface AssessmentSubmissionSummary {
  id: string;
  assessmentId: string;
  studentRecordId: string;
  studentId: string;
  studentName: string;
  programmeCode: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  submittedAt: Date;
  isLate: boolean;
}

export interface AssessmentLookupContract {
  listAssessments(): Promise<AssessmentSummary[]>;
  getAssessmentById(id: string): Promise<AssessmentSummary | null>;
  listSubmissionsForAssessment(assessmentId: string): Promise<AssessmentSubmissionSummary[]>;
  listSubmissionsForStudent(studentRecordId: string): Promise<AssessmentSubmissionSummary[]>;
}
