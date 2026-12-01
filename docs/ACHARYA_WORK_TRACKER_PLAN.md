# Acharya Work Tracker: Gap Analysis & Implementation Plan

_Analysis date: 30 Nov 2026. Branch analysed: `feat/signin-redesign-dev-fixes`._

## 0. Key finding about the stack

The requirement suggests Supabase. **This project does not use Supabase.** It is:

| Layer | Actual stack in this repo |
|---|---|
| Web | Next.js 16 / React 19 (`apps/web`) |
| API | NestJS 10 (`apps/api`) with JWT auth, guards, throttling, Winston logging |
| DB | PostgreSQL via Prisma 5 (`apps/api/prisma/schema.prisma`) |
| Mobile | Capacitor Android wrapper around the web app (`apps/mobile`) |
| Hosting | Render (API) + Vercel (web), plus nginx/PM2 scripts in `deploy/` |

**Recommendation:** build the tracker as a new NestJS module plus new Next.js routes in this codebase. Don't migrate to Supabase. Supabase pieces map to these equivalents:

| Spec (Supabase) | Equivalent here |
|---|---|
| Supabase Auth | Existing JWT auth + `RolesGuard` |
| Supabase Storage | S3-compatible bucket (Cloudflare R2 / AWS S3 / Supabase Storage via S3 API) with signed URLs |
| DB functions + scheduled jobs | `@nestjs/schedule` cron jobs in the API (server-side, as the spec requires) |
| Resend / SMTP | `resend` or `nodemailer` in a new `MailModule` |
| RLS | Service-level scoping in NestJS (student → own; staff → supervised; manager → all) |

---

## 1. What exists vs. what's missing

Legend: ✅ exists and reusable · 🟡 partial / needs extension · ❌ missing

### 1.1 Users, roles & hierarchy

| Requirement | Status | Where / notes |
|---|---|---|
| Login, JWT, refresh tokens, lockout, change password | ✅ | `apps/api/src/auth/*`, `(auth)/login`, `(auth)/change-password` |
| Roles: Student, Staff, Admin | ✅ | `UserRole { SUPER_ADMIN, ADMINISTRATOR, STAFF, STUDENT }` |
| **Manager role** | ❌ | No `MANAGER` in `UserRole`. Needs a new role, or a new `StaffPermissionType.APPROVE_WORK` |
| Staff permissions system | ✅ | `StaffPermission` + `StaffPermissionType` (extend with `ASSIGN_TASKS`, `REVIEW_WORK`, `APPROVE_WORK`) |
| User CRUD (admin) | ✅ | `apps/api/src/users`, `(dashboard)/admin/users` |
| **Student → primary supervisor** | ❌ | `Student` has no supervisor field. The only link is indirect: `Class → ClassTeacher → Staff` |
| **Staff → reporting manager** | ❌ | `Staff` has no `managerId` |
| Configurable students per staff | ❌ | Add as an `InstituteSetting` key |
| Reassign students/tasks | ❌ | Not built |
| **Departments** (GST, Income Tax, MCA, Audit, Accounting, Excel, Financial Reporting) | 🟡 | `Staff.department` is a free-text string. Needs a `Department` table/enum for task categories |

### 1.2 Tasks & workflow (the core of the spec)

| Requirement | Status | Where / notes |
|---|---|---|
| Task creation (title, instructions, category, deadline, priority, reference docs) | ❌ | Nothing exists. The **Labs** module (GST/ITR/MCA) is auto-generated practice with no human review, so it isn't reusable as tasks. A task *may link* to a lab |
| Task assignment to student | ❌ | |
| Student submit / resubmit | ❌ | |
| Staff review: approve / return / upload corrected file / comments / mistakes / review time | ❌ | |
| "Complete Review & Forward to Manager" | ❌ | |
| Manager: approve / return to staff / request student correction | ❌ | |
| Status machine (11 statuses) | ❌ | |
| Overdue as a **flag**, not a status | ❌ | |
| Priority (Low/Medium/High/Urgent) | ❌ | |
| Correction count | ❌ | |
| Self-reported progress % | ❌ | |
| Configurable manager approval (per category) | ❌ | |

### 1.3 Files

| Requirement | Status | Where / notes |
|---|---|---|
| Upload infrastructure | 🟡 | `apps/api/src/upload` accepts **images only, 2 MB**, used for course covers |
| Excel / PDF / Word uploads | ❌ | Needs new MIME whitelist and a larger limit (e.g. 25 MB) |
| **Protected file access** | ❌ **Security gap** | `main.ts` serves `/uploads/` as **public static files**. Task files must use authenticated or signed-URL downloads |
| Durable storage | ❌ **Risk** | Files go to the local disk (`process.cwd()/uploads`). Render's filesystem is ephemeral, so uploads are lost on redeploy. Needs object storage |
| File version history (original / corrected / final) | ❌ | |

