import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { cleanHtml, isEmptyArticle, readMinutes } from '../blog/blog-html.js';
import type { ServicePageDto } from './service-page.dto.js';
import {
  ServicePage,
  type ServiceCategory,
  type ServiceLanguage,
} from './service-page.entity.js';

export const PAGE_SIZE = 10;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const isUniqueViolation = (err: unknown) =>
  err instanceof QueryFailedError &&
  (err.driverError as { code?: string } | undefined)?.code === '23505';

/** Service pages: written in the admin, shown at /services/<slug>. */
@Injectable()
export class ServicePagesService {
  constructor(
    @InjectRepository(ServicePage)
    private readonly pages: Repository<ServicePage>,
  ) {}

  private details(p: ServicePage) {
    return {
      id: p.id,
      language: p.language,
      slug: p.slug,
      title: p.title,
      category: p.category,
      summary: p.summary,
      content: p.content,
      readMinutes: p.readMinutes,
      image: p.image,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      published: p.published,
      publishedAt: p.publishedAt,
      createdByName: p.createdByName,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }

  private async find(id: string) {
    const p = await this.pages.findOneBy({ id });
    if (!p) throw new NotFoundException('Service page not found.');
    return p;
  }

  /** Admin list, newest change first: ?q (title), categories, published. */
  async page({
    q,
    categories,
    published,
    page,
  }: {
    q?: string;
    categories?: ServiceCategory[];
    published?: boolean;
    page: number;
  }) {
    const query = this.pages
      .createQueryBuilder('p')
      .orderBy('p.updatedAt', 'DESC')
      .skip((page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (q) query.where('p.title ILIKE :like', { like: escapeLike(q) });
    if (categories?.length) {
      query.andWhere('p.category IN (:...categories)', { categories });
    }
    if (published !== undefined) {
      query.andWhere('p.published = :published', { published });
    }
    const [rows, total] = await query.getManyAndCount();
    return {
      items: rows.map((p) => ({
        id: p.id,
        language: p.language,
        title: p.title,
        category: p.category,
        published: p.published,
        updatedAt: p.updatedAt,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async get(id: string) {
    return this.details(await this.find(id));
  }

  private apply(p: ServicePage, dto: ServicePageDto) {
    const content = cleanHtml(dto.content);
    if (dto.published && isEmptyArticle(content)) {
      throw new BadRequestException(
        'Write the page content before publishing it.',
      );
    }
    p.title = dto.title;
    p.category = dto.category;
    p.language = dto.language;
    p.summary = dto.summary;
    p.content = content;
    p.readMinutes = readMinutes(content);
    p.image = dto.image ?? '';
    p.slug = dto.slug;
    p.metaTitle = dto.metaTitle ?? '';
    p.metaDescription = dto.metaDescription ?? '';
    this.setPublished(p, dto.published);
  }

  private setPublished(p: ServicePage, published: boolean) {
    p.published = published;
    if (published && !p.publishedAt) p.publishedAt = new Date();
  }

  private async save(p: ServicePage) {
    try {
      return this.details(await this.pages.save(p));
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'Another service page in this language already uses this URL slug.',
        );
      }
      throw err;
    }
  }

  async create(dto: ServicePageDto, createdByName: string) {
    const p = this.pages.create({ createdByName: createdByName.slice(0, 120) });
    this.apply(p, dto);
    return this.save(p);
  }

  async update(id: string, dto: ServicePageDto) {
    const p = await this.find(id);
    this.apply(p, dto);
    return this.save(p);
  }

  async setVisibility(id: string, published: boolean) {
    const p = await this.find(id);
    if (published && isEmptyArticle(p.content)) {
      throw new BadRequestException(
        'Write the page content before publishing it.',
      );
    }
    this.setPublished(p, published);
    return this.save(p);
  }

  async remove(id: string) {
    await this.pages.remove(await this.find(id));
  }

  /** Public: one language's published pages, newest first. */
  async published(language: ServiceLanguage) {
    const rows = await this.pages.find({
      where: { language, published: true },
      order: { position: 'ASC', publishedAt: 'ASC' },
    });
    return rows.map((p) => ({
      slug: p.slug,
      title: p.title,
      category: p.category,
      summary: p.summary,
      image: p.image,
      readMinutes: p.readMinutes,
      publishedAt: p.publishedAt,
    }));
  }

  /** Public: one published post, and whether its translation is published too. */
  async publishedPost(language: ServiceLanguage, slug: string) {
    const p = await this.pages.findOneBy({ language, slug, published: true });
    if (!p) throw new NotFoundException('Service page not found.');
    const translated = await this.pages.existsBy({
      language: language === 'en' ? 'fr' : 'en',
      slug,
      published: true,
    });
    return {
      slug: p.slug,
      title: p.title,
      category: p.category,
      summary: p.summary,
      content: p.content,
      image: p.image,
      readMinutes: p.readMinutes,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
      translated,
    };
  }
}
