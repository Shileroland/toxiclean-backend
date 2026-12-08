import { BadRequestException, ConflictException } from '@nestjs/common';
import { licenseStatus, LicensesService } from './licenses.service.js';

describe('licenseStatus', () => {
  it('is expired after the expiry date and expiring within 30 days', () => {
    expect(licenseStatus('2026-12-07', '2026-12-08')).toBe('expired');
    expect(licenseStatus('2026-12-08', '2026-12-08')).toBe('expiring');
    expect(licenseStatus('2027-01-07', '2026-12-08')).toBe('expiring');
    expect(licenseStatus('2027-01-08', '2026-12-08')).toBe('active');
  });
});

describe('LicensesService', () => {
  const pdf = {
    buffer: Buffer.from('%PDF-1.7'),
    originalname: 'permit.pdf',
    size: 8,
  };
  const dto = {
    name: 'Fumigation Operating Permit',
    number: 'LIC-2026-002',
    issuingAuthority: 'State Environmental Authority',
    country: 'NG' as const,
    issueDate: '2025-11-20',
    expiryDate: '2026-11-20',
  };
  const setup = (clash: object | null = null) => {
    const existing = {
      id: 'l1',
      ...dto,
      document: {
        fileName: 'old.pdf',
        storage: 'local',
        originalName: 'old.pdf',
        mimeType: 'application/pdf',
        size: 1,
      },
    };
    const licenses = {
      createQueryBuilder: vi.fn(() => ({
        where: () => ({ getOne: () => Promise.resolve(clash) }),
      })),
      save: vi.fn((l: object) => Promise.resolve({ id: 'l1', ...l })),
      create: vi.fn((l: object) => l),
      findOne: vi.fn().mockResolvedValue(existing),
      update: vi.fn(),
      delete: vi.fn(),
    };
    const storage = {
      put: vi.fn().mockResolvedValue('local'),
      delete: vi.fn().mockResolvedValue(undefined),
      get: vi.fn(),
    };
    return {
      service: new LicensesService(licenses as never, storage as never),
      licenses,
      storage,
    };
  };

  it('adds a license with an optional PDF under licenses/', async () => {
    const { service, storage, licenses } = setup(null);
    await service.create(dto, pdf, 'Daniel');
    expect(storage.put.mock.calls[0][0]).toMatch(/^licenses\/.+\.pdf$/);
    expect(licenses.save).toHaveBeenCalledWith(
      expect.objectContaining({ createdByName: 'Daniel' }),
    );
  });

  it('rejects an expiry before the issue date and a duplicate number', async () => {
    await expect(
      setup().service.create(
        { ...dto, expiryDate: '2025-01-01' },
        undefined,
        'D',
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      setup({ id: 'other', name: 'Other' }).service.create(dto, undefined, 'D'),
    ).rejects.toThrow(ConflictException);
  });

  it('removing the document on edit deletes the stored file', async () => {
    const { service, licenses, storage } = setup({ id: 'l1' });
    await service.update('l1', { ...dto, removeDocument: true }, undefined);
    expect(licenses.update).toHaveBeenCalledWith(
      'l1',
      expect.objectContaining({ document: null }),
    );
    expect(storage.delete).toHaveBeenCalledWith('licenses/old.pdf', 'local');
  });
});
