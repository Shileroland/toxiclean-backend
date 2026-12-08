import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/booking.entity.js';
import { QuoteRequest } from '../quote-requests/quote-request.entity.js';
import { Role } from '../staff/role.entity.js';
import { User } from '../users/user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GuestLinkToken } from './guest-link-token.entity.js';
import { PasswordResetToken } from './password-reset-token.entity.js';
import { Session } from './session.entity.js';
import {
  AdminGuard,
  OptionalSessionGuard,
  SessionGuard,
} from './session.guard.js';
import { SuperAdminSeeder } from './super-admin.seeder.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Role,
      Session,
      PasswordResetToken,
      GuestLinkToken,
      Booking,
      QuoteRequest,
    ]),
    // Defaults; auth routes set their own limits with @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionGuard,
    OptionalSessionGuard,
    AdminGuard,
    SuperAdminSeeder,
  ],
  exports: [AuthService, SessionGuard, OptionalSessionGuard, AdminGuard],
})
export class AuthModule {}