### 1.4 Notifications & automation

| Requirement | Status | Where / notes |
|---|---|---|
| Email sending | ❌ | No mail library or service anywhere in the API |
| In-app notifications (bell, unread count) | ❌ | No `Notification` model or UI |
| 9 email triggers (assigned, submitted, returned, resubmitted, review done, manager returned, approved, deadline approaching, overdue) | ❌ | |
| Secure deep link to the task in emails | ❌ | |
| Scheduler (deadline reminders, overdue, escalation) | ❌ | No `@nestjs/schedule` or cron |
| Daily 5:30 PM report email | ❌ | |
| Escalation when reviews stay pending | ❌ | |

### 1.5 Activity log, time & attendance

| Requirement | Status | Where / notes |
|---|---|---|
| Activity / audit log (who did what, when) | ❌ | Only `updatedBy` columns on a few tables. Needs a `TaskEvent` table |
| Time tracking (task + review time) | ❌ | |
| Attendance | ✅ | Student and staff attendance, self check-in, network/location checks (`apps/api/src/attendance`) |
| Attendance ↔ work integration | 🟡 | Data exists; needs joining in reports |

### 1.6 Dashboards & reports

| Requirement | Status | Where / notes |
|---|---|---|
| Admin dashboard | 🟡 | `/admin/dashboard` (LMS stats only). Add work-tracker KPIs |
| Student dashboard | 🟡 | `/student/dashboard` (courses). Add "My Tasks" cards and list |
| **Staff dashboard** | ❌ | Staff only have `/staff/check-in` and `/staff/attendance`. No home dashboard or review queue |
| **Manager portal** | ❌ | Doesn't exist |
| Reports | 🟡 | Only attendance reports (`apps/api/src/reports`) |
| Student / staff / manager performance reports | ❌ | |
| Charts (Recharts) | ❌ | No chart library installed in `apps/web` |
| Settings store | ✅ | `InstituteSetting` key/value + `/admin/settings`. Reuse for report time, students-per-staff, approval mode |

### 1.7 Platform pieces you get for free

| Item | Status |
|---|---|
| Responsive app shell, sidebar, topbar, user menu, role-based nav (`web/src/config/navigation.ts`) | ✅ (uncommitted edits in progress on this branch) |
| Android app (wraps web, so it gets new screens automatically) | ✅ (push notifications ❌, optional later) |
| Logging, throttling, security headers, error filters | ✅ |
| Backups / deploy scripts | ✅ |
| Manuals (student / staff / admin) | 🟡 Need new chapters |

---

## 2. Decisions needed before coding

These are the four open questions from the spec, with a recommended default:

| # | Decision | Recommended default |
|---|---|---|
| 1 | Where does the tracker run? | **Inside the existing TAX Bros app** (auth, roles, attendance, shell and mobile app already exist) |
| 2 | Notifications | **In-app + email** |
| 3 | Manager approval | **Configurable per department/category**; staff review always mandatory |
| 4 | Departments | GST, Income Tax, MCA, Audit, Accounting, Excel, Financial Reporting (admin can add more later) |
| 5 | Manager = new role or Administrator? | **Decided: new `MANAGER` level** between Administrator and Staff |
| 6 | Email provider | **Resend** (simple API, good deliverability). SMTP as fallback |
| 7 | File storage | **Cloudflare R2** (S3 API, no egress fees) or Supabase Storage via S3 API |

---

## 3. Data model to add (Prisma)

