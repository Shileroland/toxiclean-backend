import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Product } from '../catalog/catalog.entity.js';
import type { Upload } from '../catalog/file-storage.js';
import { StorageService } from '../storage/storage.service.js';
import type { MsdsDto, MsdsReplaceDto } from './msds.dto.js';
import { MsdsDocument, type MsdsLanguage } from './msds.entity.js';
import { storePdf } from './pdf.js';

export const PAGE_SIZE = 10;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export type MsdsFilter = {
  q?: string;
  productIds?: string[];
  languages?: MsdsLanguage[];
  page: number;
};

type LinkedProduct = {
  id: string;
  name: string;
  sku: string;
  brand: string | null;
};

@Injectable()
export class MsdsService {
  constructor(
    @InjectRepository(MsdsDocument)
    private readonly docs: Repository<MsdsDocument>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly storage: StorageService,
  ) {}

  async options() {
    const rows = await this.docs.find({
      select: { id: true, name: true, language: true },
      order: { name: 'ASC' },
    });
    return rows.map(({ id, name, language }) => ({ id, name, language }));
  }

  /** Chemical products, for linking and filtering. */
  async productOptions() {
    const rows = await this.products.find({
      where: { category: 'chemicals' },
      relations: { brand: true },
      order: { name: 'ASC' },
    });
    return rows.map((p) => ({ ...this.linked(p), msdsId: p.msdsId }));
  }

  async page(filter: MsdsFilter) {
    const query = this.docs
      .createQueryBuilder('d')
      .orderBy('d.createdAt', 'DESC')
      .skip((filter.page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (filter.q) {
      query.andWhere(
        `(d.name ILIKE :like OR EXISTS (SELECT 1 FROM products p WHERE p."msdsId" = d.id AND p.name ILIKE :like))`,
        { like: escapeLike(filter.q) },
      );
    }
    if (filter.productIds?.length) {
      query.andWhere(
        `EXISTS (SELECT 1 FROM products p WHERE p."msdsId" = d.id AND p.id IN (:...productIds))`,
        { productIds: filter.productIds },
      );
    }
    if (filter.languages?.length) {
      query.andWhere('d.language IN (:...languages)', {
        languages: filter.languages,
      });
    }
    const [rows, total] = await query.getManyAndCount();
    const products = await this.productsOf(rows.map((d) => d.id));
    return {
      items: rows.map((d) => ({
        ...this.view(d),
        products: products.get(d.id) ?? [],
      })),
      total,
      page: filter.page,
      pageSize: PAGE_SIZE,
    };
  }

  async get(id: string) {
    const doc = await this.find(id);
    const products = await this.productsOf([doc.id]);
    return { ...this.view(doc), products: products.get(doc.id) ?? [] };
  }

  async create(dto: MsdsDto, file: Upload | undefined, createdByName: string) {
    await this.checkProducts(dto.productIds);
    const stored = await this.store(file);
    const doc = await this.docs.save(
      this.docs.create({
        name: dto.name,
        language: dto.language,
        revisionDate: dto.revisionDate ?? null,
        version: dto.version ?? '',
        regulatorReference: dto.regulatorReference ?? '',
        file: stored,
        folder: 'msds',
        createdByName: createdByName.slice(0, 120),
      }),
    );
    await this.link(doc.id, dto.productIds);
    return this.get(doc.id);
  }

  /** A new revision: the old file is deleted, the links stay. */
  async replace(id: string, dto: MsdsReplaceDto, file: Upload | undefined) {
    const doc = await this.find(id);
    const stored = await this.store(file);
    const old = { file: doc.file, folder: doc.folder };
    await this.docs.update(doc.id, {
      file: stored,
      folder: 'msds',
      language: dto.language,
      revisionDate: dto.revisionDate ?? null,
      version: dto.version ?? '',
    });
    await this.removeFile(old.folder, old.file);
    return this.get(doc.id);
  }

  async setProducts(id: string, productIds: string[]) {
    const doc = await this.find(id);
    await this.checkProducts(productIds);
    await this.link(doc.id, productIds);
    return this.get(doc.id);
  }

  /** Linked products are left without a sheet. */
  async remove(id: string) {
    const doc = await this.find(id);
    await this.docs.delete(doc.id);
    await this.removeFile(doc.folder, doc.file);
  }

  async open(id: string) {
    const doc = await this.find(id);
    const stream = await this.storage
      .get(`${doc.folder}/${doc.file.fileName}`, doc.file.storage)
      .catch(() => {
        throw new NotFoundException('The file is missing.');
      });
    return { file: doc.file, stream };
  }

  private async find(id: string) {
    const doc = await this.docs.findOne({ where: { id } });
    if (!doc) throw new NotFoundException('MSDS document not found.');
    return doc;
  }

  private store(file: Upload | undefined) {
    if (!file) throw new BadRequestException('Upload the MSDS as a PDF.');
    return storePdf(file, this.storage, 'msds', 'MSDS');
  }

  private removeFile(folder: string, file: MsdsDocument['file']) {
    return this.storage
      .delete(`${folder}/${file.fileName}`, file.storage)
      .catch(() => {});
  }

  private async checkProducts(ids: string[]) {
    if (!ids.length) return;
    const found = await this.products.find({
      where: { id: In(ids) },
      select: { id: true, category: true },
    });
    if (
      found.length !== ids.length ||
      found.some((p) => p.category !== 'chemicals')
    ) {
      throw new BadRequestException(
        'Only chemical products can be linked to an MSDS.',
      );
    }
  }

  /** Exactly `ids` point at the document afterwards. */
  private async link(id: string, ids: string[]) {
    const query = this.products
      .createQueryBuilder()
      .update()
      .set({ msdsId: null })
      .where('"msdsId" = :id', { id });
    if (ids.length) query.andWhere('id NOT IN (:...ids)', { ids });
    await query.execute();
    if (ids.length) await this.products.update({ id: In(ids) }, { msdsId: id });
  }

  private async productsOf(docIds: string[]) {
    const map = new Map<string, LinkedProduct[]>();
    if (!docIds.length) return map;
    const rows = await this.products.find({
      where: { msdsId: In(docIds) },
      relations: { brand: true },
      order: { name: 'ASC' },
    });
    for (const p of rows) {
      const list = map.get(p.msdsId!) ?? [];
      list.push(this.linked(p));
      map.set(p.msdsId!, list);
    }
    return map;
  }

  private linked(p: Product): LinkedProduct {
    return { id: p.id, name: p.name, sku: p.sku, brand: p.brand?.name ?? null };
  }

  private view(d: MsdsDocument) {
    return {
      id: d.id,
      name: d.name,
      language: d.language,
      revisionDate: d.revisionDate,
      version: d.version,
      regulatorReference: d.regulatorReference,
      file: {
        originalName: d.file.originalName,
        mimeType: d.file.mimeType,
        size: d.file.size,
      },
      createdByName: d.createdByName,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  }
}
