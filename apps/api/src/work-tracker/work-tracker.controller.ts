import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser, type CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { isAdminRole } from '../auth/role-helpers';
import { DepartmentsService } from './departments.service';
import { SupervisionService } from './supervision.service';
import { WorkTasksService } from './work-tasks.service';
import {
  AssignSupervisorDto,
  CreateDepartmentDto,
  CreateWorkTaskDto,
  ListWorkTasksQueryDto,
  ReassignReviewerDto,
  SupervisionStudentsQueryDto,
  TaskActionDto,
  UpdateDepartmentDto,
  UpdateProgressDto,
  UpdateStaffSupervisionDto,
} from './dto';

/**
 * Acharya work tracker: departments, supervision and the task workflow.
 *
 * Role levels (RolesGuard is hierarchical): SUPER_ADMIN > ADMINISTRATOR > MANAGER > STAFF > STUDENT.
 */
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkTrackerController {
  constructor(
    private readonly departments: DepartmentsService,
    private readonly supervision: SupervisionService,
    private readonly tasks: WorkTasksService,
  ) {}

  // ---------------------------------------------------------------- departments

  @Get('departments')
  @Roles(UserRole.STAFF)
  listDepartments(@CurrentUser() user: CurrentUserPayload, @Query('all') all?: string) {
    return this.departments.list(all === 'true' && isAdminRole(user.role));
  }

  @Post('departments')
  @Roles(UserRole.ADMINISTRATOR)
  createDepartment(@Body() dto: CreateDepartmentDto) {
    return this.departments.create(dto);
  }

  @Patch('departments/:id')
  @Roles(UserRole.ADMINISTRATOR)
  updateDepartment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDepartmentDto) {
    return this.departments.update(id, dto);
  }

  // ---------------------------------------------------------------- supervision

  @Get('supervision/supervisors')
  @Roles(UserRole.MANAGER)
  listSupervisors() {
    return this.supervision.listSupervisors();
  }

  @Get('supervision/students')
  @Roles(UserRole.MANAGER)
  listSupervisionStudents(@Query() q: SupervisionStudentsQueryDto) {
    return this.supervision.listStudents(q);
  }

  /** Students the signed-in staff member, manager or admin may assign work to */
  @Get('supervision/assignable-students')
  @Roles(UserRole.STAFF)
  assignableStudents(@CurrentUser() user: CurrentUserPayload, @Query('search') search?: string) {
    return this.supervision.assignableStudents(user, search);
  }

  @Put('supervision/students')
  @Roles(UserRole.MANAGER)
  assignSupervisor(@Body() dto: AssignSupervisorDto) {
    return this.supervision.assignSupervisor(dto);
  }

  @Patch('supervision/staff/:staffId')
  @Roles(UserRole.ADMINISTRATOR)
  updateStaffSupervision(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Body() dto: UpdateStaffSupervisionDto,
  ) {
    return this.supervision.updateStaff(staffId, dto);
  }

  // ---------------------------------------------------------------- tasks

  @Post('work-tasks')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.CREATED)
  createTask(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateWorkTaskDto) {
    return this.tasks.create(user, dto);
  }

  @Get('work-tasks')
  @Roles(UserRole.STUDENT)
  listTasks(@CurrentUser() user: CurrentUserPayload, @Query() q: ListWorkTasksQueryDto) {
    return this.tasks.list(user, q);
  }

  @Get('work-tasks/summary')
  @Roles(UserRole.STUDENT)
  summary(@CurrentUser() user: CurrentUserPayload) {
    return this.tasks.summary(user);
  }

  @Get('work-tasks/:id')
  @Roles(UserRole.STUDENT)
  getTask(@CurrentUser() user: CurrentUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.get(user, id);
  }

  @Post('work-tasks/:id/actions')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  act(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TaskActionDto,
  ) {
    return this.tasks.act(user, id, dto);
  }

  @Patch('work-tasks/:id/progress')
  @Roles(UserRole.STUDENT)
  updateProgress(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProgressDto,
  ) {
    return this.tasks.updateProgress(user, id, dto);
  }

  @Patch('work-tasks/:id/reviewer')
  @Roles(UserRole.MANAGER)
  reassign(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReassignReviewerDto,
  ) {
    return this.tasks.reassignReviewer(user, id, dto.reviewerStaffId);
  }
}
