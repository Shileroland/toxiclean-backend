import { BadRequestException } from '@nestjs/common';
import { MsdsService } from './msds.service.js';

describe('MsdsService', () => {
  const pdf = {
    buffer: Buffer.from('%PDF-1.7 test'),
    originalname: 'sheet.pdf',
    size: 12,
  };
  const setup = () => {
    const docs = {
      save: vi.fn((d: object) => Promise.resolve({ id: 'd1', ...d })),
      create: vi.fn((d: object) => d),
      findOne: vi.fn().mockResolvedValue({
        id: 'd1',
        name: 'X',
        file: {
          fileName: 'old.pdf',
          storage: 'local',
          originalName: 'old.pdf',
          mimeType: 'application/pdf',
          size: 1,
        },
        folder: 'products',
      }),
      update: vi.fn(),
      delete: vi.fn(),
    };
    const execute = vi.fn();
    const qb = {
      update: () => qb,
      set: () => qb,
      where: () => qb,
      andWhere: () => qb,
      execute,
    };
    const products = {
      find: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
      createQueryBuilder: vi.fn(() => qb),
    };
    const storage = {
      put: vi.fn().mockResolvedValue('local'),
      delete: vi.fn().mockResolvedValue(undefined),
      get: vi.fn(),
    };
    const service = new MsdsService(
      docs as never,
      products as never,
      storage as never,
    );
    return { service, docs, products, storage, execute };
  };

  it('stores the PDF under msds/ and links the chosen chemicals', async () => {
    const { service, products, storage } = setup();
    products.find.mockResolvedValueOnce([
      { id: 'p1', category: 'chemicals' },
      { id: 'p2', category: 'chemicals' },
    ]);
    await service.create(
      { name: 'Sheet', language: 'en', productIds: ['p1', 'p2'] },
      pdf,
      'Daniel',
    );
    expect(storage.put.mock.calls[0][0]).toMatch(/^msds\/.+\.pdf$/);
    expect(products.update).toHaveBeenCalledWith(expect.anything(), {
      msdsId: 'd1',
    });
  });

  it('accepts only PDFs, and only chemical products', async () => {
    const { service, products } = setup();
    const png = { ...pdf, buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) };
    await expect(
      service.create({ name: 'S', language: 'en', productIds: [] }, png, 'D'),
    ).rejects.toThrow(BadRequestException);
    products.find.mockResolvedValueOnce([{ id: 'p1', category: 'equipment' }]);
    await expect(
      service.create(
        { name: 'S', language: 'en', productIds: ['p1'] },
        pdf,
        'D',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('replacing deletes the old file from where it was stored', async () => {
    const { service, storage, docs } = setup();
    await service.replace('d1', { language: 'fr', version: '2.1' }, pdf);
    expect(docs.update).toHaveBeenCalledWith(
      'd1',
      expect.objectContaining({
        folder: 'msds',
        language: 'fr',
        version: '2.1',
      }),
    );
    expect(storage.delete).toHaveBeenCalledWith('products/old.pdf', 'local');
  });
});
