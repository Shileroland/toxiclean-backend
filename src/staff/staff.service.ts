import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service.js';
import { Session } from '../auth/session.entity.js';
import { BRANCHES } from '../fumigators/fumigator.entity.js';
import { User } from '../users/user.entity.js';
import { PERMISSION_MODULES, PERMISSIONS } from './permissions.js';
import { Role, SYSTEM_ROLE_NAME } from './role.entity.js';
import type { RoleDto, StaffDto } from './staff.dto.js';

export const PAGE_SIZE = 10;
export const STAFF_STATUSES = ['active', 'pending', 'inactive'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

const STAFF_ROLES = ['admin', 'super_admin'] as const;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Who is acting, and what they may hand out. */
export type Actor = { user: User; permissions: readonly string[] | 'all' };

export type StaffFilter = {
  q?: string;
  roleIds?: string[];
  countries?: string[];
  statuses?: StaffStatus[];
  branch?: string;
  page: number;
};

type StaffRow = User & { passwordHash: string | null };

@Injectable()
export class StaffService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StaffService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly auth: AuthService,
  ) {}

  /** Staff from before roles existed keep full access: they get System Administrator. */
  async onApplicationBootstrap() {
    const system = await this.systemRole();
    const { affected } = await this.users.update(
      { role: In([...STAFF_ROLES]), roleId: IsNull() },
      { roleId: system.id },
    );
    if (affected) {
      this.logger.log(`Gave ${affected} staff account(s) ${SYSTEM_ROLE_NAME}`);
    }
  }

  private async systemRole() {
    const existing = await this.roles.findOne({ where: { system: true } });
    if (existing) return existing;
    return this.roles.save(
      this.roles.create({
        name: SYSTEM_ROLE_NAME,
        description: 'Full access to every part of the admin.',
        permissions: [],
        system: true,
      }),
    );
  }

  // ---- Users ----

  async roleOptions() {
    const rows = await this.roles.find({
      order: { system: 'DESC', name: 'ASC' },
    });
    return {
      roles: rows.map(({ id, name }) => ({ id, name })),
      branches: BRANCHES,
    };
  }

  async page(filter: StaffFilter) {
    const query = this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.staffRole', 'r')
      .where('u.role IN (:...staff)', { staff: STAFF_ROLES })
      .orderBy('u.createdAt', 'DESC')
      .skip((filter.page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (filter.q) {
      query.andWhere('(u.fullName ILIKE :like OR u.email ILIKE :like)', {
        like: escapeLike(filter.q),
      });
    }
    if (filter.roleIds?.length) {
      query.andWhere('u.roleId IN (:...roleIds)', { roleIds: filter.roleIds });
    }
    if (filter.countries?.length) {
      query.andWhere('u.country IN (:...countries)', {
        countries: filter.countries,
      });
    }
    if (filter.branch) {
      query.andWhere(':branch = ANY(u.branches)', { branch: filter.branch });
    }
    if (filter.statuses?.length && filter.statuses.length < 3) {
      const parts = filter.statuses.map((s) =>
        s === 'inactive'
          ? 'u.active = false'
          : s === 'pending'
            ? '(u.active = true AND u.passwordHash IS NULL)'
            : '(u.active = true AND u.passwordHash IS NOT NULL)',
      );
      query.andWhere(`(${parts.join(' OR ')})`);
    }
    const [rows, total] = await query.getManyAndCount();
    return {
      items: rows.map((u) => this.view(u as StaffRow)),
      total,
      page: filter.page,
      pageSize: PAGE_SIZE,
    };
  }

  async get(id: string) {
    return this.view(await this.findStaff(id));
  }

  async create(dto: StaffDto, actor: Actor) {
    const role = await this.assignableRole(dto.roleId, actor);
    this.checkBranches(dto);
    if (await this.users.exists({ where: { email: dto.email } })) {
      throw new ConflictException(
        'This email is already used by another account.',
      );
    }
    const user = await this.users.save(
      this.users.create({
        fullName: dto.fullName,
        email: dto.email,
        phone: dto.phone,
        role: 'admin',
        roleId: role.id,
        country: dto.country,
        branches: dto.branches,
        language: dto.country === 'BJ' ? 'fr' : 'en',
        passwordHash: null,
        active: true,
        createdByName: actor.user.fullName.slice(0, 120),
      }),
    );
    await this.auth.requestPasswordReset(user.email, true);
    return this.get(user.id);
  }

  async update(id: string, dto: StaffDto, actor: Actor) {
    const user = await this.findStaff(id);
    this.checkEditable(user, actor);
    this.checkBranches(dto);
    if (user.role === 'super_admin' || user.id === actor.user.id) {
      // Nobody changes their own role, and the owner always has every permission.
      if (dto.roleId !== user.roleId) {
        throw new BadRequestException(
          user.role === 'super_admin'
            ? "The owner account's role can't be changed."
            : "You can't change your own role.",
        );
      }
    } else {
      await this.assignableRole(dto.roleId, actor);
    }
    if (dto.email !== user.email) {
      const taken = await this.users.exists({ where: { email: dto.email } });
      if (taken) {
        throw new ConflictException(
          'This email is already used by another account.',
        );
      }
    }
    await this.users.update(user.id, {
      fullName: dto.fullName,
      email: dto.email,
      phone: dto.phone,
      roleId: dto.roleId,
      country: dto.country,
      branches: dto.branches,
    });
    return this.get(user.id);
  }

  async setActive(id: string, active: boolean, actor: Actor) {
    const user = await this.findStaff(id);
    if (!active) {
      if (user.id === actor.user.id) {
        throw new BadRequestException("You can't deactivate your own account.");
      }
      if (user.role === 'super_admin') {
        throw new BadRequestException(
          "The owner account can't be deactivated.",
        );
      }
    }
    this.checkEditable(user, actor);
    await this.users.update(user.id, { active });
    if (!active) await this.sessions.delete({ user: { id: user.id } });
    return this.get(user.id);
  }

  /** Sends the set-password email again to someone who hasn't signed in yet. */
  async resendInvite(id: string) {
    const user = await this.findStaff(id);
    if (!user.active) {
      throw new BadRequestException('Reactivate this user first.');
    }
    if (user.passwordHash) {
      throw new BadRequestException('This user has already set a password.');
    }
    await this.auth.requestPasswordReset(user.email, true);
  }

  private async findStaff(id: string) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.staffRole', 'r')
      .where('u.id = :id AND u.role IN (:...staff)', {
        id,
        staff: STAFF_ROLES,
      })
      .getOne();
    if (!user) throw new NotFoundException('User not found.');
    return user as StaffRow;
  }

  private view(u: StaffRow) {
    const status: StaffStatus = !u.active
      ? 'inactive'
      : u.passwordHash
        ? 'active'
        : 'pending';
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.staffRole
        ? {
            id: u.staffRole.id,
            name: u.staffRole.name,
            system: u.staffRole.system,
          }
        : null,
      owner: u.role === 'super_admin',
      country: u.country,
      branches: u.branches,
      status,
      createdByName: u.createdByName,
      createdAt: u.createdAt,
    };
  }

  private checkBranches(dto: StaffDto) {
    const allowed: readonly string[] = BRANCHES[dto.country];
    const bad = dto.branches.find((b) => !allowed.includes(b));
    if (bad) {
      throw new BadRequestException(
        `${bad} isn't a branch in the chosen country.`,
      );
    }
  }

  /** Staff with limited access can't hand out (or take away) more than they have. */
  private async assignableRole(roleId: string, actor: Actor) {
    const role = await this.roles.findOne({ where: { id: roleId } });
    if (!role) throw new BadRequestException('Choose a role.');
    if (actor.permissions !== 'all' && !this.within(role, actor.permissions)) {
      throw new ForbiddenException(
        'You can only assign roles with permissions you have yourself.',
      );
    }
    return role;
  }

  private checkEditable(user: StaffRow, actor: Actor) {
    if (actor.permissions === 'all' || user.id === actor.user.id) return;
    if (user.role === 'super_admin' || !user.staffRole) {
      throw new ForbiddenException("You can't change this user's account.");
    }
    if (!this.within(user.staffRole, actor.permissions)) {
      throw new ForbiddenException(
        'This user has permissions you don’t have, so you can’t change their account.',
      );
    }
  }

  private within(role: Role, permissions: readonly string[]) {
    return (
      !role.system && role.permissions.every((p) => permissions.includes(p))
    );
  }

  // ---- Roles ----

  catalogue() {
    return PERMISSION_MODULES.map(({ key, label, actions }) => ({
      key,
      label,
      actions: actions.map(([action, name]) => ({
        key: `${key}.${action}`,
        label: name,
      })),
    }));
  }

  /** `modules`: roles that reach any of these (the system role reaches all). */
  async rolePage(q: string | undefined, modules: string[], page: number) {
    const query = this.roles
      .createQueryBuilder('r')
      .orderBy('r.system', 'DESC')
      .addOrderBy('r.name', 'ASC')
      .skip((page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (q) {
      query.andWhere('(r.name ILIKE :like OR r.description ILIKE :like)', {
        like: escapeLike(q),
      });
    }
    if (modules.length) {
      query.andWhere(
        "(r.system OR EXISTS (SELECT 1 FROM unnest(r.permissions) p WHERE split_part(p, '.', 1) IN (:...modules)))",
        { modules },
      );
    }
    const [rows, total] = await query.getManyAndCount();
    const counts = await this.staffCounts(rows.map((r) => r.id));
    return {
      items: rows.map((r) => ({
        ...this.roleView(r),
        staffCount: counts.get(r.id) ?? 0,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async getRole(id: string) {
    const role = await this.findRole(id);
    const staff = await this.users.find({
      where: { roleId: role.id, role: In([...STAFF_ROLES]) },
      order: { fullName: 'ASC' },
    });
    return {
      ...this.roleView(role),
      staffCount: staff.length,
      staff: staff.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        branches: u.branches,
        active: u.active,
      })),
    };
  }

  async createRole(dto: RoleDto, actor: Actor) {
    this.checkGrantable(dto.permissions, actor);
    await this.checkRoleName(dto.name);
    const role = await this.roles.save(
      this.roles.create({
        name: dto.name,
        description: dto.description,
        permissions: this.ordered(dto.permissions),
        system: false,
      }),
    );
    return this.getRole(role.id);
  }

  async updateRole(id: string, dto: RoleDto, actor: Actor) {
    const role = await this.findRole(id);
    if (role.system) {
      throw new BadRequestException(`${SYSTEM_ROLE_NAME} can't be changed.`);
    }
    if (actor.permissions !== 'all' && actor.user.roleId === role.id) {
      throw new ForbiddenException("You can't change your own role.");
    }
    this.checkGrantable([...role.permissions, ...dto.permissions], actor);
    await this.checkRoleName(dto.name, role.id);
    await this.roles.update(role.id, {
      name: dto.name,
      description: dto.description,
      permissions: this.ordered(dto.permissions),
    });
    return this.getRole(role.id);
  }

  async removeRole(id: string, actor: Actor) {
    const role = await this.findRole(id);
    if (role.system) {
      throw new BadRequestException(`${SYSTEM_ROLE_NAME} can't be deleted.`);
    }
    this.checkGrantable(role.permissions, actor);
    const assigned = await this.users.count({ where: { roleId: role.id } });
    if (assigned) {
      throw new ConflictException(
        `${assigned} staff member${assigned === 1 ? ' has' : 's have'} this role. Give them another role first.`,
      );
    }
    await this.roles.delete(role.id);
  }

  private async findRole(id: string) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role not found.');
    return role;
  }

  private roleView(r: Role) {
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      permissions: r.system ? [...PERMISSIONS] : r.permissions,
      system: r.system,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  private async staffCounts(roleIds: string[]) {
    if (!roleIds.length) return new Map<string, number>();
    const rows = await this.users
      .createQueryBuilder('u')
      .select('u.roleId', 'roleId')
      .addSelect('COUNT(*)', 'count')
      .where('u.roleId IN (:...roleIds)', { roleIds })
      .andWhere('u.role IN (:...staff)', { staff: STAFF_ROLES })
      .groupBy('u.roleId')
      .getRawMany<{ roleId: string; count: string }>();
    return new Map(rows.map((r) => [r.roleId, Number(r.count)]));
  }

  private checkGrantable(permissions: string[], actor: Actor) {
    if (actor.permissions === 'all') return;
    const mine = actor.permissions;
    if (permissions.some((p) => !mine.includes(p))) {
      throw new ForbiddenException(
        'You can only give permissions you have yourself.',
      );
    }
  }

  private async checkRoleName(name: string, exceptId?: string) {
    const clash = await this.roles
      .createQueryBuilder('r')
      .where('LOWER(r.name) = LOWER(:name)', { name })
      .getOne();
    if (clash && clash.id !== exceptId) {
      throw new ConflictException('A role with this name already exists.');
    }
  }

  /** Catalogue order, so summaries read the same way the form does. */
  private ordered(permissions: string[]) {
    return PERMISSIONS.filter((p) => permissions.includes(p));
  }
}