```prisma
enum UserRole { SUPER_ADMIN ADMINISTRATOR MANAGER STAFF STUDENT }   // + MANAGER

model Department { id, name @unique, code, managerApprovalRequired Boolean @default(true), isActive }

// on Student:  primarySupervisorId String?  -> Staff
// on Staff:    managerId String? -> User(MANAGER), maxStudents Int?

enum TaskStatus {
  ASSIGNED IN_PROGRESS SUBMITTED STAFF_REVIEW STUDENT_CORRECTION
  STAFF_REVIEW_COMPLETED MANAGER_REVIEW STAFF_CORRECTION APPROVED COMPLETED
}
enum TaskPriority { LOW MEDIUM HIGH URGENT }

model WorkTask {
  id, title, instructions, departmentId, priority, status,
  studentId, assignedById, reviewerStaffId, managerId?,
  dueAt, isOverdue Boolean (computed by cron), progressPercent Int,
  correctionCount Int, requiresManagerApproval Boolean,
  submittedAt?, reviewedAt?, approvedAt?, completedAt?, labId? (optional link)
}

model TaskFile {           // version history
  id, taskId, kind (REFERENCE | SUBMISSION | CORRECTED | FINAL),
  version Int, storageKey, fileName, mimeType, size, uploadedById, createdAt
}

model TaskReview {
  id, taskId, reviewerId, stage (STAFF | MANAGER),
  outcome (APPROVED | RETURNED_TO_STUDENT | RETURNED_TO_STAFF | FORWARDED),
  remarks, mistakes Json, qualityScore Int?, timeSpentMinutes Int?, createdAt
}

model TaskComment { id, taskId, authorId, body, fileId?, createdAt }

model TaskEvent {          // activity log, append-only
  id, taskId, actorId, action, fromStatus?, toStatus?, meta Json, createdAt
}

model TimeLog { id, taskId, userId, startedAt, endedAt?, minutes }

model Notification { id, userId, type, title, body, link, readAt?, createdAt }
model EmailOutbox  { id, to, template, payload Json, status, attempts, sentAt?, error? }
```

### Status transitions (enforced server-side only)

| From | Action (who) | To |
|---|---|---|
| ASSIGNED | Start (student) | IN_PROGRESS |
| ASSIGNED / IN_PROGRESS / STUDENT_CORRECTION | Submit (student) | SUBMITTED |
| SUBMITTED | Open review (staff) | STAFF_REVIEW |
| STAFF_REVIEW | Return (staff) | STUDENT_CORRECTION (correctionCount++) |
| STAFF_REVIEW | Complete & forward (staff) | STAFF_REVIEW_COMPLETED → MANAGER_REVIEW (if approval required) or APPROVED → COMPLETED |
| MANAGER_REVIEW | Approve (manager) | APPROVED → COMPLETED |
| MANAGER_REVIEW | Return to staff (manager) | STAFF_CORRECTION |
| MANAGER_REVIEW | Request student correction (manager) | STUDENT_CORRECTION |
| STAFF_CORRECTION | Re-forward (staff) | MANAGER_REVIEW |

`isOverdue` is set by cron when `dueAt < now` and status isn't APPROVED or COMPLETED. It never overwrites `status`.

---

## 4. Where the code goes

### API (`apps/api/src/`)
| New module | Responsibility |
|---|---|
| `departments/` | CRUD departments, approval-required flag |
| `supervision/` | Assign/reassign student → supervisor, staff → manager, capacity checks |
| `work-tasks/` | Task CRUD, `task-workflow.service.ts` (state machine), scoping per role |
| `task-files/` | Upload to object storage, signed download URLs, versions |
| `task-reviews/` | Staff and manager review endpoints |
| `notifications/` | In-app notifications API + `NotificationService.emit(event)` |
| `mail/` | Resend/SMTP adapter, templates, `EmailOutbox` worker with retries |
| `scheduler/` | `@nestjs/schedule` jobs: overdue flag, reminders, escalation, daily report |
| `work-reports/` | Performance + daily report queries |

Changes to existing code:
- `prisma/schema.prisma`: new models + migration
- `auth` guards: add `MANAGER` to `RolesGuard` usage
- `main.ts`: stop serving task files publicly (keep `/uploads` for course covers only)
- `settings/settings.definitions.ts`: `dailyReportTime`, `maxStudentsPerStaff`, `deadlineReminderHours`, `escalationHours`, `reportRecipients`
- `dashboard/`: add work-tracker KPIs

### Web (`apps/web/src/app/(dashboard)/`)
| Route | Screen |
|---|---|
| `student/tasks`, `student/tasks/[id]` | My tasks, task detail, upload, submit, comments, history |
| `staff/dashboard` | KPIs (students, assigned, pending reviews, reviewed) |
| `staff/students` | Supervised students + progress |
| `staff/tasks/new` | Assign a task |
| `staff/reviews`, `staff/reviews/[id]` | Review queue + review screen (side-by-side files, mistakes, corrected upload, timer) |
| `manager/dashboard`, `manager/reviews`, `manager/reviews/[id]`, `manager/staff`, `manager/reports` | Manager portal |
| `admin/work-tracker`, `admin/departments`, `admin/supervision` | Admin control |
| Topbar bell | Notification dropdown (all roles) |

