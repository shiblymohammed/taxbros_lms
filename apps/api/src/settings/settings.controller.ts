import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { isAdminRole } from '../auth/role-helpers';
import { SettingsService } from './settings.service';
import { BackupService } from './backup.service';
import { UpdateSettingDto } from './dto/update-setting.dto';

/**
 * Institute settings (R6) + Super Admin database backup, restore & demo cleanup.
 */
@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly backup: BackupService
  ) {}

  @Get()
  findAll(@Request() req: any) {
    return this.settings.findAll({ publicOnly: !isAdminRole(req.user?.role) });
  }

  /** Super Admin only: download full JSON database snapshot */
  @Get('backup')
  @Roles(UserRole.SUPER_ADMIN)
  async downloadBackup(@Request() req: any, @Res() res: Response) {
    const snapshot = await this.backup.createBackup(req.user?.email || req.user?.userId || 'superadmin');
    const stamp = snapshot.exportedAt.slice(0, 16).replace(/[:T]/g, '-');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="taxbros-backup-${stamp}.json"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(JSON.stringify(snapshot, null, 2));
  }

  /** Super Admin only: atomically restore database from a previously exported JSON backup */
  @Post('restore')
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  restoreBackup(@Body() payload: any, @Request() req: any) {
    return this.backup.restoreBackup(payload, req.user?.email || req.user?.userId || 'superadmin');
  }

  /** Super Admin only: clean up seeded demo accounts, classes, courses and quizzes */
  @Post('cleanup-demo')
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  cleanupDemoData(@Request() req: any) {
    return this.backup.cleanupDemoData(req.user?.email || req.user?.userId || 'superadmin');
  }

  @Patch(':key')
  @Roles(UserRole.ADMINISTRATOR)
  update(@Param('key') key: string, @Body() dto: UpdateSettingDto, @Request() req: any) {
    return this.settings.update(key, dto.value, req.user.userId);
  }
}
