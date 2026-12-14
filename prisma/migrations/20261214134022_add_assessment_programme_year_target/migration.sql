-- DropIndex
DROP INDEX "Assessment_deadline_isOpen_idx";

-- AlterTable (expand, backfill existing rows safely, then enforce NOT NULL)
ALTER TABLE "Assessment"
ADD COLUMN "academicYear" INTEGER,
ADD COLUMN "programmeId" TEXT,
ADD COLUMN "targetStudentId" TEXT;

UPDATE "Assessment"
SET
  "academicYear" = COALESCE(
    "academicYear",
    (SELECT "academicYear" FROM "Student" ORDER BY "academicYear" DESC LIMIT 1),
    2025
  ),
  "programmeId" = COALESCE(
    "programmeId",
    (SELECT "id" FROM "Programme" WHERE "code" = 'CS-BSC' LIMIT 1),
    (SELECT "id" FROM "Programme" ORDER BY "code" ASC LIMIT 1)
  );

ALTER TABLE "Assessment"
ALTER COLUMN "academicYear" SET NOT NULL,
ALTER COLUMN "programmeId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Assessment_programmeId_academicYear_deadline_isOpen_idx" ON "Assessment"("programmeId", "academicYear", "deadline", "isOpen");

-- CreateIndex
CREATE INDEX "Assessment_targetStudentId_idx" ON "Assessment"("targetStudentId");

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_targetStudentId_fkey" FOREIGN KEY ("targetStudentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
