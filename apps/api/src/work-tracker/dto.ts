import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { TaskFileKind, TaskPriority, TaskStatus } from '@prisma/client';
import { TASK_ACTIONS, type TaskAction } from './task-workflow';

// ---------------------------------------------------------------- Departments

export class CreateDepartmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsString()
  @Matches(/^[A-Z0-9]{2,10}$/, { message: 'Code must be 2-10 capital letters or digits' })
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  managerApprovalRequired?: boolean;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  managerApprovalRequired?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ---------------------------------------------------------------- Supervision

export class AssignSupervisorDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  studentIds: string[];

  /** null removes the supervisor */
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  supervisorStaffId: string | null;

  /** Also move the students' open tasks to the new supervisor */
  @IsOptional()
  @IsBoolean()
  moveOpenTasks?: boolean;
}

export class UpdateStaffSupervisionDto {
  /** The manager this staff member reports to (a Staff id of a MANAGER user); null removes it */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  managerId?: string | null;

  /** Own limit on supervised students; null uses the institute default */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(500)
  maxStudents?: number | null;
}

export class SupervisionStudentsQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsUUID()
  supervisorId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  unassigned?: string;
}

// ---------------------------------------------------------------- Tasks

export class CreateWorkTaskDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  instructions: string;

  @IsUUID()
  departmentId: string;

  @IsOptional()
  @IsUUID()
  studentId?: string;

  /** Assign the task directly to a staff member instead of a student */
  @IsOptional()
  @IsUUID()
  assigneeStaffId?: string;

  @IsDateString()
  dueAt: string;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  /** Managers and administrators may pick the reviewer; staff always review their own assignments */
  @IsOptional()
  @IsUUID()
  reviewerStaffId?: string;
}

export class CreateBulkWorkTasksDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  instructions: string;

  @IsUUID()
  departmentId: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  studentIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  staffIds?: string[];

  @IsDateString()
  dueAt: string;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsUUID()
  reviewerStaffId?: string;
}

export class MistakeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsIn(['MINOR', 'MAJOR'])
  severity: 'MINOR' | 'MAJOR';
}

export class TaskActionDto {
  @IsIn(TASK_ACTIONS as unknown as string[])
  action: TaskAction;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  note?: string;

  /** Reviewer and manager decisions: the individual mistakes found */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MistakeDto)
  mistakes?: MistakeDto[];

  /** Reviewer and manager decisions: quality of the work, 1 (poor) to 5 (excellent) */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  qualityScore?: number;

  /** Minutes spent on this review, when not timed in the app */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  reviewMinutes?: number;
}

export class AddCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  body: string;
}

export class UploadTaskFileDto {
  @IsEnum(TaskFileKind)
  kind: TaskFileKind;
}

export class UpdateProgressDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercent: number;
}

export class ReassignReviewerDto {
  @IsUUID()
  reviewerStaffId: string;
}

export const TASK_VIEWS = ['all', 'review', 'approvals', 'mine'] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

export class ListWorkTasksQueryDto {
  /** review: my review queue (staff) · approvals: awaiting manager approval · mine: assigned to me · all: everything I can see */
  @IsOptional()
  @IsIn(TASK_VIEWS as unknown as string[])
  view?: TaskView;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  studentId?: string;

  @IsOptional()
  @IsIn(['true'])
  overdue?: string;

  @IsOptional()
  @IsIn(['true'])
  open?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
