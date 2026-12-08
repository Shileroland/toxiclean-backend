import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { StoredFile } from '../catalog/catalog.entity.js';

export const LICENSE_COUNTRIES = ['NG', 'BJ'] as const;
export type LicenseCountry = (typeof LICENSE_COUNTRIES)[number];

/** A license or certificate Toxiclean holds in a country, e.g. a fumigation permit. */
@Entity('company_licenses')
export class CompanyLicense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  number: string;

  @Column({ type: 'varchar', length: 150 })
  issuingAuthority: string;

  @Index()
  @Column({ type: 'varchar', length: 2 })
  country: LicenseCountry;

  @Column({ type: 'date' })
  issueDate: string;

  @Index()
  @Column({ type: 'date' })
  expiryDate: string;

  /** Optional supporting PDF, under `licenses/`. */
  @Column({ type: 'jsonb', nullable: true })
  document: StoredFile | null;

  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
