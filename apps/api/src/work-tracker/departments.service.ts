import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import type { TrackerUser } from './task-access';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto, UpdateDepartmentDto } from './dto';

/** Work tracker departments (GST, Income Tax, MCA, ...) and whether they need manager approval */
@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(includeInactive: boolean) {
    const rows = await this.prisma.department.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { name: 'asc' },
      include: { _count: { select: { tasks: true } } },
    });
    return rows.map(({ _count, ...d }) => ({ ...d, taskCount: _count.tasks }));
  }

  async create(actor: TrackerUser, dto: CreateDepartmentDto) {
    try {
      const created = await this.prisma.department.create({
        data: {
          name: dto.name.trim(),
          code: dto.code,
          description: dto.description?.trim() || null,
          managerApprovalRequired: dto.managerApprovalRequired ?? true,
        },
      });
      await this.log(
        actor,
        created.id,
        'DEPARTMENT_CREATED',
        `${created.name} (${created.code}) created, manager approval ${created.managerApprovalRequired ? 'required' : 'not required'}`
      );
      return created;
    } catch (err) {
      throw this.uniqueError(err);
    }
  }

  async update(actor: TrackerUser, id: string, dto: UpdateDepartmentDto) {
    const existing = await this.prisma.department.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Department not found');
    try {
      const updated = await this.prisma.department.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.description !== undefined && { description: dto.description.trim() || null }),
          ...(dto.managerApprovalRequired !== undefined && {
            managerApprovalRequired: dto.managerApprovalRequired,
          }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });
      const changes = [
        existing.name !== updated.name ? `name ${existing.name} → ${updated.name}` : null,
        existing.managerApprovalRequired !== updated.managerApprovalRequired
          ? `manager approval ${updated.managerApprovalRequired ? 'required' : 'not required'}`
          : null,
        existing.isActive !== updated.isActive
          ? updated.isActive
            ? 'activated'
            : 'deactivated'
          : null,
        (existing.description ?? '') !== (updated.description ?? '') ? 'description changed' : null,
      ].filter(Boolean);
      if (changes.length)
        await this.log(actor, id, 'DEPARTMENT_UPDATED', `${updated.name}: ${changes.join('; ')}`);
      return updated;
    } catch (err) {
      throw this.uniqueError(err);
    }
  }

  private log(actor: TrackerUser, entityId: string, action: string, details: string) {
    return this.prisma.activityLog.create({
      data: {
        actorUserId: actor.userId,
        actorRole: actor.role as UserRole,
        entity: 'DEPARTMENT',
        entityId,
        action,
        details,
      },
    });
  }

  private uniqueError(err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return new ConflictException('A department with this name or code already exists');
    }
    return err;
  }
}
