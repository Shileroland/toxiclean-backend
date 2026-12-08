import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** The website pages with a FAQ section; service and product detail pages share their list's. */
export const FAQ_PAGES = ['home', 'services', 'products'] as const;
export type FaqPage = (typeof FAQ_PAGES)[number];

export const MAX_QUESTION_LENGTH = 200;
export const MAX_ANSWER_LENGTH = 1000;

/** A question and answer shown in the website's FAQ sections. */
@Entity('faqs')
export class Faq {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: MAX_QUESTION_LENGTH })
  question: string;

  @Column({ type: 'text' })
  answer: string;

  /** The French site shows the English question when this is empty. */
  @Column({ type: 'varchar', length: MAX_QUESTION_LENGTH, default: '' })
  questionFr: string;

  @Column({ type: 'text', default: '' })
  answerFr: string;

  /** Which FAQ sections show it. */
  @Column({ type: 'varchar', length: 20, array: true, default: '{}' })
  pages: FaqPage[];

  /** Shown on the website. */
  @Column({ type: 'boolean', default: false })
  published: boolean;

  /** Display order, lowest first. */
  @Index()
  @Column({ type: 'integer', default: 0 })
  position: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
