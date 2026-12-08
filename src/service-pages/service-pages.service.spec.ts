import { BadRequestException, ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ServicePagesService } from './service-pages.service.js';

describe('ServicePagesService.create', () => {
  const service = (
    save = (x: object) => Promise.resolve({ ...x, id: 'new' }),
  ) =>
    new ServicePagesService({
      create: (x: object) => ({ ...x }),
      save,
    } as never);
  const base = {
    title: 'Termites',
    category: 'fumigation-pest-control' as const,
    language: 'en' as const,
    summary: 'Spot them early.',
    content: '<p>Hello world</p>',
    slug: 'termite-control',
    published: false,
  };

  it('saves a draft with sanitised content and the author', async () => {
    const p = await service().create(
      { ...base, content: '<p>Hi<script>x</script></p>' },
      'Daniel',
    );
    expect(p).toMatchObject({
      content: '<p>Hi</p>',
      published: false,
      publishedAt: undefined,
      createdByName: 'Daniel',
      readMinutes: 1,
    });
  });

  it('stamps the publish date and refuses an empty article', async () => {
    const p = await service().create({ ...base, published: true }, 'D');
    expect(p.publishedAt).toBeInstanceOf(Date);
    await expect(
      service().create({ ...base, content: '<p></p>', published: true }, 'D'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reports a slug already used in that language', async () => {
    const err = new QueryFailedError('', [], { code: '23505' } as never);
    await expect(
      service(() => Promise.reject(err)).create(base, 'D'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
