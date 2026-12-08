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
