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

### Phase 2: Submission, review, correction (Essential)
- [ ] P2.1 Provision object storage (R2/S3); env vars on Render
- [ ] P2.2 `TaskFile` model; upload endpoint (xlsx, xls, csv, pdf, docx, images, max 25 MB); signed-URL download; access checks
- [ ] P2.3 Student: upload, progress %, submit, resubmit
- [ ] P2.4 `TaskReview` + `TaskComment` models
- [ ] P2.5 Staff review queue + review screen: approve, return with mistakes, upload corrected file, remarks, review timer
- [ ] P2.6 Correction counter + full history timeline on the task page
- [ ] P2.7 `TimeLog` start/stop for students and staff
- [ ] P2.8 Staff dashboard (KPIs + queue)

### Phase 3: Manager approval, notifications, automation (Essential)
- [ ] P3.1 Manager review queue + screen: approve / return to staff / request student correction
- [ ] P3.2 Per-department "manager approval required" logic
- [ ] P3.3 `Notification` model, API, topbar bell with unread badge (polling at 60 s is fine to start)
- [ ] P3.4 `MailModule` (Resend) + `EmailOutbox` with retry; branded black/orange HTML templates
- [ ] P3.5 Wire all 9 triggers (table in spec §4) to in-app + email, with secure task links
- [ ] P3.6 `@nestjs/schedule`: overdue flag (every 15 min), deadline reminder (configurable hours before), escalation for stale reviews
- [ ] P3.7 Manager dashboard
- [ ] P3.8 Email preference/unsubscribe for non-critical mails (optional)

### Phase 4: Reports & analytics (Advanced)
- [ ] P4.1 Install Recharts; chart components following the existing theme
- [ ] P4.2 Student performance (assigned, completed, pending, returned, on-time %, quality score)
- [ ] P4.3 Staff performance (students, tasks assigned, reviews, avg turnaround, corrections found, manager rejection rate, pending)
- [ ] P4.4 Manager performance (approved, returned, avg approval time, outstanding)
- [ ] P4.5 Daily work report job at configurable time (default 17:30 IST) emailed to manager + management
- [ ] P4.6 Weekly/monthly reports + CSV/Excel export
- [ ] P4.7 Attendance ↔ work correlation view
- [ ] P4.8 Weighted performance score (quality, complexity/priority, timeliness, review outcome — not raw counts)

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