Plus: `config/navigation.ts` entries per role, `types/navigation.ts` (MANAGER), shared types in `packages/types`.

---

## 5. Phased plan & task list

### Phase 1: Foundation: roles, hierarchy, tasks (Essential): ✅ built 30 Nov 2026

Role hierarchy is now **SUPER_ADMIN > ADMINISTRATOR > MANAGER > STAFF > STUDENT**. A manager has a Staff
profile and gets everything staff get, plus approvals and supervision.

- [x] P1.1 Decisions confirmed: new `MANAGER` level; in-app + email; manager approval configurable per department
- [x] P1.2 `MANAGER` role: guards (`auth/role-helpers.ts`), web session/nav, user form, login lands on `/staff/approvals`
- [x] P1.3 `Department` model, 7 departments seeded by the migration, `/admin/departments`
- [x] P1.4 `Student.primarySupervisorId`, `Staff.managerId`/`maxStudents`, `maxStudentsPerStaff` setting, `/admin/supervision` (managers can assign students; admins also set reporting lines and limits)
- [x] P1.5 `WorkTask`, `TaskEvent` + migration `20261130120000_add_work_tracker`
- [x] P1.6 State machine `work-tracker/task-workflow.ts` + tests (`task-workflow.spec.ts`, `task-access.spec.ts`)
- [x] P1.7 API: `/work-tasks` create/list/summary/detail/actions/progress/reviewer, scoped by role
- [x] P1.8 Every change is written to `task_events` (history timeline on the task page)
- [x] P1.9 Screens: `/staff/tasks` (+ `/new`, `/[id]`), `/staff/approvals`, `/student/tasks` (+ `/[id]`)
- [ ] P1.10 **Apply the migration** to each environment (`pnpm --filter api exec prisma migrate deploy`)

Phase 1 already includes the full review workflow (submit, return, forward, approve, return to staff), using
notes instead of files. Phase 2 adds the files.

### Phase 2: Submission, review, correction (Essential): ✅ built 30 Nov 2026
- [x] P2.1 Storage layer `work-tracker/storage/`: `STORAGE_DRIVER=local` (private folder, default) or `s3` (S3 / R2 / Supabase S3 / MinIO, signed with SigV4, tested against the AWS examples). No new npm dependency.
- [ ] P2.1b **Production storage:** create a bucket and set `STORAGE_DRIVER=s3` + `S3_*` on Render, or mount a Render persistent disk at `PRIVATE_STORAGE_DIR`. Render's default disk is wiped on deploy.
- [x] P2.2 `TaskFile` (versions per kind: reference / submission / corrected), upload `POST /work-tasks/:id/files` (xlsx, xls, xlsm, csv, ods, pdf, doc, docx, odt, txt, png, jpg; 25 MB), authenticated download (never public), remove until handed on
- [x] P2.3 Student must upload at least one file before submitting; resubmits keep earlier versions
- [x] P2.4 `TaskReview` (stage, outcome, remarks, mistakes with severity, 1–5 quality score, review minutes) and `TaskComment`
- [x] P2.5 Review dialog with mistakes, score and time; reviewer/manager upload corrected files
- [x] P2.6 Files, reviews, comments and history on the task page; uploads appear in the history
- [x] P2.7 `TimeLog`: start/stop timer (one task at a time, stops automatically on hand-over); review time is filled from the timer unless typed
- [x] P2.8 `/staff/dashboard`: KPIs, review queue, approvals (managers), per-student counts
- [ ] P2.9 **Apply migration** `20261201090000_work_tracker_files_reviews`

### Phase 3: Manager approval, notifications, automation (Essential): ✅ built 30 Nov 2026
- [x] P3.1 Manager review queue + screen (built in Phase 1: `/staff/approvals`)
- [x] P3.2 Per-department "manager approval required" (Phase 1)
- [x] P3.3 `Notification` model, `/notifications` API, top-bar bell with unread badge (60 s polling + on focus)
- [x] P3.4 `notifications/` module: `MailService` (Resend over HTTP, no SDK; `log` driver for development), `EmailOutbox` written in the same transaction as the change, worker every 30 s with retries (1, 5, 15, 60, 180 min) and claim-before-send; branded black/orange HTML + text templates
- [x] P3.5 All triggers wired (`work-tracker/task-notifier.service.ts`): assigned, submitted, resubmitted, returned (with mistakes), review completed → manager (spec email content), manager returned → staff, manager asked student, approved → student + staff, cancelled, reassigned. The actor is never notified of their own action. Links go to the right screen per role.
- [x] P3.6 `WorkTrackerScheduler` (no new dependency; every `WORK_TRACKER_JOBS_MINUTES`, default 5): deadline reminder (student + reviewer, `deadlineReminderHours`), overdue (reviewer + manager, once), escalation of stuck reviews → manager / stuck approvals → admins (`reviewEscalationHours`, once per stage). Safe with several API instances. Admins can run them now: `POST /work-tracker/run-jobs`.
- [x] P3.7 Manager dashboard: `/staff/dashboard` shows the approval queue and team students for managers
- [x] P3.8 Admin switch `workEmails` on/off (in-app only when off); per-user unsubscribe not built
- [ ] P3.9 **Production:** set `RESEND_API_KEY`, `MAIL_FROM` (verified domain) and `APP_URL` on Render; apply migration `20261202090000_work_tracker_notifications`

