-- Allow work tasks to be assigned either to a student or directly to a staff member
ALTER TABLE "work_tasks" ALTER COLUMN "studentId" DROP NOT NULL;
ALTER TABLE "work_tasks" ALTER COLUMN "reviewerStaffId" DROP NOT NULL;
ALTER TABLE "work_tasks" ADD COLUMN "assigneeStaffId" TEXT;

-- Drop old reviewer FK and recreate with ON DELETE SET NULL
ALTER TABLE "work_tasks" DROP CONSTRAINT "work_tasks_reviewerStaffId_fkey";
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_reviewerStaffId_fkey"
  FOREIGN KEY ("reviewerStaffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add FK and composite index for staff assignee queries
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_assigneeStaffId_fkey"
  FOREIGN KEY ("assigneeStaffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "work_tasks_assigneeStaffId_status_idx" ON "work_tasks"("assigneeStaffId", "status");

-- Enforce that every task has exactly one assignee (either a student or a staff member)
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_exactly_one_assignee"
  CHECK (
    ("studentId" IS NOT NULL AND "assigneeStaffId" IS NULL)
    OR ("studentId" IS NULL AND "assigneeStaffId" IS NOT NULL)
  );
