import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { hashPassword, hashToken } from './crypto.js';

function setup() {
  const users = {
    findOne: vi.fn(),
    create: vi.fn((data: object) => data),
    save: vi.fn((data: object) =>
      Promise.resolve({ id: 'u1', role: 'customer', ...data }),
    ),
    update: vi.fn(),
    createQueryBuilder: vi.fn(),
    manager: {
      // Guest bookings and requests: none unless a test says otherwise.
      getRepository: vi.fn(() => ({ count: vi.fn().mockResolvedValue(0) })),
      createQueryBuilder: vi.fn(),
    },
  };
  const sessions = {
    findOne: vi.fn(),
    create: vi.fn((d: object) => d),
    save: vi.fn(),
    delete: vi.fn(),
  };
  const resetTokens = {
    findOne: vi.fn(),
    create: vi.fn((d: object) => d),
    save: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
  };
  const guestLinks = {
    findOne: vi.fn(),
    exists: vi.fn().mockResolvedValue(false),
    create: vi.fn((d: object) => d),
    save: vi.fn(),
    update: vi.fn(),
  };
  const roles = { findOne: vi.fn() };
  const mail = { sendPasswordReset: vi.fn(), sendGuestLink: vi.fn() };
  const config = { get: vi.fn((_key: string, fallback: string) => fallback) };
  const service = new AuthService(
    users as never,
    sessions as never,
    resetTokens as never,
    guestLinks as never,
    roles as never,
    mail as never,
    config as never,
  );
  const queryReturning = (user: unknown) =>
    users.createQueryBuilder.mockReturnValue({
      addSelect: () => ({
        where: () => ({ getOne: () => Promise.resolve(user) }),
      }),
    });
  /** Guest records per table (bookings, then requests); records each linking update. */
  const guestRecords = (...counts: number[]) => {
    let table = 0;
    users.manager.getRepository.mockImplementation(() => ({
      count: vi.fn().mockResolvedValue(counts[table++ % counts.length]),
    }));
  };
  const linked: { set: unknown; params: unknown }[] = [];
  users.manager.createQueryBuilder.mockImplementation(() => {
    const call = { set: undefined as unknown, params: undefined as unknown };
    const chain = {
      update: () => chain,
      set: (v: unknown) => ((call.set = v), chain),
      where: (_: string, p: unknown) => ((call.params = p), chain),
      execute: () => (linked.push(call), Promise.resolve({ affected: 2 })),
    };
    return chain;
  });
  return {
    service,
    users,
    sessions,
    resetTokens,
    guestLinks,
    mail,
    queryReturning,
    guestRecords,
    linked,
  };
}

