import { Global, Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { BackupService } from './backup.service';

/** Global so attendance and dashboard code can read the institute timezone. */
@Global()
@Module({
  controllers: [SettingsController],
  providers: [SettingsService, BackupService],
  exports: [SettingsService],
})
export class SettingsModule {}
