import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { FinanceCountry } from './finance.entity.js';

/** Financial Reports (Finance → Finance Reports). */
export const FINANCE_REPORT_TYPES = [
  'profit-loss',
  'cash-flow',
  'expenses',
  'vendors',
] as const;

/** Reports (the general Reports page). */
export const BUSINESS_REPORT_TYPES = [
  'revenue',
  'bookings',
  'inventory',
  'customers',
] as const;

export const REPORT_TYPES = [
  ...FINANCE_REPORT_TYPES,
  ...BUSINESS_REPORT_TYPES,
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type ReportFrequency = (typeof REPORT_FREQUENCIES)[number];

export const REPORT_FORMATS = ['pdf', 'csv'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export const MAX_RECIPIENTS = 20;

/** A report emailed to chosen admins on a schedule (West Africa Time). */
@Entity('report_schedules')
export class ReportSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  reportType: ReportType;

  @Column({ type: 'varchar', length: 2 })
  country: FinanceCountry;

  /** Empty for all branches. */
  @Column({ type: 'varchar', length: 100, default: '' })
  branch: string;

  @Column({ type: 'varchar', length: 10 })
  frequency: ReportFrequency;

  /** Weekly: 0 Sunday … 6 Saturday. Monthly: 1–28. Daily: null. */
  @Column({ type: 'integer', nullable: true })
  day: number | null;

  /** "HH:mm", West Africa Time. */
  @Column({ type: 'varchar', length: 5 })
  time: string;

  /** Admin user ids; each gets the email at their own address. */
  @Column({ type: 'uuid', array: true, default: '{}' })
  recipientIds: string[];

  @Column({ type: 'varchar', length: 3 })
  format: ReportFormat;

  @Index()
  @Column({ type: 'timestamptz' })
  nextRunAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastSentAt: Date | null;

  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
