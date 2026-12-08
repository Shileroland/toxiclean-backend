import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Session } from '../auth/session.entity.js';
import { User } from '../users/user.entity.js';
import { Role } from './role.entity.js';
import {
  AdminRolesController,
  AdminStaffController,
} from './staff.controller.js';
import { StaffService } from './staff.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role, Session]), AuthModule],
  controllers: [AdminStaffController, AdminRolesController],
  providers: [StaffService],
})
export class StaffModule {}
