/**
 * Safe demo-data cleanup script for production launch.
 *
 * Removes ONLY the seeded demo accounts (*@taxbros.test except superadmin@taxbros.test),
 * demo classes, demo course, demo quizzes, and work tasks belonging to demo users.
 *
 * Keeps intact:
 * - superadmin@taxbros.test (and all real user accounts)
 * - Practice Labs (GST, ITR, MCA)
 * - Departments & Institute Settings
 *
 * Usage:
 *   pnpm --filter api exec ts-node prisma/cleanup-demo.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_DOMAIN = '@taxbros.test';
const KEEP_SUPERADMIN_EMAIL = 'superadmin@taxbros.test';
const DEMO_CLASS_NAMES = ['GST Practitioner Batch A', 'Income Tax Batch B'];
const DEMO_COURSE_TITLES = ['Tax & Compliance Foundations (Demo)'];
const DEMO_QUIZ_TITLES = ['GST Basics Check', 'Income Tax Foundations Quiz'];

async function main() {
  console.log('Cleaning up seeded demo data...');

  const summary = await prisma.$transaction(async (tx) => {
    const demoUsers = await tx.user.findMany({
      where: {
        email: { endsWith: DEMO_DOMAIN },
        NOT: { email: KEEP_SUPERADMIN_EMAIL },
      },
      select: {
        id: true,
        studentProfile: { select: { id: true } },
        staffProfile: { select: { id: true } },
      },
    });

    const demoUserIds = demoUsers.map((u) => u.id);
    const demoStudentIds = demoUsers
      .map((u) => u.studentProfile?.id)
      .filter((id): id is string => Boolean(id));
    const demoStaffIds = demoUsers
      .map((u) => u.staffProfile?.id)
      .filter((id): id is string => Boolean(id));

    let deletedTasks = 0;
    if (demoStudentIds.length || demoStaffIds.length || demoUserIds.length) {
      const res = await tx.workTask.deleteMany({
        where: {
          OR: [
            ...(demoStudentIds.length ? [{ studentId: { in: demoStudentIds } }] : []),
            ...(demoStaffIds.length ? [{ reviewerStaffId: { in: demoStaffIds } }] : []),
            ...(demoUserIds.length ? [{ assignedByUserId: { in: demoUserIds } }] : []),
          ],
        },
      });
      deletedTasks = res.count;
    }

    if (demoStaffIds.length) {
      await tx.student.updateMany({
        where: { primarySupervisorId: { in: demoStaffIds } },
        data: { primarySupervisorId: null },
      });
      await tx.staff.updateMany({
        where: { managerId: { in: demoStaffIds } },
        data: { managerId: null },
      });
    }

    const deletedQuizzes = await tx.quiz.deleteMany({
      where: { title: { in: DEMO_QUIZ_TITLES } },
    });
    const deletedCourses = await tx.course.deleteMany({
      where: { title: { in: DEMO_COURSE_TITLES } },
    });
    const deletedClasses = await tx.class.deleteMany({
      where: { name: { in: DEMO_CLASS_NAMES } },
    });

    let deletedUsers = 0;
    if (demoUserIds.length) {
      const res = await tx.user.deleteMany({
        where: { id: { in: demoUserIds } },
      });
      deletedUsers = res.count;
    }

    return {
      deletedUsers,
      deletedClasses: deletedClasses.count,
      deletedCourses: deletedCourses.count,
      deletedQuizzes: deletedQuizzes.count,
      deletedTasks,
    };
  });

  console.log('Demo data cleanup complete:');
  console.log(`  Demo users removed:   ${summary.deletedUsers}`);
  console.log(`  Demo classes removed: ${summary.deletedClasses}`);
  console.log(`  Demo courses removed: ${summary.deletedCourses}`);
  console.log(`  Demo quizzes removed: ${summary.deletedQuizzes}`);
  console.log(`  Demo tasks removed:   ${summary.deletedTasks}`);
  console.log(`  Preserved: ${KEEP_SUPERADMIN_EMAIL}, Practice Labs, Departments, and Settings.`);
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
