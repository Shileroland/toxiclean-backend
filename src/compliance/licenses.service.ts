import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { todayInWat } from '../bookings/bookings.service.js';
import type { StoredFile } from '../catalog/catalog.entity.js';
import type { Upload } from '../catalog/file-storage.js';
import { StorageService } from '../storage/storage.service.js';
import type { LicenseDto } from './license.dto.js';
import { CompanyLicense, type LicenseCountry } from './license.entity.js';
import { storePdf } from './pdf.js';

export const PAGE_SIZE = 10;
/** Licenses ending within this many days are "expiring soon". */
export const EXPIRING_DAYS = 30;
export const LICENSE_STATUSES = ['active', 'expiring', 'expired'] as const;
export type LicenseStatus = (typeof LICENSE_STATUSES)[number];

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function licenseStatus(
  expiry: string,
  today = todayInWat(),
): LicenseStatus {
  if (expiry < today) return 'expired';
  if (expiry <= addDays(today, EXPIRING_DAYS)) return 'expiring';
  return 'active';
}

export type LicenseFilter = {
  country: LicenseCountry;
  q?: string;
  statuses?: LicenseStatus[];
  page: number;
};

@Injectable()
export class LicensesService {
  constructor(
    @InjectRepository(CompanyLicense)
    private readonly licenses: Repository<CompanyLicense>,
    private readonly storage: StorageService,
  ) {}

  /** Soonest expiry first, so what needs renewing is at the top. */
  async page(filter: LicenseFilter) {
    const today = todayInWat();
    const soon = addDays(today, EXPIRING_DAYS);
    const query = this.licenses
      .createQueryBuilder('l')
      .where('l.country = :country', { country: filter.country })
      .orderBy('l.expiryDate', 'ASC')
      .addOrderBy('l.name', 'ASC')
      .skip((filter.page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE);
    if (filter.q) {
      query.andWhere(
        '(l.name ILIKE :like OR l.number ILIKE :like OR l.issuingAuthority ILIKE :like)',
        { like: escapeLike(filter.q) },
      );
    }
    if (filter.statuses?.length && filter.statuses.length < 3) {
      const parts = filter.statuses.map((s) =>
        s === 'expired'
          ? 'l.expiryDate < :today'
          : s === 'expiring'
            ? '(l.expiryDate >= :today AND l.expiryDate <= :soon)'
            : 'l.expiryDate > :soon',
      );
      query.andWhere(`(${parts.join(' OR ')})`, { today, soon });
    }
    const [rows, total] = await query.getManyAndCount();
    return {
      items: rows.map((l) => this.view(l, today)),
      total,
      page: filter.page,
      pageSize: PAGE_SIZE,
    };
  }

  async get(id: string) {
    return this.view(await this.find(id));
  }

  async create(
    dto: LicenseDto,
    file: Upload | undefined,
    createdByName: string,
  ) {
    this.checkDates(dto);
    await this.checkNumber(dto);
    const document = file ? await this.store(file) : null;
    const saved = await this.licenses.save(
      this.licenses.create({
        ...this.fields(dto),
        document,
        createdByName: createdByName.slice(0, 120),
      }),
    );
    return this.get(saved.id);
  }

  async update(id: string, dto: LicenseDto, file: Upload | undefined) {
    const license = await this.find(id);
    this.checkDates(dto);
    await this.checkNumber(dto, license.id);
    const old = license.document;
    const document = file
      ? await this.store(file)
      : dto.removeDocument
        ? null
        : old;
    await this.licenses.update(license.id, { ...this.fields(dto), document });
    if (old && document !== old) await this.removeFile(old);
    return this.get(license.id);
  }

  async remove(id: string) {
    const license = await this.find(id);
    await this.licenses.delete(license.id);
    if (license.document) await this.removeFile(license.document);
  }

  async open(id: string) {
    const { document } = await this.find(id);
    if (!document) throw new NotFoundException('No document uploaded.');
    const stream = await this.storage
      .get(`licenses/${document.fileName}`, document.storage)
      .catch(() => {
        throw new NotFoundException('The file is missing.');
      });
    return { file: document, stream };
  }

  private fields(dto: LicenseDto) {
    return {
      name: dto.name,
      number: dto.number,
      issuingAuthority: dto.issuingAuthority,
      country: dto.country,
      issueDate: dto.issueDate,
      expiryDate: dto.expiryDate,
    };
  }

  private async find(id: string) {
    const license = await this.licenses.findOne({ where: { id } });
    if (!license) throw new NotFoundException('License not found.');
    return license;
  }

  private checkDates(dto: LicenseDto) {
    if (dto.expiryDate <= dto.issueDate) {
      throw new BadRequestException(
        'The expiry date must be after the issue date.',
      );
    }
  }

  /** The same number twice in a country is almost certainly a duplicate entry. */
  private async checkNumber(dto: LicenseDto, exceptId?: string) {
    const clash = await this.licenses
      .createQueryBuilder('l')
      .where('l.country = :country AND LOWER(l.number) = LOWER(:number)', {
        country: dto.country,
        number: dto.number,
      })
      .getOne();
    if (clash && clash.id !== exceptId) {
      throw new ConflictException(
        `${clash.name} already uses this license number.`,
      );
    }
  }

  private store(file: Upload) {
    return storePdf(file, this.storage, 'licenses', 'supporting document');
  }

  private removeFile(file: StoredFile) {
    return this.storage
      .delete(`licenses/${file.fileName}`, file.storage)
      .catch(() => {});
  }

  private view(l: CompanyLicense, today = todayInWat()) {
    return {
      id: l.id,
      name: l.name,
      number: l.number,
      issuingAuthority: l.issuingAuthority,
      country: l.country,
      issueDate: l.issueDate,
      expiryDate: l.expiryDate,
      status: licenseStatus(l.expiryDate, today),
      document: l.document && {
        originalName: l.document.originalName,
        mimeType: l.document.mimeType,
        size: l.document.size,
      },
      createdByName: l.createdByName,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    };
  }
}
