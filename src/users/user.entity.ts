import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role as StaffRole } from '../staff/role.entity.js';

/**
 * `admin`: staff; what they can reach comes from their `staffRole`.
 * `super_admin`: the owner account; every permission.
 * `fumigator`: a technician signed in to the field portal (linked from `Fumigator.user`).
 */
export const ROLES = ['customer', 'admin', 'super_admin', 'fumigator'] as const;
export type Role = (typeof ROLES)[number];

/** Roles allowed into the admin area. */
export function isAdmin(role: Role) {
  return role === 'admin' || role === 'super_admin';
}

export const USER_COUNTRIES = ['NG', 'BJ'] as const;
export const LANGUAGES = ['en', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  fullName: string;

  /** Stored lower-cased. */
  @Column({ type: 'varchar', length: 254, unique: true })
  email: string;

  /** E.164, e.g. +2348034567890. */
  @Column({ type: 'varchar', length: 20 })
  phone: string;

  /** Null for accounts that only sign in with a third party. */
  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  passwordHash: string | null;

  @Column({ type: 'varchar', length: 20, default: 'customer' })
  role: Role;

  @Column({ type: 'varchar', length: 2, nullable: true })
  country: (typeof USER_COUNTRIES)[number] | null;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: Language;

  /** Staff only: the role whose permissions apply (super admins have them all). */
  @ManyToOne(() => StaffRole, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'roleId' })
  staffRole: StaffRole | null;

  @Column({ type: 'uuid', nullable: true })
  roleId: string | null;

  /** Staff only: the branches they work from, within `country`. */
  @Column({ type: 'varchar', length: 100, array: true, default: '{}' })
  branches: string[];

  /** Deactivated accounts can't sign in; their records stay. */
  @Column({ type: 'boolean', default: true })
  active: boolean;

  /** Staff only: who added the account. */
  @Column({ type: 'varchar', length: 120, default: '' })
  createdByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** The fields safe to return to clients. */
export type PublicUser = Pick<
  User,
  'id' | 'fullName' | 'email' | 'phone' | 'role' | 'country' | 'language'
>;

export function toPublicUser(user: User): PublicUser {
  const { id, fullName, email, phone, role, country, language } = user;
  return { id, fullName, email, phone, role, country, language };
}
