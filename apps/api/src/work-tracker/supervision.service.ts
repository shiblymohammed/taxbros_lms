import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { isAdminRole } from '../auth/role-helpers';
import { CLOSED_STATUSES } from './task-workflow';
import type { TrackerUser } from './task-access';
import { AssignSupervisorDto, SupervisionStudentsQueryDto, UpdateStaffSupervisionDto } from './dto';

const name = (p: { firstName: string; lastName: string } | null | undefined) =>
  p ? `${p.firstName} ${p.lastName}`.trim() : null;

/**
 * Who supervises whom: each student has one primary supervisor (a staff member or manager), and
 * each staff member reports to one manager. Administrators and managers assign students;
 * only administrators set reporting lines and limits.
 */
@Injectable()
export class SupervisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService
  ) {}

  async defaultLimit(): Promise<number> {
    const v = Number(await this.settings.get('maxStudentsPerStaff'));
    return Number.isFinite(v) && v > 0 ? v : 15;
  }

  /** Staff and managers with their reporting line and caseload */
  async listSupervisors() {
    const [rows, fallback] = await Promise.all([
      this.prisma.staff.findMany({
        where: {
          user: {
            role: { in: [UserRole.STAFF, UserRole.MANAGER] },
            status: { not: UserStatus.INACTIVE },
          },
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        select: {
          id: true,
          staffId: true,
          firstName: true,
          lastName: true,
          designation: true,
          department: true,
          managerId: true,
          maxStudents: true,
          user: { select: { role: true, email: true } },
          manager: { select: { firstName: true, lastName: true } },
          _count: { select: { supervisedStudents: true } },
        },
      }),
      this.defaultLimit(),
    ]);
    return rows.map((s) => ({
      id: s.id,
      staffCode: s.staffId,
      name: name(s),
      email: s.user.email,
      role: s.user.role,
      designation: s.designation,
      department: s.department,
      managerId: s.managerId,
      managerName: name(s.manager),
      maxStudents: s.maxStudents,
      limit: s.maxStudents ?? fallback,
      supervisedCount: s._count.supervisedStudents,
    }));
  }

  /** Students with their supervisor, for the assignment screen */
  async listStudents(q: SupervisionStudentsQueryDto) {
    const where: Prisma.StudentWhereInput = {
      user: { status: { not: UserStatus.INACTIVE } },
      ...(q.supervisorId && { primarySupervisorId: q.supervisorId }),
      ...(q.unassigned === 'true' && { primarySupervisorId: null }),
      ...(q.search?.trim() && {
        OR: [
          { firstName: { contains: q.search.trim(), mode: 'insensitive' } },
          { lastName: { contains: q.search.trim(), mode: 'insensitive' } },
          { admissionId: { contains: q.search.trim(), mode: 'insensitive' } },
        ],
      }),
    };
    const rows = await this.prisma.student.findMany({
      where,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 500,
      select: {
        id: true,
        admissionId: true,
        firstName: true,
        lastName: true,
        primarySupervisorId: true,
        primarySupervisor: { select: { firstName: true, lastName: true } },
      },
    });
    return rows.map((s) => ({
      id: s.id,
      admissionId: s.admissionId,
      name: name(s),
      supervisorId: s.primarySupervisorId,
      supervisorName: name(s.primarySupervisor),
    }));
  }

  /** Students the user may assign work to (staff: supervised & newly added unassigned students; managers: team & unassigned; admins: everyone) */
  async assignableStudents(user: TrackerUser, search?: string) {
    if (isAdminRole(user.role)) return this.listStudents({ search });
    if (user.role === UserRole.STAFF) {
      const trimmed = search?.trim();
      const rows = await this.prisma.student.findMany({
        where: {
          user: { status: { not: UserStatus.INACTIVE } },
          OR: [
            { primarySupervisorId: user.staffId ?? '00000000-0000-0000-0000-000000000000' },
            { primarySupervisorId: null },
          ],
          ...(trimmed && {
            AND: [
              {
                OR: [
                  { firstName: { contains: trimmed, mode: 'insensitive' } },
                  { lastName: { contains: trimmed, mode: 'insensitive' } },
                  { admissionId: { contains: trimmed, mode: 'insensitive' } },
                ],
              },
            ],
          }),
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        take: 500,
        select: {
          id: true,
          admissionId: true,
          firstName: true,
          lastName: true,
          primarySupervisorId: true,
          primarySupervisor: { select: { firstName: true, lastName: true } },
        },
      });
      return rows.map((s) => ({
        id: s.id,
        admissionId: s.admissionId,
        name: name(s),
        supervisorId: s.primarySupervisorId,
        supervisorName: name(s.primarySupervisor),
      }));
    }
    if (user.role !== UserRole.MANAGER) return [];
    const team = await this.teamStaffIds(user);
    const trimmed = search?.trim();
    const rows = await this.prisma.student.findMany({
      where: {
        user: { status: { not: UserStatus.INACTIVE } },
        OR: [{ primarySupervisorId: { in: team ?? [] } }, { primarySupervisorId: null }],
        ...(trimmed && {
          AND: [
            {
              OR: [
                { firstName: { contains: trimmed, mode: 'insensitive' } },
                { lastName: { contains: trimmed, mode: 'insensitive' } },
                { admissionId: { contains: trimmed, mode: 'insensitive' } },
              ],
            },
          ],
        }),
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 500,
      select: {
        id: true,
        admissionId: true,
        firstName: true,
        lastName: true,
        primarySupervisorId: true,
        primarySupervisor: { select: { firstName: true, lastName: true } },
      },
    });
    return rows.map((s) => ({
      id: s.id,
      admissionId: s.admissionId,
      name: name(s),
      supervisorId: s.primarySupervisorId,
      supervisorName: name(s.primarySupervisor),
    }));
  }

  /** Staff members the user may assign work to (managers: their team & unassigned staff; admins: all staff/managers) */
  async assignableStaff(user: TrackerUser, search?: string) {
    if (!isAdminRole(user.role) && user.role !== UserRole.MANAGER) return [];
    const trimmed = search?.trim();
    const where: Prisma.StaffWhereInput = {
      user: {
        role: isAdminRole(user.role) ? { in: [UserRole.STAFF, UserRole.MANAGER] } : UserRole.STAFF,
        status: { not: UserStatus.INACTIVE },
      },
      ...(user.role === UserRole.MANAGER && {
        OR: [{ managerId: user.staffId ?? '__none__' }, { managerId: null }],
      }),
      ...(trimmed && {
        AND: [
          {
            OR: [
              { firstName: { contains: trimmed, mode: 'insensitive' } },
              { lastName: { contains: trimmed, mode: 'insensitive' } },
              { staffId: { contains: trimmed, mode: 'insensitive' } },
              { designation: { contains: trimmed, mode: 'insensitive' } },
            ],
          },
        ],
      }),
    };
    const rows = await this.prisma.staff.findMany({
      where,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 500,
      select: {
        id: true,
        staffId: true,
        firstName: true,
        lastName: true,
        designation: true,
        department: true,
        managerId: true,
        manager: { select: { firstName: true, lastName: true } },
        user: { select: { role: true } },
      },
    });
    return rows.map((s) => ({
      id: s.id,
      staffCode: s.staffId,
      name: name(s),
      designation: s.designation,
      department: s.department,
      role: s.user.role,
      managerId: s.managerId,
      managerName: name(s.manager),
    }));
  }

  async assignSupervisor(actor: TrackerUser, dto: AssignSupervisorDto) {
    const studentIds = [...new Set(dto.studentIds)];
    const found = await this.prisma.student.count({ where: { id: { in: studentIds } } });
    if (found !== studentIds.length)
      throw new NotFoundException('One or more students were not found');

    let supervisor: { id: string; managerId: string | null } | null = null;
    if (dto.supervisorStaffId) {
      const s = await this.prisma.staff.findUnique({
        where: { id: dto.supervisorStaffId },
        select: { id: true, managerId: true, maxStudents: true, user: { select: { role: true } } },
      });
      if (!s || (s.user.role !== UserRole.STAFF && s.user.role !== UserRole.MANAGER)) {
        throw new BadRequestException('Pick a staff member or manager as the supervisor');
      }
      const limit = s.maxStudents ?? (await this.defaultLimit());
      const already = await this.prisma.student.count({ where: { primarySupervisorId: s.id } });
      const adding = await this.prisma.student.count({
        where: { id: { in: studentIds }, NOT: { primarySupervisorId: s.id } },
      });
      if (already + adding > limit) {
        throw new BadRequestException(
          `This supervisor can take ${Math.max(limit - already, 0)} more student(s) (limit ${limit}). Raise their limit or pick someone else.`
        );
      }
      supervisor = { id: s.id, managerId: s.managerId };
    }

    const before = await this.prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        primarySupervisor: { select: { firstName: true, lastName: true } },
      },
    });
    const newName = supervisor
      ? name(
          await this.prisma.staff.findUnique({
            where: { id: supervisor.id },
            select: { firstName: true, lastName: true },
          })
        )
      : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.student.updateMany({
        where: { id: { in: studentIds } },
        data: { primarySupervisorId: supervisor?.id ?? null },
      });
      let moved = 0;
      if (dto.moveOpenTasks && supervisor) {
        const res = await tx.workTask.updateMany({
          where: { studentId: { in: studentIds }, status: { notIn: CLOSED_STATUSES } },
          data: {
            reviewerStaffId: supervisor.id,
            managerStaffId: supervisor.managerId,
            escalatedAt: null,
          },
        });
        moved = res.count;
      }
      await tx.activityLog.createMany({
        data: before.map((s) => ({
          actorUserId: actor.userId,
          actorRole: actor.role as UserRole,
          entity: 'STUDENT',
          entityId: s.id,
          action: 'SUPERVISOR_CHANGED',
          details: `${name(s)}: supervisor ${name(s.primarySupervisor) ?? 'none'} → ${newName ?? 'none'}${
            moved ? ' (open tasks moved)' : ''
          }`,
        })),
      });
    });
    return { updated: studentIds.length };
  }

  /** Recent supervision and department changes, newest first */
  async history(limit = 50) {
    const rows = await this.prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.actorUserId))] } },
      select: {
        id: true,
        email: true,
        staffProfile: { select: { firstName: true, lastName: true } },
      },
    });
    const names = new Map(users.map((u) => [u.id, name(u.staffProfile) ?? u.email]));
    return rows.map((r) => ({ ...r, actorName: names.get(r.actorUserId) ?? null }));
  }

  /**
   * The staff a manager answers for: themselves, staff who report to them, and staff with no
   * manager on record (so nobody falls through the cracks). Null means everyone (administrators).
   */
  async teamStaffIds(user: TrackerUser): Promise<string[] | null> {
    if (isAdminRole(user.role)) return null;
    if (user.role !== UserRole.MANAGER) return user.staffId ? [user.staffId] : [];
    const me = user.staffId ?? '__none__';
    const rows = await this.prisma.staff.findMany({
      where: {
        OR: [{ id: me }, { managerId: me }, { managerId: null, user: { role: UserRole.STAFF } }],
      },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async updateStaff(actor: TrackerUser, staffId: string, dto: UpdateStaffSupervisionDto) {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      include: { manager: { select: { firstName: true, lastName: true } } },
    });
    if (!staff) throw new NotFoundException('Staff member not found');

    if (dto.managerId) {
      if (dto.managerId === staffId)
        throw new BadRequestException("Someone can't be their own manager");
      const mgr = await this.prisma.staff.findUnique({
        where: { id: dto.managerId },
        select: { user: { select: { role: true } } },
      });
      if (!mgr || mgr.user.role !== UserRole.MANAGER) {
        throw new BadRequestException('The reporting manager must have the Manager role');
      }
    }

    const changes: string[] = [];
    if (dto.managerId !== undefined && dto.managerId !== staff.managerId) {
      const next = dto.managerId
        ? name(
            await this.prisma.staff.findUnique({
              where: { id: dto.managerId },
              select: { firstName: true, lastName: true },
            })
          )
        : null;
      changes.push(`reports to ${name(staff.manager) ?? 'nobody'} → ${next ?? 'nobody'}`);
    }
    if (dto.maxStudents !== undefined && dto.maxStudents !== staff.maxStudents) {
      changes.push(
        `student limit ${staff.maxStudents ?? 'default'} → ${dto.maxStudents ?? 'default'}`
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.staff.update({
        where: { id: staffId },
        data: {
          ...(dto.managerId !== undefined && { managerId: dto.managerId }),
          ...(dto.maxStudents !== undefined && { maxStudents: dto.maxStudents }),
        },
        select: { id: true, managerId: true, maxStudents: true },
      });
      if (changes.length) {
        await tx.activityLog.create({
          data: {
            actorUserId: actor.userId,
            actorRole: actor.role as UserRole,
            entity: 'STAFF',
            entityId: staffId,
            action: 'STAFF_SUPERVISION_CHANGED',
            details: `${name(staff)}: ${changes.join('; ')}`,
          },
        });
      }
      return updated;
    });
  }

  /** Whether the user may assign work to this student */
  async canAssignTo(user: TrackerUser, studentId: string): Promise<boolean> {
    if (isAdminRole(user.role)) return true;
    if (user.role === UserRole.STAFF) {
      if (!user.staffId) return false;
      const s = await this.prisma.student.findUnique({
        where: { id: studentId },
        select: { primarySupervisorId: true },
      });
      if (!s) return false;
      return s.primarySupervisorId === null || s.primarySupervisorId === user.staffId;
    }
    if (user.role !== UserRole.MANAGER) return false;
    const team = await this.teamStaffIds(user);
    const s = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { primarySupervisorId: true },
    });
    if (!s) return false;
    return s.primarySupervisorId === null || (team ?? []).includes(s.primarySupervisorId);
  }

  /** Whether the user may assign work directly to this staff member (only managers and admins) */
  async canAssignToStaff(user: TrackerUser, staffId: string): Promise<boolean> {
    if (isAdminRole(user.role)) return true;
    if (user.role !== UserRole.MANAGER) return false;
    const s = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: { managerId: true, user: { select: { role: true } } },
    });
    if (!s || s.user.role !== UserRole.STAFF) return false;
    return s.managerId === null || s.managerId === user.staffId;
  }
}
