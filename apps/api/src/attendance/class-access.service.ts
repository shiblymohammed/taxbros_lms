import { isStaffLike } from '../auth/role-helpers';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ClassStatus, EnrollmentStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** The signed-in user as the JWT strategy provides it (only what this needs) */
export interface AttendanceUser {
  role: UserRole | string;
  staffId?: string | null;
}

/**
 * Who may take a class's attendance: administrators for every class, staff only for the classes
 * they teach (ClassTeacher). Used by the register, marking, QR check-in and student reports.
 */
@Injectable()
export class ClassAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Classes the user may take attendance for; null means every class (administrators). */
  async teachableClassIds(user: AttendanceUser): Promise<string[] | null> {
    if (!isStaffLike(user.role)) return null;
    if (!user.staffId) return [];
    const rows = await this.prisma.classTeacher.findMany({
      where: { staffId: user.staffId },
      select: { classId: true },
    });
    return rows.map((r) => r.classId);
  }

  /**
   * Classes whose attendance and reports the user may see; null means every class. Only staff
   * (role STAFF) are limited, to the classes they teach. Administrators and managers see all.
   */
  async viewableClassIds(user: AttendanceUser): Promise<string[] | null> {
    if (user.role !== UserRole.STAFF) return null;
    return this.teachableClassIds(user);
  }

  async assertCanView(user: AttendanceUser, classId: string): Promise<void> {
    const ids = await this.viewableClassIds(user);
    if (ids && !ids.includes(classId)) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_CLASS',
        message: 'You can see the classes you teach. Ask an administrator to assign you.',
      });
    }
  }

  async assertCanTeach(user: AttendanceUser, classId: string): Promise<void> {
    const ids = await this.teachableClassIds(user);
    if (ids && !ids.includes(classId)) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_CLASS',
        message:
          'Only the teachers of this class can take its attendance. Ask an administrator to assign you.',
      });
    }
  }

  async assertCanTeachRegister(user: AttendanceUser, registerId: string): Promise<void> {
    if (!isStaffLike(user.role)) return;
    const register = await this.prisma.studentAttendanceRegister.findUnique({
      where: { id: registerId },
      select: { classId: true },
    });
    if (!register) throw new NotFoundException(`Register with ID ${registerId} not found`);
    await this.assertCanTeach(user, register.classId);
  }

  /** Active classes for the Class Register picker: all of them for administrators, own classes for staff. */
  async registerClasses(user: AttendanceUser) {
    const ids = await this.teachableClassIds(user);
    return this.prisma.class.findMany({
      where: { status: ClassStatus.ACTIVE, ...(ids ? { id: { in: ids } } : {}) },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        _count: { select: { enrollments: { where: { status: EnrollmentStatus.ACTIVE } } } },
        teachers: { select: { staff: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
  }
}
