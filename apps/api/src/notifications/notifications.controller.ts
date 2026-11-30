import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser, type CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';

/** The signed-in user's notifications (the bell), plus an admin view of the email queue */
@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Roles(UserRole.STUDENT)
  list(
    @CurrentUser() user: CurrentUserPayload,
    @Query('unread') unread?: string,
    @Query('limit') limit?: string
  ) {
    return this.notifications.list(user.userId, unread === 'true', Number(limit) || 30);
  }

  @Get('unread-count')
  @Roles(UserRole.STUDENT)
  async unreadCount(@CurrentUser() user: CurrentUserPayload) {
    return { unread: await this.notifications.unreadCount(user.userId) };
  }

  @Patch(':id/read')
  @Roles(UserRole.STUDENT)
  markRead(@CurrentUser() user: CurrentUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.markRead(user.userId, id);
  }

  @Post('read-all')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  markAllRead(@CurrentUser() user: CurrentUserPayload) {
    return this.notifications.markAllRead(user.userId);
  }

  /** Email queue counts by status (PENDING / SENT / FAILED) */
  @Get('email-outbox')
  @Roles(UserRole.ADMINISTRATOR)
  outbox() {
    return this.notifications.outboxStats();
  }
}
