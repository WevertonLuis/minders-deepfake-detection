import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SubscriptionsService } from './subscriptions.service';

@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('me')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.status(user.id);
  }

  @Post('trial')
  @HttpCode(201)
  startTrial(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.startTrial(user.id);
  }

  @Post('cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.cancel(user.id);
  }
}
