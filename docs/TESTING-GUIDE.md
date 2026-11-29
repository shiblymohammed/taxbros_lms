# TAXBROS LMS – hands-on testing guide

Everything you need to test the student redesign, the quiz gate after videos and the no-skip rule.

## 0. Before you start

| What          | Where                                                                |
| ------------- | -------------------------------------------------------------------- |
| Web app       | http://localhost:3000                                                |
| API           | http://localhost:4000/api (health: http://localhost:4000/api/health) |
| Admin login   | `demo-admin@taxbros.test` / `DemoPass#2026`                          |
| Student login | `demo-student@taxbros.test` / `DemoPass#2026`                        |
| Staff login   | `demo-staff@taxbros.test` / `DemoPass#2026`                          |

Both servers are already running. If they stop, start them again from the project folder:

```powershell
pnpm --dir apps/api dev
```

```powershell
pnpm --dir apps/web dev
```

Tip: use a normal window for the admin and an **Incognito** window for the student, so you can stay signed in as both.

---

## 1. First look: empty states (student, before enrolment)

Sign in as the student **before** doing anything else.

| Page                     | Expected                                    |
| ------------------------ | ------------------------------------------- |
| Home                     | "No courses yet" style card, Labs shortcuts |
| My Courses               | Empty state, no broken cards                |
| Tests (bottom tab)       | "No tests yet"                              |
| Profile → My Performance | "No scores yet"                             |

On desktop, make the window narrow (or press F12 → device toolbar → iPhone) to see the phone design.

---

## 2. Build the test course (admin)

Sign in as admin → **Courses** → **New course**.

**Course**

- Title: `Direct Tax – Test Course`
- Description: `Short videos for testing lessons, quizzes and the quiz gate.`

### Module 1: `Basics of Taxation`

| #   | Lesson title                             | Description (subtitle)                                                 | YouTube URL                                 | Duration (seconds) |
| --- | ---------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------- | ------------------ |
| 1.1 | Introduction to Taxation                 | What a tax is, direct vs indirect taxes, and why the government taxes. | https://www.youtube.com/watch?v=6ofTH7U_iGY | 188                |
| 1.2 | Income Tax Basics: the 5 Heads of Income | Tax rates and the five heads under which income is taxed. (Hindi)      | https://www.youtube.com/watch?v=ISRY0MHxKuA | 374                |

### Module 2: `Goods and Services Tax`

| #   | Lesson title                  | Description (subtitle)                                             | YouTube URL                                 | Duration (seconds) |
| --- | ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------- | ------------------ |
| 2.1 | What is GST?                  | What GST replaced, how it is charged and who pays it.              | https://www.youtube.com/watch?v=gPUGr4C-E8I | 351                |
| 2.2 | Input Tax Credit in 2 Minutes | How a business offsets GST paid on purchases against GST on sales. | https://www.youtube.com/watch?v=GpWuSUkGbeE | 120                |

Spare videos if you want more lessons:

| Title                        | URL                                         | Duration (s) |
| ---------------------------- | ------------------------------------------- | ------------ |
| GST Easy Explanation (Hindi) | https://www.youtube.com/watch?v=3eotPsfp9q4 | 411          |
| Indian Tax System Explained  | https://www.youtube.com/watch?v=MQpbxF_RngI | 836          |

> **Always fill in Duration.** "Completed at 90% watched" and the no-skip rule use it. A lesson with no duration falls back to a manual "Mark complete" button.

Then **publish** the lessons and **publish the course**.

---

## 3. Create the quizzes (admin → Quizzes → New quiz)

For each quiz: set the attachment, marks and pass mark, add the questions, tick the correct option, then **Publish**.
Every question below is worth **1 mark**. ✓ marks the correct answer.

### Quiz A – lesson quiz on 1.1 (gate test)

- Title: `Introduction to Taxation – Quick Check`
- Attach to: **Lesson** → 1.1 Introduction to Taxation
- Total marks **3**, pass mark **2**, time limit 5 min, max attempts: leave empty (ignored for lesson quizzes)

1. Which of these is a **direct** tax?
   - Income tax ✓
   - GST
   - Customs duty
2. Who finally bears the burden of an **indirect** tax?
   - The final consumer ✓
   - The government
   - Only the manufacturer
3. Article 265 of the Constitution says no tax can be levied or collected except by:
   - Authority of law ✓
   - An order of the RBI
   - An order of the Finance Minister

### Quiz B – module test on Module 1 (module gate test)

- Title: `Basics of Taxation – Module Test`
- Attach to: **Module** → Basics of Taxation
- Total marks **4**, pass mark **3**, time limit 10 min

1. How many heads of income are there under the Income-tax Act?
   - 5 ✓
   - 3
   - 7
2. Rent received from letting out a house is taxed under:
   - Income from house property ✓
   - Salaries
   - Profits and gains of business or profession
3. Profit on selling shares is taxed under:
   - Capital gains ✓
   - Salaries
   - Income from house property
4. Interest on a savings bank account is taxed under:
   - Income from other sources ✓
   - Capital gains
   - Income from house property

### Quiz C – lesson quiz on 2.1

- Title: `What is GST? – Quick Check`
- Attach to: **Lesson** → 2.1 What is GST?
- Total marks **3**, pass mark **2**

1. GST stands for:
   - Goods and Services Tax ✓
   - General Sales Tax
   - Government Service Tax
2. On a sale **within the same state**, GST is charged as:
   - CGST + SGST ✓
   - IGST
   - Customs duty
