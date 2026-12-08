import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { isAdmin, toPublicUser, type User } from '../users/user.entity.js';
import { AuthService } from './auth.service.js';
import {
  ForgotPasswordDto,
  GuestLinkDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
} from './dto/auth.dto.js';
import { CurrentUser, SessionGuard, SessionToken } from './session.guard.js';

const PER_MINUTE = 60_000;

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  @Throttle({ default: { limit: 5, ttl: PER_MINUTE } })
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: PER_MINUTE } })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logout(@SessionToken() token: string) {
    await this.auth.logout(token);
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: User) {
    if (!isAdmin(user.role)) return toPublicUser(user);
    // Staff: what the admin area should show them.
    return {
      ...toPublicUser(user),
      permissions: await this.auth.staffPermissions(user),
    };
  }

  @Post('forgot-password')
  @HttpCode(204)
  @Throttle({ default: { limit: 3, ttl: PER_MINUTE } })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: PER_MINUTE } })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
  }

  /** Opens an emailed link: adds the bookings and requests made as a guest. */
  @Post('link-guest-records')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: PER_MINUTE } })
  linkGuestRecords(@Body() dto: GuestLinkDto) {
    return this.auth.linkGuestRecordsWith(dto.token);
  }
}
