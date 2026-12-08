import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { moved } from '../testimonials/testimonials.service.js';
import type { FaqDto } from './faq.dto.js';
import { Faq, type FaqPage } from './faq.entity.js';

export const PAGE_SIZE = 10;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** FAQs: managed in the admin, shown in the website's FAQ sections. */
@Injectable()
export class FaqsService {
  constructor(@InjectRepository(Faq) private readonly faqs: Repository<Faq>) {}

  private details(f: Faq) {
    return {
      id: f.id,
      question: f.question,
      answer: f.answer,
      questionFr: f.questionFr,
      answerFr: f.answerFr,
      pages: f.pages,
      published: f.published,
      position: f.position,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
    };
  }

  private async find(id: string) {
    const f = await this.faqs.findOneBy({ id });
    if (!f) throw new NotFoundException('FAQ not found.');
    return f;
  }

  /** Admin list, in display order: ?q (question in either language), pages, published. */
  async page({
    q,
    pages,
    published,
    page,
  }: {
    q?: string;
    pages?: FaqPage[];
    published?: boolean;
    page: number;
  }) {
    const query = this.faqs
      .createQueryBuilder('f')
      .orderBy('f.position')
      .addOrderBy('f.createdAt')
      .skip((page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (q) {
      query.where('(f.question ILIKE :like OR f.questionFr ILIKE :like)', {
        like: escapeLike(q),
      });
    }
    // Any of the chosen pages.
    if (pages?.length) query.andWhere('f.pages && :pages', { pages });
    if (published !== undefined) {
      query.andWhere('f.published = :published', { published });
    }
    const [rows, total] = await query.getManyAndCount();
    return {
      items: rows.map((f) => this.details(f)),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async get(id: string) {
    return this.details(await this.find(id));
  }

  private apply(f: Faq, dto: FaqDto) {
    const questionFr = dto.questionFr ?? '';
    const answerFr = dto.answerFr ?? '';
    // Half a translation would show a French question over an English answer.
    if (Boolean(questionFr) !== Boolean(answerFr)) {
      throw new BadRequestException(
        'Enter both the French question and answer, or leave both empty.',
      );
    }
    f.question = dto.question;
    f.answer = dto.answer;
    f.questionFr = questionFr;
    f.answerFr = answerFr;
    f.pages = dto.pages;
    if (dto.published !== undefined) f.published = dto.published;
  }

  /** New FAQs go to the end of the list. */
  async create(dto: FaqDto) {
    const last = await this.faqs
      .createQueryBuilder('f')
      .select('MAX(f.position)', 'max')
      .getRawOne<{ max: number | null }>();
    const f = this.faqs.create({ position: (last?.max ?? -1) + 1 });
    this.apply(f, dto);
    return this.details(await this.faqs.save(f));
  }

  async update(id: string, dto: FaqDto) {
    const f = await this.find(id);
    this.apply(f, dto);
    return this.details(await this.faqs.save(f));
  }

  async remove(id: string) {
    await this.faqs.remove(await this.find(id));
  }

  /** Swaps with its neighbour in the full display order, then renumbers 0..n. */
  async move(id: string, direction: 'up' | 'down') {
    await this.find(id);
    await this.faqs.manager.transaction(async (em) => {
      const all = await em.find(Faq, {
        select: { id: true },
        order: { position: 'ASC', createdAt: 'ASC' },
      });
      const order = moved(
        all.map((f) => f.id),
        id,
        direction,
      );
      if (!order) return;
      for (const [position, fid] of order.entries()) {
        await em.update(Faq, fid, { position });
      }
    });
    return this.details(await this.find(id));
  }

  /** Public: one page's published FAQs, in display order. */
  async published(page: FaqPage) {
    const rows = await this.faqs
      .createQueryBuilder('f')
      .where('f.published = true')
      .andWhere(':page = ANY(f.pages)', { page })
      .orderBy('f.position')
      .addOrderBy('f.createdAt')
      .getMany();
    return rows.map((f) => ({
      id: f.id,
      question: f.question,
      answer: f.answer,
      questionFr: f.questionFr,
      answerFr: f.answerFr,
    }));
  }
}
