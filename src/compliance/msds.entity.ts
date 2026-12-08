import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { StoredFile } from '../catalog/catalog.entity.js';

export const MSDS_LANGUAGES = ['en', 'fr'] as const;
export type MsdsLanguage = (typeof MSDS_LANGUAGES)[number];

/**
 * A chemical safety data sheet in the MSDS Library. Chemical products link to one
 * (`Product.msdsId`); one sheet can cover several products.
 */
@Entity('msds_documents')
export class MsdsDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 2 })
  language: MsdsLanguage;

  @Column({ type: 'date', nullable: true })
  revisionDate: string | null;

  @Column({ type: 'varchar', length: 20, default: '' })
  version: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  regulatorReference: string;

  @Column({ type: 'jsonb' })
  file: StoredFile;

  /** Where the file is stored: `msds/`, or `products/` for sheets moved from products. */
  @Column({ type: 'varchar', length: 20, default: 'msds' })
  folder: string;

  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
