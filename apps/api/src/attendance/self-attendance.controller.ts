import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StaffPermissionType, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { SelfAttendanceService } from './self-attendance.service';
import { ClassAccessService } from './class-access.service';
import { LocationDto, StudentCheckInDto, StudentCheckOutDto } from './dto/self-check-in.dto';
import { normalizeIp, type Coordinates } from './self-check';

const coordsOf = (dto: LocationDto): Coordinates | null =>
  typeof dto?.latitude === 'number' && typeof dto?.longitude === 'number'
    ? { latitude: dto.latitude, longitude: dto.longitude }
    : null;

/** Client address as Express sees it (honours the "trust proxy" setting behind a host's proxy). */
const ipOf = (req: any): string => normalizeIp(req.ip ?? req.socket?.remoteAddress);

/**
 * Self attendance: staff check-in/out, the teacher's class check-in session, and student check-in.
 */
@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SelfAttendanceController {
  constructor(
    private readonly selfAttendance: SelfAttendanceService,
    private readonly classAccess: ClassAccessService
  ) {}

  /** The address the API sees for this device, so an administrator can add the institute network. */
  @Get('self/network')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "This device's network address, as the server sees it" })
  network(@Request() req: any) {
    return { ip: ipOf(req) };
  }

  // ---- Staff

  @Get('self/staff/today')
  @Roles(UserRole.STAFF)
  @ApiOperation({ summary: 'My attendance today and the check-in rules (staff)' })
  staffToday(@Request() req: any) {
    return this.selfAttendance.staffToday(req.user);
  }

  @Post('self/staff/check-in')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check in for today (staff, at the institute)' })
  staffCheckIn(@Request() req: any) {
    return this.selfAttendance.staffCheckIn(req.user);
  }

  @Post('self/staff/check-out')
  @Roles(UserRole.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check out for today (staff, at the institute)' })
  staffCheckOut(@Request() req: any) {
    return this.selfAttendance.staffCheckOut(req.user);
  }

  // ---- Teacher: class check-in session

  @Post('student/registers/:id/self-check-in/start')
  @Roles(UserRole.ADMINISTRATOR, UserRole.STAFF)
  @UseGuards(PermissionsGuard)
  @RequirePermission(StaffPermissionType.MARK_ATTENDANCE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Start student self check-in on today's register" })
  async startClassCheckIn(@Param('id') id: string, @Request() req: any) {
    await this.classAccess.assertCanTeachRegister(req.user, id);
    return this.selfAttendance.startClassCheckIn(id);
  }

  @Get('student/registers/:id/self-check-in')
  @Roles(UserRole.ADMINISTRATOR, UserRole.STAFF)
  @UseGuards(PermissionsGuard)
  @RequirePermission(StaffPermissionType.MARK_ATTENDANCE)
  @ApiOperation({ summary: 'Whether class check-in is open and how many students have checked in' })
  async classCheckInState(@Param('id') id: string, @Request() req: any) {
    await this.classAccess.assertCanTeachRegister(req.user, id);
    return this.selfAttendance.classCheckInState(id);
  }

  @Post('student/registers/:id/self-check-in/close')
  @Roles(UserRole.ADMINISTRATOR, UserRole.STAFF)
  @UseGuards(PermissionsGuard)
  @RequirePermission(StaffPermissionType.MARK_ATTENDANCE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close self check-in; students without a mark become Absent' })
  async closeClassCheckIn(@Param('id') id: string, @Request() req: any) {
    await this.classAccess.assertCanTeachRegister(req.user, id);
    return this.selfAttendance.closeClassCheckIn(id, req.user.userId);
  }

  // ---- Student

  @Get('self/student/today')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'My classes today and whether check-in is open (student)' })
  studentToday(@Request() req: any) {
    return this.selfAttendance.studentToday(req.user);
  }

  @Post('self/student/check-in')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check in to a class whose check-in is open (student)' })
  studentCheckIn(@Body() dto: StudentCheckInDto, @Request() req: any) {
    return this.selfAttendance.studentCheckIn(
      req.user,
      { registerId: dto.registerId },
      ipOf(req),
      coordsOf(dto)
    );
  }

  @Post('self/student/check-out')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Check out of today's class after checking in (student)" })
  studentCheckOut(@Body() dto: StudentCheckOutDto, @Request() req: any) {
    return this.selfAttendance.studentCheckOut(req.user, { registerId: dto.registerId });
  }
}
