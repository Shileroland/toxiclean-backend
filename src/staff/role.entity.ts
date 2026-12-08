import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const SYSTEM_ROLE_NAME = 'System Administrator';

/** A set of permissions staff are given; see `permissions.ts`. */
@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 60, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 200, default: '' })
  description: string;

  /** `<module>.<action>` keys. Ignored for the system role, which has every permission. */
  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  permissions: string[];

  /** The built-in System Administrator role: can't be edited or deleted. */
  @Column({ type: 'boolean', default: false })
  system: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