3. On a sale **from one state to another**, GST is charged as:
   - IGST ✓
   - CGST + SGST
   - No GST is charged

### Quiz D – course quiz (should behave the OLD way)

- Title: `Direct Tax – Final Test`
- Attach to: **Course** → Direct Tax – Test Course
- Total marks **3**, pass mark **2**, **max attempts 2**

1. GST came into force in India on:
   - 1 July 2017 ✓
   - 1 April 2016
   - 1 January 2018
2. Salary received from an employer is taxed under:
   - Salaries ✓
   - Income from other sources
   - Capital gains
3. Which of these is an indirect tax?
   - GST ✓
   - Income tax
   - Wealth tax

Leave lesson 1.2 and 2.2 **without** a quiz: they test "no quiz → the next step opens right after the video".

---

## 4. Enrol the student

Admin → **Students** → open the demo student → **Enrol** in `Direct Tax – Test Course`
(or open the course → **Enrollments** card → add the student).

---

## 5. Test as the student – in this order

| #   | Do this                                                                   | Expected                                                                               |
| --- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | Open **Home**                                                             | Hero shows _Direct Tax – Test Course – Module 1_, Continue → lesson 1.1                |
| 2   | Open the course                                                           | 1.1 open; 1.2, Module 2 and Quiz B show 🔒 with "Pass … first"-style text              |
| 3   | Copy the URL of lesson 1.2 from the admin side and open it as the student | **Locked lesson** screen, not the video                                                |
| 4   | Play 1.1 and drag the bar forward                                         | Jumps back + amber note "Skipping ahead opens after you have watched this lesson once" |
| 5   | Drag backwards                                                            | Allowed                                                                                |
| 6   | Watch 1.1 to the end (about 3 min)                                        | Lesson completes; a **"Take the quiz"** card appears; _Next lesson_ still locked       |
| 7   | Take Quiz A and answer **wrong** on purpose (0 or 1 right)                | "Not passed yet", **Try again** + **Rewatch lesson**, answers **hidden**               |
| 8   | Click **Rewatch lesson** and drag forward                                 | Now allowed (lesson already completed)                                                 |
| 9   | Retake Quiz A, pass (2 or 3 right)                                        | "Passed! The next lesson is now unlocked", **See answers** button                      |
| 10  | Click **See answers**                                                     | Correct answers shown in green                                                         |
| 11  | Click **Continue learning**                                               | Goes to lesson 1.2                                                                     |
| 12  | Watch 1.2 to the end (no quiz)                                            | Next step is **Quiz B** (module test); Module 2 still locked                           |
| 13  | Fail Quiz B, then pass it                                                 | Fail → "Restudy the module"; pass → Module 2 opens                                     |
| 14  | Lesson 2.1 → Quiz C → lesson 2.2                                          | Same flow as Module 1                                                                  |
| 15  | Tests tab                                                                 | Lesson/module quizzes say **Unlimited attempts**; Quiz D shows **0/2 attempts**        |
| 16  | Take Quiz D and fail twice                                                | Old behaviour: answers shown straight away, then no attempts left                      |
| 17  | Profile → **My Performance**                                              | Average score and per-subject scores                                                   |

Also check as **staff** and **admin** that nothing changed for them (admin can still open every lesson).

---

## 6. Test on a physical device

Your PC's address on Wi-Fi is **192.168.1.48** (it can change; check with `ipconfig`). Phone and PC must be on the **same Wi-Fi**.

### Option A – phone browser (Android or iPhone, quickest)

**Steps 1–4 are already done on this PC** (26 Nov 2026; `127.0.0.1:3000` is allowed too, as a second sign-in address). Backups of the original files are in the session scratchpad. Only step 5 (firewall) and step 6 are left for you.

What was changed:

1. `apps/web/.env.local` → `NEXT_PUBLIC_API_URL=http://192.168.1.48:4000/api`
2. `apps/api/.env` → add `http://192.168.1.48:3000` to `CORS_ORIGIN` (comma-separated)
3. `apps/web/next.config.ts` → `allowedDevOrigins: ['192.168.1.48']`
4. Restart both servers.
5. When Windows asks, **allow Node.js on Private networks** (or allow ports 3000 and 4000 in Windows Defender Firewall).
6. On the phone open **http://192.168.1.48:3000** and sign in.

Undo steps 1–3 when you are done (or keep them only on your machine; do not commit them).

### Option B – the Android app (Capacitor) on your phone

Android Studio and the Android SDK are already installed on this PC. Do Option A's steps 1–5 first: the app loads the web app from your PC.

1. On the phone: **Settings → About phone → tap "Build number" 7 times**, then **Developer options → USB debugging: on**.
2. Connect the phone by USB and accept "Allow USB debugging".
3. In PowerShell, from the project folder:

   ```powershell
   $env:CAP_SERVER_URL='http://192.168.1.48:3000'; pnpm --filter mobile sync
   ```

   ```powershell
   pnpm --filter mobile open
   ```

4. Android Studio opens. Pick your phone in the device list at the top and press **Run ▶**.
   The app _TAXBROS LMS_ installs and opens.

To share an installable file instead: in Android Studio **Build → Build App Bundle(s)/APK(s) → Build APK(s)**, then copy
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` to the phone and open it (allow "Install unknown apps").
This debug app only works while your PC and servers are running on the same Wi-Fi.

For a real release (works anywhere), point it at the hosted site instead (`CAP_SERVER_URL=https://…`) and follow `apps/mobile/RELEASE.md`.
iPhone: there is no iOS app in this project; use Option A in Safari.
