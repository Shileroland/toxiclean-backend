import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Not, Repository } from 'typeorm';
import { Booking } from '../bookings/booking.entity.js';
import { QuoteRequest } from '../quote-requests/quote-request.entity.js';
import { isAdmin, toPublicUser, User } from '../users/user.entity.js';
import { Role } from '../staff/role.entity.js';
import {
  generateToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from './crypto.js';
import type { LoginDto, SignupDto } from './dto/auth.dto.js';
import { MailService } from '../mail/mail.service.js';
import { pagePrefix } from '../mail/templates.js';
import { GuestLinkToken } from './guest-link-token.entity.js';
import { PasswordResetToken } from './password-reset-token.entity.js';
import { Session } from './session.entity.js';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const GUEST_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Bookings and requests made as a guest (no account) are matched on these tables. */
const GUEST_TABLES = [Booking, QuoteRequest] as const;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Compared against when an email isn't registered, so response time doesn't reveal it.
  private readonly dummyHash = hashPassword('dummy-password-for-timing');

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectRepository(GuestLinkToken)
    private readonly guestLinks: Repository<GuestLinkToken>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.users.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }
    const user = await this.users.save(
      this.users.create({
        fullName: dto.fullName,
        email: dto.email,
        phone: dto.phone,
        passwordHash: await hashPassword(dto.password),
      }),
    );
    this.offerGuestLink(user);
    return this.startSession(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email })
      .getOne();

    const valid = user?.passwordHash
      ? await verifyPassword(dto.password, user.passwordHash)
      : await verifyPassword(dto.password, await this.dummyHash).then(
          () => false,
        );

    if (!user || !valid) {
      throw new UnauthorizedException('Incorrect email or password.');
    }
    if (user.active === false) {
      throw new UnauthorizedException(
        'This account has been deactivated. Contact your administrator.',
      );
    }
    this.offerGuestLink(user);
    return this.startSession(user);
  }

  /** Returns the session's user, or null if the token is unknown or expired. */
  async getSessionUser(token: string) {
    const session = await this.sessions.findOne({
      where: { tokenHash: hashToken(token), expiresAt: MoreThan(new Date()) },
    });
    const user = session?.user;
    return user && user.active !== false ? user : null;
  }

  /** `'all'` for super admins and the System Administrator role. */
  async staffPermissions(user: User): Promise<readonly string[] | 'all'> {
    if (user.role === 'super_admin') return 'all';
    if (!isAdmin(user.role) || !user.roleId) return [];
    const role = await this.roles.findOne({ where: { id: user.roleId } });
    if (!role) return [];
    return role.system ? 'all' : role.permissions;
  }

  async logout(token: string) {
    await this.sessions.delete({ tokenHash: hashToken(token) });
  }

  /** Always succeeds, so the response never reveals whether an email is registered. */
  /** `invite`: first-time setup for an account staff created; a longer-lived link. */
  async requestPasswordReset(email: string, invite = false) {
    const user = await this.users.findOne({ where: { email } });
    if (!user || user.active === false) return;

    // Only the most recent link should work.
    await this.resetTokens.delete({ user: { id: user.id }, usedAt: IsNull() });

    const token = generateToken();
    await this.resetTokens.save(
      this.resetTokens.create({
        tokenHash: hashToken(token),
        user,
        expiresAt: new Date(
          Date.now() + (invite ? INVITE_TTL_MS : RESET_TTL_MS),
        ),
        usedAt: null,
      }),
    );

    const base = this.config.get<string>('WEBAPP_URL', 'http://localhost:4000');
    await this.mail.sendPasswordReset(
      { email: user.email, name: user.fullName },
      `${base.replace(/\/$/, '')}${pagePrefix(user.language)}/reset-password?token=${token}`,
      user.language,
      invite,
    );
  }

  async resetPassword(token: string, password: string) {
    const record = await this.resetTokens.findOne({
      where: {
        tokenHash: hashToken(token),
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      relations: { user: true },
    });
    if (!record) {
      throw new BadRequestException(
        'This reset link is invalid or has expired. Please request a new one.',
      );
    }

    await this.users.update(record.user.id, {
      passwordHash: await hashPassword(password),
    });
    await this.resetTokens.update(record.id, { usedAt: new Date() });
    // Opening the emailed link proved they own the address.
    await this.linkGuestRecords(record.user.id, record.user.email);
    // Sign out everywhere: whoever knew the old password loses access.
    await this.sessions.delete({ user: { id: record.user.id } });
  }

  /** Changes the password after checking the current one; signs out every other session. */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    keepToken: string,
  ) {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: userId })
      .getOne();
    if (
      !user?.passwordHash ||
      !(await verifyPassword(currentPassword, user.passwordHash))
    ) {
      throw new BadRequestException('Your current password is incorrect.');
    }
    await this.users.update(user.id, {
      passwordHash: await hashPassword(newPassword),
    });
    await this.sessions.delete({
      user: { id: user.id },
      tokenHash: Not(hashToken(keepToken)),
    });
  }

  // ---- Guest bookings and requests ----
  // Made without an account, they carry only an email. They join an account once its
  // holder proves they own that address: by opening an emailed link, or resetting a
  // password. Matching on the email alone would let anyone sign up with someone else's
  // address and see their bookings.

  private countGuestRecords(email: string) {
    return Promise.all(
      GUEST_TABLES.map((table) =>
        this.users.manager
          .getRepository(table)
          .count({ where: { email, user: IsNull() } }),
      ),
    ).then((counts) => counts.reduce((a, b) => a + b, 0));
  }

  /** Attaches the guest records made with this email; returns how many. */
  private async linkGuestRecords(userId: string, email: string) {
    let linked = 0;
    for (const table of GUEST_TABLES) {
      const result = await this.users.manager
        .createQueryBuilder()
        .update(table)
        .set({ user: { id: userId } })
        .where('"userId" IS NULL AND email = :email', { email })
        .execute();
      linked += result.affected ?? 0;
    }
    return linked;
  }

  /**
   * Emails a link to add the guest records made with the account's email, if there are
   * any and no unexpired link is waiting. Runs in the background: sign-in never waits on
   * it or fails because of it.
   */
  private offerGuestLink(user: User) {
    void (async () => {
      const count = await this.countGuestRecords(user.email);
      if (!count) return;
      const pending = await this.guestLinks.exists({
        where: {
          user: { id: user.id },
          usedAt: IsNull(),
          expiresAt: MoreThan(new Date()),
        },
      });
      if (pending) return;

      const token = generateToken();
      await this.guestLinks.save(
        this.guestLinks.create({
          tokenHash: hashToken(token),
          user,
          email: user.email,
          expiresAt: new Date(Date.now() + GUEST_LINK_TTL_MS),
          usedAt: null,
        }),
      );
      const base = this.config.get<string>(
        'WEBAPP_URL',
        'http://localhost:4000',
      );
      await this.mail.sendGuestLink(
        { email: user.email, name: user.fullName },
        count,
        `${base.replace(/\/$/, '')}${pagePrefix(user.language)}/link-bookings?token=${token}`,
        user.language,
      );
    })().catch((error: unknown) =>
      this.logger.error('Could not offer to link guest records', error),
    );
  }

  /** Opens an emailed link: attaches the guest records. Returns how many were added. */
  async linkGuestRecordsWith(token: string) {
    const record = await this.guestLinks.findOne({
      where: {
        tokenHash: hashToken(token),
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      relations: { user: true },
    });
    if (!record) {
      throw new BadRequestException(
        'This link is invalid, has expired or was already used.',
      );
    }
    await this.guestLinks.update(record.id, { usedAt: new Date() });
    return {
      linked: await this.linkGuestRecords(record.user.id, record.email),
    };
  }

  private async startSession(user: User) {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.sessions.save(
      this.sessions.create({ tokenHash: hashToken(token), user, expiresAt }),
    );
    return {
      token,
      expiresAt: expiresAt.toISOString(),
      user: toPublicUser(user),
    };
  }
}
