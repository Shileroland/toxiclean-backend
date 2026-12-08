import { BadRequestException } from '@nestjs/common';
import { FaqsService } from './faqs.service.js';

describe('FaqsService.create', () => {
  const service = () => {
    const query = {
      select: () => query,
      getRawOne: () => Promise.resolve({ max: 13 }),
    };
    const repo = {
      createQueryBuilder: () => query,
      create: (x: object) => ({ ...x }),
      save: (x: object) => Promise.resolve({ ...x, id: 'new' }),
    };
    return new FaqsService(repo as never);
  };
  const base = {
    question: 'How do I book?',
    answer: 'Use the booking form.',
    pages: ['services' as const],
  };

  it('adds an English-only FAQ at the end, unpublished unless asked', async () => {
    const f = await service().create(base);
    expect(f).toMatchObject({
      questionFr: '',
      answerFr: '',
      pages: ['services'],
      position: 14,
    });
    expect(f.published).toBeUndefined();
  });

  it('keeps a full French translation', async () => {
    const f = await service().create({
      ...base,
      questionFr: 'Comment réserver ?',
      answerFr: 'Utilisez le formulaire.',
      published: true,
    });
    expect(f).toMatchObject({
      questionFr: 'Comment réserver ?',
      published: true,
    });
  });

  it('refuses half a French translation', async () => {
    await expect(
      service().create({ ...base, questionFr: 'Comment réserver ?' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('FaqsService.move', () => {
  it('swaps with the neighbour and renumbers the whole list', async () => {
    const rows = [
      { id: 'a', position: 0 },
      { id: 'b', position: 4 },
      { id: 'c', position: 9 },
    ];
    const em = {
      find: () => Promise.resolve(rows.map(({ id }) => ({ id }))),
      update: (_: unknown, id: string, patch: { position: number }) => {
        rows.find((r) => r.id === id)!.position = patch.position;
        return Promise.resolve();
      },
    };
    const repo = {
      findOneBy: ({ id }: { id: string }) =>
        Promise.resolve({
          id,
          pages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      manager: { transaction: (fn: (m: typeof em) => Promise<void>) => fn(em) },
    };
    await new FaqsService(repo as never).move('c', 'up');
    expect(Object.fromEntries(rows.map((r) => [r.id, r.position]))).toEqual({
      a: 0,
      c: 1,
      b: 2,
    });
  });
});
