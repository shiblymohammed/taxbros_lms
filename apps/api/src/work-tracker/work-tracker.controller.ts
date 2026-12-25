import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser, type CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { isAdminRole } from '../auth/role-helpers';
import { DepartmentsService } from './departments.service';
import { SupervisionService } from './supervision.service';
import { WorkTasksService } from './work-tasks.service';
import { MAX_TASK_FILE_BYTES, TaskFilesService } from './task-files.service';
import { TaskActivityService } from './task-activity.service';
import { WorkTrackerScheduler } from './work-tracker.scheduler';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AddCommentDto,
  AssignSupervisorDto,
  CreateBulkWorkTasksDto,
  CreateDepartmentDto,
  CreateWorkTaskDto,
  ListWorkTasksQueryDto,
  ReassignReviewerDto,
  SupervisionStudentsQueryDto,
  TaskActionDto,
  UpdateDepartmentDto,
  UpdateProgressDto,
  UpdateStaffSupervisionDto,
  UploadTaskFileDto,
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
    private readonly files: TaskFilesService,
    private readonly activity: TaskActivityService,
    private readonly scheduler: WorkTrackerScheduler,
    private readonly notifications: NotificationsService
  ) {}

  /** Run the reminder / overdue / escalation jobs and send queued emails now (they also run on their own) */
  @Post('work-tracker/run-jobs')
  @Roles(UserRole.ADMINISTRATOR)
  @HttpCode(HttpStatus.OK)
  async runJobs() {
    const jobs = await this.scheduler.run();
    const emails = await this.notifications.flushOutbox(100);
    return { ...jobs, emails };
  }

  // ---------------------------------------------------------------- departments

  @Get('departments')
  @Roles(UserRole.STAFF)
  listDepartments(@CurrentUser() user: CurrentUserPayload, @Query('all') all?: string) {
    return this.departments.list(all === 'true' && isAdminRole(user.role));
  }

  @Post('departments')
  @Roles(UserRole.ADMINISTRATOR)
  createDepartment(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateDepartmentDto) {
    return this.departments.create(user, dto);
  }

  @Patch('departments/:id')
  @Roles(UserRole.ADMINISTRATOR)
  updateDepartment(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto
  ) {
    return this.departments.update(user, id, dto);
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

  /** Staff members the signed-in manager or admin may assign work to */
  @Get('supervision/assignable-staff')
  @Roles(UserRole.MANAGER)
  assignableStaff(@CurrentUser() user: CurrentUserPayload, @Query('search') search?: string) {
    return this.supervision.assignableStaff(user, search);
  }

  @Put('supervision/students')
  @Roles(UserRole.MANAGER)
  assignSupervisor(@CurrentUser() user: CurrentUserPayload, @Body() dto: AssignSupervisorDto) {
    return this.supervision.assignSupervisor(user, dto);
  }

  /** Who changed supervision, reporting lines, limits or departments, and when */
  @Get('supervision/history')
  @Roles(UserRole.MANAGER)
  supervisionHistory(@Query('limit') limit?: string) {
    return this.supervision.history(Number(limit) || 50);
  }

  @Patch('supervision/staff/:staffId')
  @Roles(UserRole.ADMINISTRATOR)
  updateStaffSupervision(
    @CurrentUser() user: CurrentUserPayload,
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Body() dto: UpdateStaffSupervisionDto
  ) {
    return this.supervision.updateStaff(user, staffId, dto);
  }

  // ---------------------------------------------------------------- tasks

  @Post('work-tasks')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.CREATED)
  createTask(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateWorkTaskDto) {
    return this.tasks.create(user, dto);
  }

  @Post('work-tasks/bulk')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.CREATED)
  createBulkTasks(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateBulkWorkTasksDto) {
    return this.tasks.createBulk(user, dto);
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

  /** Per-student counts for supervisors and managers */
  @Get('work-tasks/students-overview')
  @Roles(UserRole.STAFF)
  studentsOverview(@CurrentUser() user: CurrentUserPayload) {
    return this.tasks.studentsOverview(user);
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
    @Body() dto: TaskActionDto
  ) {
    return this.tasks.act(user, id, dto);
  }

  @Patch('work-tasks/:id/progress')
  @Roles(UserRole.STUDENT)
  updateProgress(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProgressDto
  ) {
    return this.tasks.updateProgress(user, id, dto);
  }

  @Patch('work-tasks/:id/reviewer')
  @Roles(UserRole.MANAGER)
  reassign(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReassignReviewerDto
  ) {
    return this.tasks.reassignReviewer(user, id, dto.reviewerStaffId);
  }

  // ---------------------------------------------------------------- files

  @Post('work-tasks/:id/files')
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_TASK_FILE_BYTES, files: 1 } }))
  uploadFile(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UploadTaskFileDto,
    @UploadedFile() file?: Express.Multer.File
  ) {
    return this.files.upload(user, id, dto.kind, file);
  }

  /** Authenticated download: files are never public */
  @Get('work-tasks/:id/files/:fileId')
  @Roles(UserRole.STUDENT)
  async downloadFile(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const f = await this.files.download(user, id, fileId);
    // Plain-ASCII fallback name for old clients; filename* carries the real (UTF-8) name
    const ascii = f.fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
    res.set({
      'Content-Type': f.mimeType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.fileName)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
      ...(f.size ? { 'Content-Length': String(f.size) } : {}),
    });
    return new StreamableFile(f.stream);
  }

  @Delete('work-tasks/:id/files/:fileId')
  @Roles(UserRole.STUDENT)
  removeFile(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string
  ) {
    return this.files.remove(user, id, fileId);
  }

  // ---------------------------------------------------------------- comments & time

  @Post('work-tasks/:id/comments')
  @Roles(UserRole.STUDENT)
  async addComment(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddCommentDto
  ) {
    await this.activity.addComment(user, id, dto.body);
    return this.tasks.get(user, id);
  }

  @Post('work-tasks/:id/timer/start')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  async startTimer(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    await this.activity.startTimer(user, id);
    return this.tasks.get(user, id);
  }

  @Post('work-tasks/:id/timer/stop')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  async stopTimer(@CurrentUser() user: CurrentUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    await this.activity.stopTimer(user, id);
    return this.tasks.get(user, id);
  }
}
