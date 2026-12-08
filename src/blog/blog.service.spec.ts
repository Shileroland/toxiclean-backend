import { BadRequestException, ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { cleanHtml, readMinutes } from './blog-html.js';
import { BlogService } from './blog.service.js';

describe('cleanHtml', () => {
  it('keeps editor formatting and drops scripts, handlers and foreign images', () => {
    const html = cleanHtml(
      '<h2 onclick="x()">Title</h2><p><b>Bold</b> <a href="javascript:alert(1)">bad</a> <a href="https://toxiclean.com">ok</a></p>' +
        '<script>alert(1)</script><img src="https://evil.test/x.png"><img src="/api/blog/images/abc-1.jpg" alt="A">',
    );
    expect(html).toBe(
      '<h2>Title</h2><p><strong>Bold</strong> <a rel="noopener noreferrer" target="_blank">bad</a> ' +
        '<a href="https://toxiclean.com" rel="noopener noreferrer" target="_blank">ok</a></p>' +
        '<img src="/api/blog/images/abc-1.jpg" alt="A" />',
    );
  });

  it('counts read time at 200 words a minute, at least one', () => {
    expect(readMinutes('<p></p>')).toBe(1);
    expect(readMinutes(`<p>${'word '.repeat(401)}</p>`)).toBe(3);
  });
});

describe('BlogService.create', () => {
  const service = (
    save = (x: object) => Promise.resolve({ ...x, id: 'new' }),
  ) =>
    new BlogService(
      { create: (x: object) => ({ ...x }), save } as never,
      {} as never,
    );
  const base = {
    title: 'Termites',
    category: 'pest-prevention' as const,
    language: 'en' as const,
    summary: 'Spot them early.',
    content: '<p>Hello world</p>',
    slug: 'termites',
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
