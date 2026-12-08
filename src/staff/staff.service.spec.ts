import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { allows, PERMISSIONS } from './permissions.js';
import { StaffService, type Actor } from './staff.service.js';

describe('allows', () => {
  const perms = ['leads.view', 'bookings.view', 'bookings.assign'];

  it('needs view to read and another action to change', () => {
    expect(allows(perms, 'GET', 'leads')).toBe(true);
    expect(allows(perms, 'GET', 'leads/12/proforma-defaults')).toBe(true);
    expect(allows(perms, 'POST', 'leads')).toBe(false);
    expect(allows(perms, 'PATCH', 'bookings/4')).toBe(true);
    expect(allows(perms, 'GET', 'customers')).toBe(false);
  });

  it('matches whole path segments, finance sub-modules, and shared lookups', () => {
    expect(allows(['leads.view'], 'GET', 'leadsx')).toBe(false);
    expect(allows(['invoices.view'], 'GET', 'finance/invoices/3')).toBe(true);
    expect(allows(['invoices.view'], 'GET', 'finance/expenses')).toBe(false);
    expect(allows([], 'GET', 'fumigators/options?country=NG')).toBe(true);
    expect(allows([], 'POST', 'fumigators/options')).toBe(false);
  });

  it('leaves paths no module covers to full-access staff', () => {
    expect(allows([...PERMISSIONS], 'GET', 'something-new')).toBe(false);
  });
});

describe('StaffService', () => {
  const role = (id: string, permissions: string[], system = false) => ({
    id,
    name: id,
    description: '',
    permissions,
    system,
  });
  const roles = {
    findOne: vi.fn(),
    save: vi.fn((r: object) => Promise.resolve({ id: 'new', ...r })),
    create: vi.fn((r: object) => r),
    update: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(() => ({
      where: () => ({ getOne: () => Promise.resolve(null) }),
    })),
  };
  const staffRow = {
    id: 'u2',
    role: 'admin',
    roleId: 'ops',
    staffRole: role('ops', ['bookings.view']),
    email: 'x@example.com',
    active: true,
    passwordHash: 'h',
    branches: [],
  };
  const users = {
    exists: vi.fn().mockResolvedValue(false),
    save: vi.fn((u: object) => Promise.resolve({ id: 'u9', ...u })),
    create: vi.fn((u: object) => u),
    update: vi.fn(),
    count: vi.fn().mockResolvedValue(0),
    find: vi.fn().mockResolvedValue([]),
    createQueryBuilder: vi.fn(() => {
      const q = {
        addSelect: () => q,
        leftJoinAndSelect: () => q,
        where: () => q,
        getOne: () => Promise.resolve(staffRow),
      };
      return q;
    }),
  };
  const sessions = { delete: vi.fn() };
  const auth = { requestPasswordReset: vi.fn() };
  const service = new StaffService(
    users as never,
    roles as never,
    sessions as never,
    auth as never,
  );
  const owner: Actor = {
    user: { id: 'u1', fullName: 'Owner' } as never,
    permissions: 'all',
  };
  const limited: Actor = {
    user: { id: 'u3', fullName: 'Lim', roleId: 'lim' } as never,
    permissions: ['users.view', 'users.manage_users', 'bookings.view'],
  };
  const dto = {
    fullName: 'Femi Akinola',
    email: 'femi@example.com',
    phone: '',
    roleId: 'ops',
    country: 'NG' as const,
    branches: ['Ikeja Branch'],
  };

  beforeEach(() => vi.clearAllMocks());

  it('adds a staff member and emails the set-password invite', async () => {
    roles.findOne.mockResolvedValue(role('ops', ['bookings.view']));
    await service.create(dto, owner);
    expect(users.save).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'admin',
        roleId: 'ops',
        passwordHash: null,
        createdByName: 'Owner',
      }),
    );
    expect(auth.requestPasswordReset).toHaveBeenCalledWith(
      'femi@example.com',
      true,
    );
  });

  it('rejects branches outside the country and emails already in use', async () => {
    roles.findOne.mockResolvedValue(role('ops', []));
    await expect(
      service.create({ ...dto, branches: ['Cotonou Branch'] }, owner),
    ).rejects.toThrow(BadRequestException);
    users.exists.mockResolvedValueOnce(true);
    await expect(service.create(dto, owner)).rejects.toThrow(ConflictException);
  });

  it("won't let limited staff hand out more than they have", async () => {
    roles.findOne.mockResolvedValue(role('fin', ['invoices.view']));
    await expect(service.create(dto, limited)).rejects.toThrow(
      ForbiddenException,
    );
    roles.findOne.mockResolvedValue(role('sys', [], true));
    await expect(service.create(dto, limited)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.createRole(
        { name: 'X', description: '', permissions: ['invoices.view'] },
        limited,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deactivates and signs the user out, but never yourself', async () => {
    await service.setActive('u2', false, owner);
    expect(users.update).toHaveBeenCalledWith('u2', { active: false });
    expect(sessions.delete).toHaveBeenCalledWith({ user: { id: 'u2' } });
    await expect(
      service.setActive('u2', false, { ...owner, user: { id: 'u2' } as never }),
    ).rejects.toThrow(BadRequestException);
  });

  it("won't delete the system role or one still assigned", async () => {
    roles.findOne.mockResolvedValue(role('sys', [], true));
    await expect(service.removeRole('sys', owner)).rejects.toThrow(
      BadRequestException,
    );
    roles.findOne.mockResolvedValue(role('ops', ['bookings.view']));
    users.count.mockResolvedValueOnce(2);
    await expect(service.removeRole('ops', owner)).rejects.toThrow(
      ConflictException,
    );
    await service.removeRole('ops', owner);
    expect(roles.delete).toHaveBeenCalledWith('ops');
  });

  it('stores permissions in catalogue order', async () => {
    await service
      .createRole(
        {
          name: 'Ops',
          description: '',
          permissions: ['bookings.assign', 'dashboard.view', 'bookings.view'],
        },
        owner,
      )
      .catch(() => undefined);
    expect(roles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        permissions: ['dashboard.view', 'bookings.view', 'bookings.assign'],
      }),
    );
  });
});
