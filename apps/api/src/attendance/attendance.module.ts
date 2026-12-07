import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceCalculationService } from './attendance-calculation.service';
import { AttendanceController } from './attendance.controller';
import { SelfAttendanceController } from './self-attendance.controller';
import { SelfAttendanceService } from './self-attendance.service';
import { ClassAccessService } from './class-access.service';
import { AttendanceTrackerService } from './attendance-tracker.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceInsightsController } from './attendance-insights.controller';
import { AttendanceInsightsService } from './attendance-insights.service';

/**
 * Attendance Module
 *
 * Provides attendance marking, retrieval, and monthly calculation functionality
 */
@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [AttendanceController, SelfAttendanceController, AttendanceInsightsController],
  providers: [
    AttendanceService,
    AttendanceCalculationService,
    SelfAttendanceService,
    ClassAccessService,
    AttendanceTrackerService,
    AttendanceInsightsService,
  ],
  exports: [AttendanceService, AttendanceCalculationService],
})
export class AttendanceModule {}
