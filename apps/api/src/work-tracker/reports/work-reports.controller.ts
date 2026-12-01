import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { IsBoolean, IsOptional, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, type CurrentUserPayload } from '../../auth/decorators/current-user.decorator';
import { WorkReportsService } from './work-reports.service';

class ReportQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}

class SendDailyDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;

  /** Send again even if today's report already went out */
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

/** Performance reports (staff: own students and reviews; managers: their team; admins: all) */
@Controller('work-reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkReportsController {
  constructor(private readonly reports: WorkReportsService) {}

  /** Students get their own performance; staff, managers and admins their scope */
  @Get()
  @Roles(UserRole.STUDENT)
  report(@CurrentUser() user: CurrentUserPayload, @Query() q: ReportQueryDto) {
    return this.reports.report(user, q);
  }

  /** Send the daily report now (it also goes out on its own at the configured time) */
  @Post('daily/send')
  @Roles(UserRole.ADMINISTRATOR)
  @HttpCode(HttpStatus.OK)
  async sendDaily(@Body() dto: SendDailyDto) {
    const sent = await this.reports.sendDaily(dto.date, dto.force ?? false);
    return {
      sent,
      message: sent ? 'Daily report sent' : 'Already sent for that day (use force to resend)',
    };
  }
}