### Phase 4: Reports & analytics (Advanced): ✅ built 30 Nov 2026
- [x] P4.1 Charts as small SVG components (`report-charts.tsx`) instead of Recharts (no new dependency while pnpm 8.15 is blocked); palette validated with the dataviz validator; crosshair/hover tooltips, keyboard reading, legend, table view
- [x] P4.2 Student performance: assigned, completed, pending, overdue, returned, on-time %, avg quality, attendance %, score
- [x] P4.3 Staff performance: students, tasks assigned, reviews done, avg review time, mistakes found, returns, manager rejection %, pending, score
- [x] P4.4 Manager performance: approved, returned, avg approval time, awaiting decision
- [x] P4.5 Daily report: sent by the scheduler after `dailyReportTime` (default 17:30, or "off") on `dailyReportDays` (default Mon–Sat) to every active manager and administrator (in-app + email), once per day; admins can send it by hand
- [x] P4.6 `/staff/reports`: Today / 7 days / 30 days / this month / custom range; CSV export per table (Excel opens CSV)
- [x] P4.7 Attendance % (class registers in the same range) next to each student's work numbers
- [x] P4.8 Weighted scores (formula shown on the page and in `reports/report-metrics.ts`): student = 35% quality, 25% on-time, 20% first-pass, 20% priority-weighted completion; staff = 50% manager acceptance, 50% timely reviews
- [ ] P4.9 **Apply migration** `20261203090000_work_tracker_reports`
- [ ] P4.10 Optional: native .xlsx export and work KPIs on the admin dashboard

### Spec cross-check fixes: ✅ 30 Nov 2026
- [x] G1 "Change reviewer" on the task page for managers and admins (notifies the new reviewer)
- [x] G2 Student home shows "My work" (total / completed / pending / corrections + open tasks)
- [x] G3 Admin dashboard "Work tracker" card (open, under review, awaiting approval, overdue, 30-day quality / on-time / review time, top staff, students needing help)
- [x] G4 Reference documents can be attached when assigning a task
- [x] G5 Students see "My performance" (score, on-time, quality, returns, attendance) on My Work
- [x] G6 Dashboard figures per spec: staff (students assigned, tasks assigned, pending reviews, reviewed); manager (staff members, student tasks, pending approvals, approved); queue cards show "Submitted" time
- [x] G7 `ActivityLog`: supervisor moves, reporting lines, limits and department changes recorded with who/when; shown under "Recent changes" on Supervision
- [x] G8 Staff with no manager are included in every manager's team (tasks, dashboard, reports) and flagged on Supervision
- [ ] **Apply migration** `20261204090000_work_tracker_activity_log`

### Cross-cutting (every phase)
- [ ] Security: authorization tests per endpoint (student can't see another's task, staff can't see unsupervised students)
- [ ] Update `docs/manuals/*` and `docs/API.md` / `openapi.json`
- [ ] Seed demo data for UAT (1 manager, 3 staff, ~30 students)
- [ ] E2E happy-path test: assign → submit → return → resubmit → forward → approve → completed
- [ ] Rebuild Android app after Phase 3 (optional: push notifications via FCM later)

---

## 6. Risks to fix early

1. **Public `/uploads` static route.** Anyone with a URL can fetch files. Task files must never go there.
2. **Ephemeral disk on Render.** Existing course-cover uploads are also at risk; moving to object storage fixes both.
3. **No scheduler or email infra.** These are the spec's "most important feature" and have zero foundation today, so Phase 3 is the largest phase.
4. **Role model change** (`MANAGER`) touches auth, nav, guards and tests. Do it first, in a small PR.
5. **Uncommitted layout/navigation edits** on the current branch. Commit or stash them before starting tracker work to avoid conflicts in `navigation.ts`.
