import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { QueryFailedError, Repository } from 'typeorm';
import { detectImageType, MAX_PHOTO_BYTES } from '../bookings/photo-storage.js';
import type { Upload } from '../catalog/file-storage.js';
import { StorageService } from '../storage/storage.service.js';
import { cleanHtml, isEmptyArticle, readMinutes } from './blog-html.js';
import type { BlogPostDto } from './blog-post.dto.js';
import {
  BlogPost,
  type BlogCategory,
  type BlogLanguage,
} from './blog-post.entity.js';

export const PAGE_SIZE = 10;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const isUniqueViolation = (err: unknown) =>
  err instanceof QueryFailedError &&
  (err.driverError as { code?: string } | undefined)?.code === '23505';

/** Blog posts: written in the admin, read on the website. */
@Injectable()
export class BlogService {
  constructor(
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
    private readonly storage: StorageService,
  ) {}

  private details(p: BlogPost) {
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
    const p = await this.posts.findOneBy({ id });
    if (!p) throw new NotFoundException('Blog post not found.');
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
    categories?: BlogCategory[];
    published?: boolean;
    page: number;
  }) {
    const query = this.posts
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

  private apply(p: BlogPost, dto: BlogPostDto) {
    const content = cleanHtml(dto.content);
    if (dto.published && isEmptyArticle(content)) {
      throw new BadRequestException('Write the article before publishing it.');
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

  private setPublished(p: BlogPost, published: boolean) {
    p.published = published;
    if (published && !p.publishedAt) p.publishedAt = new Date();
  }

  private async save(p: BlogPost) {
    try {
      return this.details(await this.posts.save(p));
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'Another post in this language already uses this URL slug.',
        );
      }
      throw err;
    }
  }

  async create(dto: BlogPostDto, createdByName: string) {
    const p = this.posts.create({ createdByName: createdByName.slice(0, 120) });
    this.apply(p, dto);
    return this.save(p);
  }

  async update(id: string, dto: BlogPostDto) {
    const p = await this.find(id);
    this.apply(p, dto);
    return this.save(p);
  }

  async setVisibility(id: string, published: boolean) {
    const p = await this.find(id);
    if (published && isEmptyArticle(p.content)) {
      throw new BadRequestException('Write the article before publishing it.');
    }
    this.setPublished(p, published);
    return this.save(p);
  }

  async remove(id: string) {
    await this.posts.remove(await this.find(id));
  }

  /** An image for an article (featured or inline): PNG/JPG up to 5MB. */
  async uploadImage(file: Upload) {
    const mimeType = detectImageType(file.buffer);
    if (!mimeType) {
      throw new BadRequestException('Images must be PNG or JPG files.');
    }
    if (file.size > MAX_PHOTO_BYTES) {
      throw new BadRequestException('The image must be 5MB or smaller.');
    }
    const fileName = `${randomUUID()}.${mimeType === 'image/png' ? 'png' : 'jpg'}`;
    await this.storage.put(`blog/${fileName}`, file.buffer, mimeType);
    return { url: `/api/blog/images/${fileName}` };
  }

  /** Public, by random name; tries S3 first, then local disk. */
  async openImage(fileName: string) {
    const key = `blog/${fileName}`;
    const stream = await this.storage
      .get(key, 's3')
      .catch(() => this.storage.get(key, 'local'))
      .catch(() => {
        throw new NotFoundException('Image not found.');
      });
    return {
      stream,
      mimeType: fileName.endsWith('.png') ? 'image/png' : 'image/jpeg',
    };
  }

  /** Public: one language's published posts, newest first. */
  async published(language: BlogLanguage) {
    const rows = await this.posts.find({
      where: { language, published: true },
      order: { publishedAt: 'DESC' },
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
  async publishedPost(language: BlogLanguage, slug: string) {
    const p = await this.posts.findOneBy({ language, slug, published: true });
    if (!p) throw new NotFoundException('Blog post not found.');
    const translated = await this.posts.existsBy({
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
