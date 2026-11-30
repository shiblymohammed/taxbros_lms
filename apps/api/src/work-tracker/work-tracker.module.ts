import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { SettingsModule } from '../settings/settings.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TaskNotifierService } from './task-notifier.service';
import { WorkTrackerScheduler } from './work-tracker.scheduler';
import { WorkReportsService } from './reports/work-reports.service';
import { WorkReportsController } from './reports/work-reports.controller';
import { WorkTrackerController } from './work-tracker.controller';
import { DepartmentsService } from './departments.service';
import { SupervisionService } from './supervision.service';
import { WorkTasksService } from './work-tasks.service';
import { TaskFilesService } from './task-files.service';
import { TaskActivityService } from './task-activity.service';
import { FileStorageService } from './storage/file-storage.service';

/** Acharya work tracker ): departments, supervision, tasks, files, reviews and time tracking */
@Module({
  imports: [PrismaModule, AuthModule, SettingsModule, NotificationsModule],
  controllers: [WorkTrackerController, WorkReportsController],
  providers: [
    DepartmentsService,
    SupervisionService,
    WorkTasksService,
    TaskFilesService,
    TaskActivityService,
    FileStorageService,
    TaskNotifierService,
    WorkTrackerScheduler,
    WorkReportsService,
  ],
  exports: [WorkTasksService],
})
export class WorkTrackerModule {}