/** Lets the background guest-link offer finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const signup = {
  fullName: 'Daniel Adebayo',
  email: 'daniel@example.com',
  phone: '+2348034567890',
  password: 'Toxiclean001',
};

describe('AuthService', () => {
  it('signs up, hashes the password and starts a session', async () => {
    const { service, users, sessions } = setup();
    users.findOne.mockResolvedValue(null);
    const result = await service.signup(signup);

    const saved = users.save.mock.calls[0][0] as { passwordHash: string };
    expect(saved.passwordHash).toMatch(/^scrypt\$/);
    expect(saved.passwordHash).not.toContain('Toxiclean001');
    expect(result.user).toEqual({
      id: 'u1',
      fullName: 'Daniel Adebayo',
      email: 'daniel@example.com',
      phone: '+2348034567890',
      role: 'customer',
    });
    // Only the hash of the session token is stored.
    const session = sessions.save.mock.calls[0][0] as { tokenHash: string };
    expect(session.tokenHash).toBe(hashToken(result.token));
  });

  it('rejects a duplicate email', async () => {
    const { service, users } = setup();
    users.findOne.mockResolvedValue({ id: 'existing' });
    await expect(service.signup(signup)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('logs in with the right password only', async () => {
    const { service, queryReturning } = setup();
    queryReturning({
      id: 'u1',
      ...signup,
      role: 'customer',
      passwordHash: await hashPassword('Toxiclean001'),
    });
    await expect(
      service.login({ email: signup.email, password: 'Toxiclean001' }),
    ).resolves.toHaveProperty('token');
    await expect(
      service.login({ email: signup.email, password: 'Wrong1234' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('gives the same error for an unknown email', async () => {
    const { service, queryReturning } = setup();
    queryReturning(null);
    await expect(
      service.login({ email: 'nobody@example.com', password: 'Whatever1' }),
    ).rejects.toThrow('Incorrect email or password.');
  });

  it('does not reveal whether an email is registered when resetting', async () => {
    const { service, users, mail } = setup();
    users.findOne.mockResolvedValue(null);
    await expect(
      service.requestPasswordReset('nobody@example.com'),
    ).resolves.toBeUndefined();
    expect(mail.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('emails a single-use reset link for a registered email', async () => {
    const { service, users, resetTokens, mail } = setup();
    users.findOne.mockResolvedValue({
      id: 'u1',
      email: signup.email,
      fullName: signup.fullName,
      language: 'fr',
    });
    await service.requestPasswordReset(signup.email);
    expect(resetTokens.delete).toHaveBeenCalled();
    const [to, link, language] = mail.sendPasswordReset.mock.calls[0] as [
      { email: string },
      string,
      string,
    ];
    expect(to.email).toBe(signup.email);
    expect(language).toBe('fr');
    const token = new URL(link).searchParams.get('token') ?? '';
    // The account's language is French, so the link opens the French page.
    expect(link).toMatch(
      /^http:\/\/localhost:4000\/fr\/reset-password\?token=/,
    );
    expect(
      (resetTokens.save.mock.calls[0][0] as { tokenHash: string }).tokenHash,
    ).toBe(hashToken(token));
  });

  it('resets the password, uses up the token and signs out everywhere', async () => {
    const { service, users, sessions, resetTokens } = setup();
    resetTokens.findOne.mockResolvedValue({
      id: 't1',
      user: { id: 'u1', email: 'daniel@example.com' },
    });
    await service.resetPassword('token', 'NewPassword1');
    expect(users.update).toHaveBeenCalledWith('u1', {
      passwordHash: expect.stringMatching(/^scrypt\$/),
    });
    expect(resetTokens.update).toHaveBeenCalledWith('t1', {
      usedAt: expect.any(Date),
    });
    expect(sessions.delete).toHaveBeenCalledWith({ user: { id: 'u1' } });
  });

  it('rejects an invalid or expired reset token', async () => {
    const { service, resetTokens } = setup();
    resetTokens.findOne.mockResolvedValue(null);
    await expect(
      service.resetPassword('bad', 'NewPassword1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('AuthService.changePassword', () => {
  it('rejects a wrong current password', async () => {
    const { service, queryReturning } = setup();
    queryReturning({
      id: 'u1',
      passwordHash: await hashPassword('Toxiclean001'),
    });
    await expect(
      service.changePassword('u1', 'Wrong1234', 'NewPassword1', 'tok'),
    ).rejects.toThrow('Your current password is incorrect.');
  });

  it('updates the password and signs out other sessions only', async () => {
    const { service, users, sessions, queryReturning } = setup();
    queryReturning({
      id: 'u1',
      passwordHash: await hashPassword('Toxiclean001'),
    });
    await service.changePassword(
      'u1',
      'Toxiclean001',
      'NewPassword1',
      'current-token',
    );
    expect(users.update).toHaveBeenCalledWith('u1', {
      passwordHash: expect.stringMatching(/^scrypt\$/),
    });
    const [criteria] = sessions.delete.mock.calls[0] as [
      { user: { id: string }; tokenHash: { _value: string } },
    ];
    expect(criteria.user).toEqual({ id: 'u1' });
    expect(criteria.tokenHash._value).toBe(hashToken('current-token'));
  });
});

describe('AuthService guest bookings and requests', () => {
  it('emails a single-use link on sign-up when guest records share the email', async () => {
    const { service, users, guestLinks, mail, guestRecords } = setup();
    users.findOne.mockResolvedValue(null);
    guestRecords(2, 1);
    await service.signup(signup);
    await settle();

    expect(mail.sendGuestLink).toHaveBeenCalledTimes(1);
    const [to, count, link] = mail.sendGuestLink.mock.calls[0] as [
      { email: string },
      number,
      string,
    ];
    expect(to.email).toBe('daniel@example.com');
    expect(count).toBe(3);
    const token = new URL(link).searchParams.get('token')!;
    const saved = guestLinks.save.mock.calls[0][0] as {
      tokenHash: string;
      email: string;
    };
    expect(saved.tokenHash).toBe(hashToken(token));
    expect(saved.email).toBe('daniel@example.com');
  });

  it('sends nothing without guest records, or while a link is waiting', async () => {
    const { service, users, guestLinks, mail, guestRecords } = setup();
    users.findOne.mockResolvedValue(null);
    await service.signup(signup);
    await settle();
    expect(mail.sendGuestLink).not.toHaveBeenCalled();

    guestRecords(1, 0);
    guestLinks.exists.mockResolvedValue(true);
    await service.signup(signup);
    await settle();
    expect(mail.sendGuestLink).not.toHaveBeenCalled();
  });

  it('does not link anything on sign-up alone', async () => {
    const { service, users, guestRecords, linked } = setup();
    users.findOne.mockResolvedValue(null);
    guestRecords(1, 1);
    await service.signup(signup);
    await settle();
    expect(linked).toHaveLength(0);
  });

  it('links the records for the emailed address when the link is opened', async () => {
    const { service, guestLinks, linked } = setup();
    guestLinks.findOne.mockResolvedValue({
      id: 'g1',
      email: 'daniel@example.com',
      user: { id: 'u1', email: 'daniel@example.com' },
    });
    await expect(service.linkGuestRecordsWith('tok')).resolves.toEqual({
      linked: 4,
    });
    expect(guestLinks.update).toHaveBeenCalledWith('g1', {
      usedAt: expect.any(Date),
    });
    expect(linked).toEqual([
      { set: { user: { id: 'u1' } }, params: { email: 'daniel@example.com' } },
      { set: { user: { id: 'u1' } }, params: { email: 'daniel@example.com' } },
    ]);
  });

  it('rejects an invalid, expired or used link', async () => {
    const { service, guestLinks, linked } = setup();
    guestLinks.findOne.mockResolvedValue(null);
    await expect(service.linkGuestRecordsWith('tok')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(linked).toHaveLength(0);
  });

  it('links guest records when a password reset proves the email', async () => {
    const { service, resetTokens, linked } = setup();
    resetTokens.findOne.mockResolvedValue({
      id: 't1',
      user: { id: 'u1', email: 'daniel@example.com' },
    });
    await service.resetPassword('tok', 'Toxiclean002');
    expect(linked).toHaveLength(2);
  });
});
