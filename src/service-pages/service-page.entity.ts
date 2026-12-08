import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const SERVICE_LANGUAGES = ['en', 'fr'] as const;
export type ServiceLanguage = (typeof SERVICE_LANGUAGES)[number];

export const SERVICE_CATEGORIES = [
  'fumigation-pest-control',
  'equipment-technical',
  'specialised-treatments',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const MAX_TITLE_LENGTH = 150;
export const MAX_SLUG_LENGTH = 120;
export const MAX_SUMMARY_LENGTH = 200;
export const MAX_META_TITLE_LENGTH = 70;
export const MAX_META_DESCRIPTION_LENGTH = 160;
export const MAX_CONTENT_LENGTH = 100_000;

/**
 * A service's public page in one language: /services/<slug> on the English site, under
 * /fr for French. The same slug in both languages are each other's translation; slugs
 * that match a bookable service link to its booking form.
 */
@Entity('service_pages')
@Index(['language', 'slug'], { unique: true })
export class ServicePage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 2 })
  language: ServiceLanguage;

  @Column({ type: 'varchar', length: MAX_SLUG_LENGTH })
  slug: string;

  @Column({ type: 'varchar', length: MAX_TITLE_LENGTH })
  title: string;

  @Column({ type: 'varchar', length: 40 })
  category: ServiceCategory;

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

  /** When it was first published. */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  /** Order on the services page within its category; new pages go last. */
  @Column({ type: 'integer', default: 1000 })
  position: number;

  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Index()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
