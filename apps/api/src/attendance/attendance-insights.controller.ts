import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiPropertyOptional,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AttendanceInsightsService, MAX_NOTIFY } from './attendance-insights.service';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class InsightRangeQueryDto {
  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'Start date (default: 30 days before the end)',
  })
  @IsOptional()
  @Matches(DAY, { message: 'from must look like 2026-11-01' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'End date (default: today)' })
  @IsOptional()
  @Matches(DAY, { message: 'to must look like 2026-11-30' })
  to?: string;
}

export class InsightSearchQueryDto extends InsightRangeQueryDto {
  @ApiPropertyOptional({ description: 'Name or admission / staff ID' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Only this class (students)' })
  @IsOptional()
  @IsUUID()
  classId?: string;
}

export class NotifyStudentsDto extends InsightRangeQueryDto {
  @ApiProperty({ type: [String], description: `Students to alert (at most ${MAX_NOTIFY})` })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_NOTIFY)
  @IsUUID('all', { each: true })
  studentIds: string[];
}

/**
 * Attendance over a date range, searchable: students (staff see the students they teach or
 * supervise; View reports / Manage students opens everyone) and staff (administrators only).
 */
@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance/insights')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceInsightsController {
  constructor(private readonly insights: AttendanceInsightsService) {}

  @Get('students')
  @Roles(UserRole.STAFF)
  @ApiOperation({ summary: 'Students with their attendance totals for a date range' })
  students(@Query() q: InsightSearchQueryDto, @Request() req: any) {
    return this.insights.students(req.user, q);
  }

  @Post('students/notify')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send students a low-attendance alert (in-app and email)' })
  notify(@Body() dto: NotifyStudentsDto, @Request() req: any) {
    return this.insights.notifyStudents(req.user, dto.studentIds, dto);
  }

  @Get('students/:id')
  @Roles(UserRole.STAFF)
  @ApiOperation({ summary: "One student's attendance, day by day" })
  student(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: InsightRangeQueryDto,
    @Request() req: any
  ) {
    return this.insights.studentHistory(req.user, id, q);
  }

  @Get('staff')
  @Roles(UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: 'Staff with their attendance totals for a date range (administrators)' })
  staff(@Query() q: InsightSearchQueryDto) {
    return this.insights.staff(q);
  }

  @Get('staff/:id')
  @Roles(UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: "One staff member's attendance, day by day (administrators)" })
  staffMember(@Param('id', ParseUUIDPipe) id: string, @Query() q: InsightRangeQueryDto) {
    return this.insights.staffHistory(id, q);
  }
}
