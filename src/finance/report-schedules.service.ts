import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { branchesOf } from '../catalog/inventory.service.js';
import { MailService } from '../mail/mail.service.js';
import { isAdmin, User } from '../users/user.entity.js';
import {
  COUNTRY_NAMES,
  PERIOD_LABELS,
  REPORT_TITLES,
  reportFile,
} from './report-export.js';
import type { ReportScheduleDto } from './report-schedule.dto.js';
import { BusinessReportsService } from './business-reports.service.js';
import { ReportSchedule, type ReportType } from './report-schedule.entity.js';
import { nextRunAfter, periodFor } from './report-timing.js';
import { ReportsService } from './reports.service.js';

const CHECK_EVERY_MS = 60_000;
const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
};
const FREQUENCY_LABELS = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

/** Scheduled email reports: saved in the admin, sent by a once-a-minute check. */
@Injectable()
export class ReportSchedulesService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ReportSchedulesService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @InjectRepository(ReportSchedule)
    private readonly schedules: Repository<ReportSchedule>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly reports: ReportsService,
    private readonly mail: MailService,
    private readonly business: BusinessReportsService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.runDue(), CHECK_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Admins who can receive reports, for the Recipients picker. */
  async recipients() {
    const rows = await this.users.find({
      where: { role: In(['admin', 'super_admin']), active: true },
      relations: { staffRole: true },
      order: { fullName: 'ASC' },
    });
    return rows.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.staffRole?.name ?? ROLE_LABELS[u.role] ?? u.role,
    }));
  }

  /** The schedules for these reports (one page's tabs). */
  async list(types: readonly ReportType[]) {
    const rows = await this.schedules.find({
      where: { reportType: In([...types]) },
      order: { createdAt: 'DESC' },
    });
    const ids = [...new Set(rows.flatMap((s) => s.recipientIds))];
    const users = ids.length ? await this.users.findBy({ id: In(ids) }) : [];
    const names = new Map(users.map((u) => [u.id, u.fullName]));
    return rows.map((s) => ({
      id: s.id,
      reportType: s.reportType,
      country: s.country,
      branch: s.branch,
      frequency: s.frequency,
      day: s.day,
      time: s.time,
      format: s.format,
      recipients: s.recipientIds
        .filter((id) => names.has(id))
        .map((id) => ({ id, fullName: names.get(id)! })),
      nextRunAt: s.nextRunAt,
      lastSentAt: s.lastSentAt,
      createdAt: s.createdAt,
    }));
  }

  async create(
    dto: ReportScheduleDto,
    createdByName: string,
    types: readonly ReportType[],
    now = new Date(),
  ) {
    if (!types.includes(dto.reportType)) {
      throw new BadRequestException('Choose a report.');
    }
    const branch = dto.branch ?? '';
    if (branch && !branchesOf(dto.country).includes(branch)) {
      throw new BadRequestException('Choose one of the country’s branches.');
    }
    const day = dto.frequency === 'daily' ? null : (dto.day ?? null);
    if (dto.frequency === 'weekly' && (day === null || day > 6)) {
      throw new BadRequestException('Choose the delivery day.');
    }
    if (dto.frequency === 'monthly' && (day === null || day < 1)) {
      throw new BadRequestException('Choose a date between 1 and 28.');
    }
    const admins = await this.users.findBy({ id: In(dto.recipientIds) });
    if (
      admins.length !== dto.recipientIds.length ||
      !admins.every((u) => isAdmin(u.role) && u.active !== false)
    ) {
      throw new BadRequestException('Recipients must be admin users.');
    }
    const timing = { frequency: dto.frequency, day, time: dto.time };
    const saved = await this.schedules.save(
      this.schedules.create({
        reportType: dto.reportType,
        country: dto.country,
        branch,
        ...timing,
        recipientIds: dto.recipientIds,
        format: dto.format,
        nextRunAt: nextRunAfter(timing, now),
        createdByName: createdByName.slice(0, 120),
      }),
    );
    return { id: saved.id, nextRunAt: saved.nextRunAt };
  }

  async remove(id: string, types: readonly ReportType[]) {
    const s = await this.schedules.findOneBy({ id });
    if (!s || !types.includes(s.reportType))
      throw new NotFoundException('Scheduled report not found.');
    await this.schedules.remove(s);
  }

  /**
   * Sends every report that is due. Each is claimed by moving its next run forward in a
   * locked transaction first, so two app instances never send the same one.
   */
  async runDue(now = new Date()) {
    if (this.running) return;
    this.running = true;
    try {
      const due = await this.db.transaction(async (em) => {
        const rows = await em
          .getRepository(ReportSchedule)
          .createQueryBuilder('s')
          .where('s.nextRunAt <= :now', { now })
          .setLock('pessimistic_write')
          .setOnLocked('skip_locked')
          .getMany();
        for (const s of rows) {
          await em.update(ReportSchedule, s.id, {
            nextRunAt: nextRunAfter(s, now),
            lastSentAt: now,
          });
        }
        return rows;
      });
      for (const s of due) await this.send(s, now);
    } catch (err) {
      this.logger.error(`Scheduled reports failed: ${String(err)}`);
    } finally {
      this.running = false;
    }
  }

  private async send(s: ReportSchedule, now: Date) {
    try {
      const users = await this.users.findBy({ id: In(s.recipientIds) });
      const recipients = users
        .filter((u) => isAdmin(u.role) && u.active !== false)
        .map((u) => ({ email: u.email, name: u.fullName }));
      if (!recipients.length) return;
      const period = periodFor(s.frequency);
      const generatedAt = now.toLocaleString('en-GB', {
        timeZone: 'Africa/Lagos',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      const file = await reportFile(
        this.reports,
        this.business,
        { type: s.reportType, country: s.country, branch: s.branch, period },
        s.format,
        generatedAt,
      );
      await this.mail.scheduledReport(
        recipients,
        {
          title: REPORT_TITLES[s.reportType],
          country: COUNTRY_NAMES[s.country],
          branch: s.branch || 'All Branches',
          period: PERIOD_LABELS[period],
          frequency: FREQUENCY_LABELS[s.frequency],
        },
        file,
      );
    } catch (err) {
      this.logger.error(`Scheduled report ${s.id} failed: ${String(err)}`);
    }
  }
}
