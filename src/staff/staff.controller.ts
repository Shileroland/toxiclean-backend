import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import { AdminGuard, CurrentUser } from '../auth/session.guard.js';
import type { User } from '../users/user.entity.js';
import { PERMISSION_MODULES } from './permissions.js';
import { RoleDto, StaffActiveDto, StaffDto } from './staff.dto.js';
import {
  type Actor,
  STAFF_STATUSES,
  StaffService,
  type StaffStatus,
} from './staff.service.js';

const pageParam = (page?: string) =>
  Math.max(1, Math.min(10_000, Number.parseInt(page ?? '1', 10) || 1));

const listParam = (v?: string) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

const UUID = /^[0-9a-f-]{36}$/i;

abstract class StaffBase {
  constructor(
    protected readonly staff: StaffService,
    private readonly auth: AuthService,
  ) {}

  protected async actor(user: User): Promise<Actor> {
    return { user, permissions: await this.auth.staffPermissions(user) };
  }
}

/** Users tab of Users & Roles. */
@Controller('admin/staff')
@UseGuards(AdminGuard)
export class AdminStaffController extends StaffBase {
  constructor(staff: StaffService, auth: AuthService) {
    super(staff, auth);
  }

  /** ?q=…&role=<id>,<id>&country=NG,BJ&status=active,pending,inactive&branch=…&page=1 */
  @Get()
  list(
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('country') country?: string,
    @Query('status') status?: string,
    @Query('branch') branch?: string,
    @Query('page') page?: string,
  ) {
    return this.staff.page({
      q: q?.trim().slice(0, 100) || undefined,
      roleIds: listParam(role).filter((id) => UUID.test(id)),
      countries: listParam(country).filter((c) => c === 'NG' || c === 'BJ'),
      statuses: listParam(status).filter((s): s is StaffStatus =>
        (STAFF_STATUSES as readonly string[]).includes(s),
      ),
      branch: branch?.trim().slice(0, 100) || undefined,
      page: pageParam(page),
    });
  }

  /** Roles and branches for the form and filters. */
  @Get('options')
  options() {
    return this.staff.roleOptions();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.staff.get(id);
  }

  @Post()
  async create(@Body() dto: StaffDto, @CurrentUser() user: User) {
    return this.staff.create(dto, await this.actor(user));
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StaffDto,
    @CurrentUser() user: User,
  ) {
    return this.staff.update(id, dto, await this.actor(user));
  }

  @Patch(':id/active')
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StaffActiveDto,
    @CurrentUser() user: User,
  ) {
    return this.staff.setActive(id, dto.active, await this.actor(user));
  }

  @Post(':id/invite')
  @HttpCode(204)
  async invite(@Param('id', ParseUUIDPipe) id: string) {
    await this.staff.resendInvite(id);
  }
}

/** Roles & Permissions tab. */
@Controller('admin/roles')
@UseGuards(AdminGuard)
export class AdminRolesController extends StaffBase {
  constructor(staff: StaffService, auth: AuthService) {
    super(staff, auth);
  }

  /** ?q=…&module=invoices,content&page=1 */
  @Get()
  list(
    @Query('q') q?: string,
    @Query('module') module?: string,
    @Query('page') page?: string,
  ) {
    const known = new Set(PERMISSION_MODULES.map((m) => m.key as string));
    return this.staff.rolePage(
      q?.trim().slice(0, 100) || undefined,
      listParam(module).filter((m) => known.has(m)),
      pageParam(page),
    );
  }

  /** Every module and action a role can be given. */
  @Get('permissions')
  permissions() {
    return this.staff.catalogue();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.staff.getRole(id);
  }

  @Post()
  async create(@Body() dto: RoleDto, @CurrentUser() user: User) {
    return this.staff.createRole(dto, await this.actor(user));
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RoleDto,
    @CurrentUser() user: User,
  ) {
    return this.staff.updateRole(id, dto, await this.actor(user));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    await this.staff.removeRole(id, await this.actor(user));
  }
}
