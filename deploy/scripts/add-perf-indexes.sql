-- Non-locking production index creation (must be run OUTSIDE a transaction block).
-- Run this BEFORE `prisma migrate deploy` on a live database:
--   psql "$DATABASE_URL" -f deploy/scripts/add-perf-indexes.sql

CREATE INDEX CONCURRENTLY IF NOT EXISTS "refresh_tokens_expiresAt_idx"
  ON "refresh_tokens"("expiresAt");

CREATE INDEX CONCURRENTLY IF NOT EXISTS "work_tasks_assignedByUserId_idx"
  ON "work_tasks"("assignedByUserId");

CREATE INDEX CONCURRENTLY IF NOT EXISTS "work_tasks_status_dueAt_idx"
  ON "work_tasks"("status", "dueAt");

CREATE INDEX CONCURRENTLY IF NOT EXISTS "email_outbox_status_updatedAt_idx"
  ON "email_outbox"("status", "updatedAt");
