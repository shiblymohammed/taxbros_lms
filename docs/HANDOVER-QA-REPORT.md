# TAXBROS LMS: handover QA report

**Date:** 27 November 2026
**Branch:** `feat/signin-redesign-dev-fixes` (PR #1)
**Scope:** every screen for all three roles (admin, staff, student). Each was checked at phone, sideways-phone, tablet, laptop and wide-desktop sizes, with the main tasks run end to end. All automated checks were then run, plus production builds.

## Summary

| Area                      | Result                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------ |
| Automated tests           | API 796 passed, 8 skipped, 0 failed (48 suites); web 167 passed, 0 failed (24 files) |
| Type checks (API and web) | Pass, no errors                                                                      |
| Lint (API and web)        | Pass, 0 errors (warnings only, see below)                                            |
| Production build: API     | Pass (`nest build`)                                                                  |
| Production build: web     | Pass (`next build`, all 31 routes compiled)                                          |
| Screens checked           | 31 screens × 5 screen sizes                                                          |
| Problems found and fixed  | 8 (listed below)                                                                     |
| Open items                | 6, none blocking (listed below)                                                      |

## How it was checked

- **Screen sizes:**
  - Phone: 375 × 812
  - Phone held sideways: 812 × 375
  - Tablet: 768 × 1024
  - Laptop: 1280 × 800
  - Wide desktop: 1920 × 1080
- **On every screen, an automatic check measured:**
  - anything sticking out past the screen edge (sideways scrolling)
  - text cut off without "…"
  - error messages on the page
  - buttons and links too small to tap on a phone
  - whether the page has a main heading (for screen readers)
- **Accounts used:** the demo admin, demo staff and demo student, plus a seeded student enrolled in a course so the course, lesson and quiz screens had real data.
- **Pop-ups:** each "Add / New / Create" pop-up was opened on a phone to check it fits and can scroll.
- **End-to-end flows:**
  - sign in and sign out for each role
  - admin pages blocked for staff
  - a staff member opening a class register
  - a student opening a course and a lesson, taking a quiz, submitting it and seeing the results and the performance page

### Screens covered

| Role     | Screens                                                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Everyone | Sign in, Change password                                                                                                                           |
| Admin    | Dashboard, Users, Student profile, Classes, Courses, Course editor, Quizzes, Quiz editor, Labs, Attendance reports, Staff attendance, Settings     |
| Staff    | My attendance (check-in), Class register (incl. self check-in panel), Reports                                                                      |
| Student  | Home, My courses, Course, Lesson player, Class check-in, Practice labs (GST, ITR, MCA), Tests & exams, Quiz, Quiz results, My performance, Profile |

## Problems found and fixed

1. **Course editor didn't fit on phones.** The Edit / + Lesson / Publish / Delete buttons on modules and lessons spilled about 150px off the right edge, so some couldn't be reached.
   - Rows now stack on phones and the buttons wrap; long video links wrap too.
   - `admin/courses/[id]/page.tsx`
2. **Course editor pop-ups weren't real dialogs.** Add/Edit module and Add/Edit lesson had:
   - no Escape key to close
   - no keyboard focus handling
   - nothing announced to screen readers
   - no scrolling on short screens

   They now use the app's standard Dialog, the same as every other pop-up.

3. **Tall pop-ups could run off short screens.** This affected, for example, the QR code dialog, Add user and New quiz on a sideways phone.
   - The shared dialog now has a height limit and scrolls.
   - It also keeps a small margin from the screen edges on phones.
   - `components/ui/dialog.tsx`
4. **Quiz screen on phones.** The floating "Submit Quiz" bar was cramped: "5 question(s) remaining" wrapped over three lines and the button overflowed the bar.
   - The bar is tidied up and the text is now "5 left to answer".
   - The answer circles are bigger and easier to tap.
   - The title size now suits phones.
   - "Back to Dashboard" is now "Back", which returns to where the student came from.
5. **Invalid HTML in the "Submit Quiz?" confirmation.** It nested paragraphs inside a paragraph, which React reported as an error in the browser console. Fixed.
6. **Breadcrumb overlap.** On tablets and sideways phones, deep pages showed "My Courses" and "Course" drawn on top of each other.
   - Long breadcrumb items are now shortened with "…".
   - The search box is icon-only below laptop width, leaving room for the breadcrumb.
   - `components/layout/topbar.tsx`
7. **Missing page headings.** 8 screens had no main heading, so screen readers couldn't announce which page was open: Sign in, Change password, Users, Classes, Quizzes, Quiz editor, Staff attendance and Class register. Each title is now marked as the main heading; nothing changes visually.
8. **Small tap targets.** "View all", "All labs", "Back to course" and "Add it" (in Settings) were only 16–20px tall on phones. Their tap areas are bigger now; the look is unchanged.

Also: `apps/web/pnpm-lock.yaml` (a second lockfile inside the web app) was missing the `qrcode` package added for self check-in, and is now in step. Deployment uses the main lockfile, so this was not breaking anything.

## Added: quizzes inside the course builder

Admins now build quizzes in the course editor (Admin → Courses → a course), where the lessons are:

- **Under every lesson:** a **"Quiz after this lesson"** place. Students must pass it before the next lesson opens.
- **At the end of every module:** a **"Module test"** place. It opens after every lesson in the module, and students must pass it before the next module.
- **At the bottom of the course:** an optional **"Final course test"**, with an attempt limit you can set.

Each place shows its quiz (title, number of questions, pass mark, Published or Draft) with **Edit quiz**, or an **Add quiz** button. Add quiz asks for title, marks and time limit; the lesson or module is filled in automatically. It then opens the quiz so you can add questions, and the back link returns to the course builder.

Other changes:

- Lesson and module quizzes no longer show "Max attempts". Students can always retake them until they pass, so the field was being ignored.
- The Quizzes page under Admin still lists every quiz, as before.
- This was checked in the browser on a phone-sized and a desktop screen: a lesson quiz was created, opened, then deleted. 4 new automated tests were added.

## Things checked that were already fine

- No page scrolls sideways at any size after the fixes. The admin tables scroll inside their own box on phones, as intended.
- Role protection works:
  - Staff opening an admin page are sent back to their own home.
  - Signed-out users are sent to sign in.
- The student bottom tab bar (Home, Courses, Check in, Tests, More) and the staff bar (My Attendance, Class Register, Reports) work on phones and tablets.
- The quiz flow works end to end: answer, confirm, submit, results with correct answers, then My Performance updates.
- Lesson locking works: later lessons and module tests show as locked until the earlier video is watched.
- The practice labs (GST, ITR, MCA) show the "training simulation only" warning and fit all sizes.

## Open items (not fixed, none blocking)

1. **Dependency advisory (moderate):** `@nestjs/core` 10.x has a published advisory (GHSA-36xv-jgw5-4q75).
   - The fix needs NestJS 11, a major upgrade.
   - That should be its own planned piece of work with full retesting, not a last-minute change.
2. **Swagger API docs are switched on in `render.yaml`** (`SWAGGER_ENABLED=true`). This publishes the list of API endpoints on the live server. Turn it off for production unless the client wants it.
3. **`TRUST_PROXY` is not set on Render.** The self check-in Wi-Fi rule needs it to see the user's real address. The usual value is `1`; check Render's docs for how many proxies sit in front.
4. **Database change:** run `prisma migrate deploy` on the production database before deploying the self-attendance work.
5. **Lint warnings:** none are errors.
   - API: 287 warnings, almost all "uses `any`" in tests.
   - Web: 74 warnings, including 23 "setState inside an effect" in older pages. Those are a performance tidy-up, not bugs.
6. **Not tested on real devices:**
   - a real iPhone or Android phone
   - scanning the QR code with a phone camera
   - the location (GPS) check
   - playing a real video to the end

   All checks here used a desktop browser set to phone sizes.

## Notes for running it locally

- The web app's `.env.local` now points at `http://localhost:4000/api`. It used to point at `192.168.1.48`, but this PC's address has changed. For phone testing on Wi-Fi:
  - set `NEXT_PUBLIC_API_URL` to the PC's current address (`ipconfig`)
  - add that address to `DEV_ALLOWED_ORIGINS`
  - restart the web server
- The round "N" button at the bottom left on phones is the Next.js developer badge. It only appears while running `pnpm dev`, never on the live site.
- Demo accounts and step-by-step test scripts are in `docs/TESTING-GUIDE.md`.

## Test data

- **Student quiz attempt:** I took one quiz as the seeded student `student01@taxbros.test` to test the results screen, then deleted that attempt. The database has no quiz attempts again.
- **Opened screens:**
  - Opening the lesson may have saved a resume position for that student.
  - Opening today's register for "GST Practitioner Batch A" (as demo staff) created today's unsaved register, the same as a teacher opening it.
