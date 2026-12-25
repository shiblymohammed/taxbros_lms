-- Idempotent migration matching deploy/scripts/add-perf-indexes.sql.
-- On live databases, run deploy/scripts/add-perf-indexes.sql first (CREATE INDEX CONCURRENTLY)
-- so these IF NOT EXISTS statements are instant no-ops with zero table locking.

CREATE INDEX IF NOT EXISTS "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");
CREATE INDEX IF NOT EXISTS "work_tasks_assignedByUserId_idx" ON "work_tasks"("assignedByUserId");
CREATE INDEX IF NOT EXISTS "work_tasks_status_dueAt_idx" ON "work_tasks"("status", "dueAt");
CREATE INDEX IF NOT EXISTS "email_outbox_status_updatedAt_idx" ON "email_outbox"("status", "updatedAt");
