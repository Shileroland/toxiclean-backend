import { BadRequestException } from '@nestjs/common';
import { moved, TestimonialsService } from './testimonials.service.js';

describe('moved', () => {
  const ids = ['a', 'b', 'c'];

  it('swaps a testimonial with its neighbour', () => {
    expect(moved(ids, 'b', 'up')).toEqual(['b', 'a', 'c']);
    expect(moved(ids, 'b', 'down')).toEqual(['a', 'c', 'b']);
  });

  it('does nothing at either end or for an unknown id', () => {
    expect(moved(ids, 'a', 'up')).toBeNull();
    expect(moved(ids, 'c', 'down')).toBeNull();
    expect(moved(ids, 'x', 'up')).toBeNull();
  });
});

describe('TestimonialsService.create', () => {
  const service = () => {
    const query = {
      select: () => query,
      getRawOne: () => Promise.resolve({ max: 2 }),
    };
    const repo = {
      createQueryBuilder: () => query,
      create: (x: object) => ({ ...x }),
      save: (x: object) => Promise.resolve({ ...x, id: 'new' }),
    };
    return new TestimonialsService(repo as never, {} as never);
  };
  const base = { authorName: 'Ada Obi', segment: 'agriculture' as const };

  it('keeps a French original with no English version', async () => {
    const t = await service().create({
      ...base,
      language: 'fr',
      quoteFr: 'Service rapide et professionnel.',
    });
    expect(t).toMatchObject({
      language: 'fr',
      quote: '',
      quoteFr: 'Service rapide et professionnel.',
      position: 3,
    });
  });

  it('requires the quote in the language the customer wrote in', async () => {
    await expect(
      service().create({ ...base, language: 'fr', quote: 'Only English' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service().create({ ...base })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('treats a testimonial without a language as English', async () => {
    const t = await service().create({ ...base, quote: 'Great work.' });
    expect(t).toMatchObject({ language: 'en', quote: 'Great work.' });
  });
});
