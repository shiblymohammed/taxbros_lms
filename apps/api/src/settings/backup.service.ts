import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const BACKUP_FORMAT = 'taxbros-lms-backup';
export const BACKUP_VERSION = 1;

export interface BackupPayload {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  exportedBy: string;
  counts: Record<string, number>;
  data: Record<string, any[]>;
}

const DEMO_DOMAIN = '@taxbros.test';
const KEEP_SUPERADMIN_EMAIL = 'superadmin@taxbros.test';
const DEMO_CLASS_NAMES = ['GST Practitioner Batch A', 'Income Tax Batch B'];
const DEMO_COURSE_TITLES = ['Tax & Compliance Foundations (Demo)'];
const DEMO_QUIZ_TITLES = ['GST Basics Check', 'Income Tax Foundations Quiz'];

/**
 * Super Admin database backup (JSON snapshot), atomic transactional restore,
 * and safe demo-data cleanup.
 */
@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createBackup(exportedBy: string): Promise<BackupPayload> {
    const [
      users,
      staff,
      students,
      staffPermissions,
      instituteSettings,
      departments,
      classes,
      classTeachers,
      classEnrollments,
      studentAttendanceRegisters,
      studentAttendances,
      staffAttendances,
      courses,
      courseModules,
      lessons,
      courseEnrollments,
      lessonProgress,
      quizzes,
      quizQuestions,
      quizAttempts,
      labs,
      labAttempts,
      workTasks,
      taskEvents,
      taskFiles,
      taskReviews,
      taskComments,
      timeLogs,
      notifications,
      activityLogs,
    ] = await Promise.all([
      this.prisma.user.findMany(),
      this.prisma.staff.findMany(),
      this.prisma.student.findMany(),
      this.prisma.staffPermission.findMany(),
      this.prisma.instituteSetting.findMany(),
      this.prisma.department.findMany(),
      this.prisma.class.findMany(),
      this.prisma.classTeacher.findMany(),
      this.prisma.classEnrollment.findMany(),
      this.prisma.studentAttendanceRegister.findMany(),
      this.prisma.studentAttendance.findMany(),
      this.prisma.staffAttendance.findMany(),
      this.prisma.course.findMany(),
      this.prisma.courseModule.findMany(),
      this.prisma.lesson.findMany(),
      this.prisma.courseEnrollment.findMany(),
      this.prisma.lessonProgress.findMany(),
      this.prisma.quiz.findMany(),
      this.prisma.quizQuestion.findMany(),
      this.prisma.quizAttempt.findMany(),
      this.prisma.lab.findMany(),
      this.prisma.labAttempt.findMany(),
      this.prisma.workTask.findMany(),
      this.prisma.taskEvent.findMany(),
      this.prisma.taskFile.findMany(),
      this.prisma.taskReview.findMany(),
      this.prisma.taskComment.findMany(),
      this.prisma.timeLog.findMany(),
      this.prisma.notification.findMany(),
      this.prisma.activityLog.findMany(),
    ]);

    const data: Record<string, any[]> = {
      users,
      staff,
      students,
      staffPermissions,
      instituteSettings,
      departments,
      classes,
      classTeachers,
      classEnrollments,
      studentAttendanceRegisters,
      studentAttendances,
      staffAttendances,
      courses,
      courseModules,
      lessons,
      courseEnrollments,
      lessonProgress,
      quizzes,
      quizQuestions,
      quizAttempts,
      labs,
      labAttempts,
      workTasks,
      taskEvents,
      taskFiles,
      taskReviews,
      taskComments,
      timeLogs,
      notifications,
      activityLogs,
    };

    const counts: Record<string, number> = {};
    for (const [k, rows] of Object.entries(data)) {
      counts[k] = rows.length;
    }

    this.logger.log(`Full database backup exported by ${exportedBy}`);

    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      exportedBy,
      counts,
      data,
    };
  }

  async restoreBackup(payload: any, restoredBy: string) {
    if (!payload || typeof payload !== 'object') {
      throw new BadRequestException('Invalid backup file: expected a JSON object.');
    }
    if (payload.format !== BACKUP_FORMAT || payload.version !== BACKUP_VERSION) {
      throw new BadRequestException(
        `Unsupported backup format. Expected "${BACKUP_FORMAT}" version ${BACKUP_VERSION}.`
      );
    }
    const d = payload.data;
    if (!d || typeof d !== 'object' || !Array.isArray(d.users)) {
      throw new BadRequestException('Invalid backup file: missing "data.users" array.');
    }

    const hasSuperAdmin = d.users.some(
      (u: any) => u?.role === UserRole.SUPER_ADMIN && u?.status !== 'INACTIVE'
    );
    if (!hasSuperAdmin) {
      throw new BadRequestException(
        'Backup rejected: it must contain at least one active SUPER_ADMIN user so you cannot be locked out.'
      );
    }

    const arr = (key: string): any[] => (Array.isArray(d[key]) ? d[key] : []);

    await this.prisma.$transaction(
      async (tx) => {
        // 1. Delete in strict reverse foreign-key order (children first)
        await tx.activityLog.deleteMany();
        await tx.notification.deleteMany();
        await tx.emailOutbox.deleteMany();
        await tx.timeLog.deleteMany();
        await tx.taskComment.deleteMany();
        await tx.taskReview.deleteMany();
        await tx.taskFile.deleteMany();
        await tx.taskEvent.deleteMany();
        await tx.workTask.deleteMany();
        await tx.labAttempt.deleteMany();
        await tx.lab.deleteMany();
        await tx.quizAttempt.deleteMany();
        await tx.quizQuestion.deleteMany();
        await tx.quiz.deleteMany();
        await tx.lessonProgress.deleteMany();
        await tx.courseEnrollment.deleteMany();
        await tx.lesson.deleteMany();
        await tx.courseModule.deleteMany();
        await tx.course.deleteMany();
        await tx.staffAttendance.deleteMany();
        await tx.studentAttendance.deleteMany();
        await tx.studentAttendanceRegister.deleteMany();
        await tx.classEnrollment.deleteMany();
        await tx.classTeacher.deleteMany();
        await tx.class.deleteMany();
        await tx.department.deleteMany();
        await tx.instituteSetting.deleteMany();
        await tx.refreshToken.deleteMany();
        await tx.staffPermission.deleteMany();
        // Clear self-referential links before deleting profiles
        await tx.student.updateMany({ data: { primarySupervisorId: null } });
        await tx.staff.updateMany({ data: { managerId: null } });
        await tx.student.deleteMany();
        await tx.staff.deleteMany();
        await tx.user.deleteMany();

        // 2. Insert in strict parent -> child dependency order
        const users = arr('users');
        if (users.length) await tx.user.createMany({ data: users });

        const staffRows = arr('staff');
        if (staffRows.length) {
          // Insert staff without managerId first to avoid self-FK ordering failures
          await tx.staff.createMany({
            data: staffRows.map((s) => ({ ...s, managerId: null })),
          });
          for (const s of staffRows) {
            if (s.managerId) {
              await tx.staff.update({
                where: { id: s.id },
                data: { managerId: s.managerId },
              });
            }
          }
        }

        const students = arr('students');
        if (students.length) await tx.student.createMany({ data: students });

        const staffPermissions = arr('staffPermissions');
        if (staffPermissions.length)
          await tx.staffPermission.createMany({ data: staffPermissions });

        const instituteSettings = arr('instituteSettings');
        if (instituteSettings.length)
          await tx.instituteSetting.createMany({ data: instituteSettings });

        const departments = arr('departments');
        if (departments.length) await tx.department.createMany({ data: departments });

        const classes = arr('classes');
        if (classes.length) await tx.class.createMany({ data: classes });

        const classTeachers = arr('classTeachers');
        if (classTeachers.length) await tx.classTeacher.createMany({ data: classTeachers });

        const classEnrollments = arr('classEnrollments');
        if (classEnrollments.length)
          await tx.classEnrollment.createMany({ data: classEnrollments });

        const registers = arr('studentAttendanceRegisters');
        if (registers.length) await tx.studentAttendanceRegister.createMany({ data: registers });

        const studentAttendances = arr('studentAttendances');
        if (studentAttendances.length)
          await tx.studentAttendance.createMany({ data: studentAttendances });

        const staffAttendances = arr('staffAttendances');
        if (staffAttendances.length)
          await tx.staffAttendance.createMany({ data: staffAttendances });

        const courses = arr('courses');
        if (courses.length) await tx.course.createMany({ data: courses });

        const courseModules = arr('courseModules');
        if (courseModules.length) await tx.courseModule.createMany({ data: courseModules });

        const lessons = arr('lessons');
        if (lessons.length) await tx.lesson.createMany({ data: lessons });

        const courseEnrollments = arr('courseEnrollments');
        if (courseEnrollments.length)
          await tx.courseEnrollment.createMany({ data: courseEnrollments });

        const lessonProgress = arr('lessonProgress');
        if (lessonProgress.length) await tx.lessonProgress.createMany({ data: lessonProgress });

        const quizzes = arr('quizzes');
        if (quizzes.length) await tx.quiz.createMany({ data: quizzes });

        const quizQuestions = arr('quizQuestions');
        if (quizQuestions.length) await tx.quizQuestion.createMany({ data: quizQuestions });

        const quizAttempts = arr('quizAttempts');
        if (quizAttempts.length) await tx.quizAttempt.createMany({ data: quizAttempts });

        const labs = arr('labs');
        if (labs.length) await tx.lab.createMany({ data: labs });

        const labAttempts = arr('labAttempts');
        if (labAttempts.length) await tx.labAttempt.createMany({ data: labAttempts });

        const workTasks = arr('workTasks');
        if (workTasks.length) await tx.workTask.createMany({ data: workTasks });

        const taskEvents = arr('taskEvents');
        if (taskEvents.length) await tx.taskEvent.createMany({ data: taskEvents });

        const taskFiles = arr('taskFiles');
        if (taskFiles.length) await tx.taskFile.createMany({ data: taskFiles });

        const taskReviews = arr('taskReviews');
        if (taskReviews.length) await tx.taskReview.createMany({ data: taskReviews });

        const taskComments = arr('taskComments');
        if (taskComments.length) await tx.taskComment.createMany({ data: taskComments });

        const timeLogs = arr('timeLogs');
        if (timeLogs.length) await tx.timeLog.createMany({ data: timeLogs });

        const notifications = arr('notifications');
        if (notifications.length) await tx.notification.createMany({ data: notifications });

        const activityLogs = arr('activityLogs');
        if (activityLogs.length) await tx.activityLog.createMany({ data: activityLogs });
      },
      { timeout: 60_000 }
    );

    const counts: Record<string, number> = {
      users: arr('users').length,
      students: arr('students').length,
      staff: arr('staff').length,
      classes: arr('classes').length,
      courses: arr('courses').length,
      quizzes: arr('quizzes').length,
      workTasks: arr('workTasks').length,
    };

    this.logger.warn(`Database restored from backup by ${restoredBy}`);
    return { restoredAt: new Date().toISOString(), counts };
  }

  /**
   * Removes only the seeded demo records (*@taxbros.test except superadmin@taxbros.test,
   * demo classes, demo course, and demo quizzes). Keeps Super Admin, real user accounts,
   * Practice Labs, Departments, and Institute Settings intact.
   */
  async cleanupDemoData(actorEmail: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const demoUsers = await tx.user.findMany({
        where: {
          email: { endsWith: DEMO_DOMAIN },
          NOT: { email: KEEP_SUPERADMIN_EMAIL },
        },
        select: { id: true, studentProfile: { select: { id: true } }, staffProfile: { select: { id: true } } },
      });

      const demoUserIds = demoUsers.map((u) => u.id);
      const demoStudentIds = demoUsers
        .map((u) => u.studentProfile?.id)
        .filter((id): id is string => Boolean(id));
      const demoStaffIds = demoUsers
        .map((u) => u.staffProfile?.id)
        .filter((id): id is string => Boolean(id));

      // Clear work tasks linked to demo students/staff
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

      // Clear supervision links referencing demo staff before deleting staff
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

      // Delete demo quizzes, courses, classes
      const deletedQuizzes = await tx.quiz.deleteMany({
        where: { title: { in: DEMO_QUIZ_TITLES } },
      });
      const deletedCourses = await tx.course.deleteMany({
        where: { title: { in: DEMO_COURSE_TITLES } },
      });
      const deletedClasses = await tx.class.deleteMany({
        where: { name: { in: DEMO_CLASS_NAMES } },
      });

      // Delete demo users (cascades profiles, enrollments, attendance, attempts, notifications)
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

    this.logger.warn(`Demo data cleaned up by ${actorEmail}: ${JSON.stringify(result)}`);
    return result;
  }
}
