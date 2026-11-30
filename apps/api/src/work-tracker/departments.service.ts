import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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

  async create(dto: CreateDepartmentDto) {
    try {
      return await this.prisma.department.create({
        data: {
          name: dto.name.trim(),
          code: dto.code,
          description: dto.description?.trim() || null,
          managerApprovalRequired: dto.managerApprovalRequired ?? true,
        },
      });
    } catch (err) {
      throw this.uniqueError(err);
    }
  }

  async update(id: string, dto: UpdateDepartmentDto) {
    const existing = await this.prisma.department.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Department not found');
    try {
      return await this.prisma.department.update({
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
    } catch (err) {
      throw this.uniqueError(err);
    }
  }

  private uniqueError(err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return new ConflictException('A department with this name or code already exists');
    }
    return err;
  }
}
