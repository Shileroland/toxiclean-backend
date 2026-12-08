import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const BLOG_LANGUAGES = ['en', 'fr'] as const;
export type BlogLanguage = (typeof BLOG_LANGUAGES)[number];

export const BLOG_CATEGORIES = [
  'pest-prevention',
  'fumigation-safety',
  'products-equipment',
  'agriculture',
  'institutions-compliance',
] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const MAX_TITLE_LENGTH = 150;
export const MAX_SLUG_LENGTH = 120;
export const MAX_SUMMARY_LENGTH = 200;
export const MAX_META_TITLE_LENGTH = 70;
export const MAX_META_DESCRIPTION_LENGTH = 160;
export const MAX_CONTENT_LENGTH = 100_000;

/**
 * One article in one language. The English site shows the `en` posts and /fr the `fr`
 * ones; posts with the same slug in both languages are each other's translation.
 */
@Entity('blog_posts')
@Index(['language', 'slug'], { unique: true })
export class BlogPost {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 2 })
  language: BlogLanguage;

  @Column({ type: 'varchar', length: MAX_SLUG_LENGTH })
  slug: string;

  @Column({ type: 'varchar', length: MAX_TITLE_LENGTH })
  title: string;

  @Column({ type: 'varchar', length: 40 })
  category: BlogCategory;

  @Column({ type: 'varchar', length: MAX_SUMMARY_LENGTH })
  summary: string;

  /** Sanitised HTML from the admin's editor. */
  @Column({ type: 'text', default: '' })
  content: string;

  @Column({ type: 'integer', default: 1 })
  readMinutes: number;

  /** The featured image: an uploaded `/api/blog/images/…` or a bundled `/images/blog/…` path. */
  @Column({ type: 'varchar', length: 200, default: '' })
  image: string;

  /** Empty means the title is used. */
  @Column({ type: 'varchar', length: MAX_META_TITLE_LENGTH, default: '' })
  metaTitle: string;

  /** Empty means the summary is used. */
  @Column({ type: 'varchar', length: MAX_META_DESCRIPTION_LENGTH, default: '' })
  metaDescription: string;

  @Column({ type: 'boolean', default: false })
  published: boolean;

  /** When it was first published: the website's article date. */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Index()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
