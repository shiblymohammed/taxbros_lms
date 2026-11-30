import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { SettingsModule } from '../settings/settings.module';
import { WorkTrackerController } from './work-tracker.controller';
import { DepartmentsService } from './departments.service';
import { SupervisionService } from './supervision.service';
import { WorkTasksService } from './work-tasks.service';

/** Acharya work tracker (Phase 1): departments, supervision, tasks and the review workflow */
@Module({
  imports: [PrismaModule, AuthModule, SettingsModule],
  controllers: [WorkTrackerController],
  providers: [DepartmentsService, SupervisionService, WorkTasksService],
  exports: [WorkTasksService],
})
export class WorkTrackerModule {}
