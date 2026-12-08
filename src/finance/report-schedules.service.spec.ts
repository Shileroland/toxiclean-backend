import { BadRequestException } from '@nestjs/common';
import {
  BUSINESS_REPORT_TYPES,
  FINANCE_REPORT_TYPES,
} from './report-schedule.entity.js';
import { ReportSchedulesService } from './report-schedules.service.js';

const ADMIN = '00000000-0000-4000-8000-000000000001';
const CUSTOMER = '00000000-0000-4000-8000-000000000002';

describe('ReportSchedulesService.create', () => {
  const users = [
    { id: ADMIN, role: 'admin' },
    { id: CUSTOMER, role: 'customer' },
  ];
  const service = () =>
    new ReportSchedulesService(
      {
        create: (x: object) => ({ ...x }),
        save: (x: object) => Promise.resolve({ ...x, id: 'new' }),
      } as never,
      {
        findBy: ({ id }: { id: { _value: string[] } }) =>
          Promise.resolve(users.filter((u) => id._value.includes(u.id))),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
  const base = {
    reportType: 'profit-loss' as const,
    country: 'NG' as const,
    frequency: 'weekly' as const,
    day: 1,
    time: '08:00',
    recipientIds: [ADMIN],
    format: 'pdf' as const,
  };
  const now = new Date('2026-12-08T06:30:00Z');

  it('schedules the first send', async () => {
    const s = await service().create(base, 'Daniel', FINANCE_REPORT_TYPES, now);
    expect(s.nextRunAt).toEqual(new Date('2026-12-14T07:00:00Z'));
  });

  it('only sends to admins, valid branches and valid days', async () => {
    const reject = (dto: object) =>
      expect(
        service().create({ ...base, ...dto }, 'D', FINANCE_REPORT_TYPES, now),
      ).rejects.toBeInstanceOf(BadRequestException);
    await reject({ recipientIds: [ADMIN, CUSTOMER] });
    await reject({ branch: 'Cotonou Branch' });
    await reject({ day: 7 });
    await reject({ frequency: 'monthly', day: 0 });
  });

  it('keeps each page to its own reports', async () => {
    await expect(
      service().create(base, 'D', BUSINESS_REPORT_TYPES, now),
    ).rejects.toBeInstanceOf(BadRequestException);
    const s = await service().create(
      { ...base, reportType: 'inventory' },
      'D',
      BUSINESS_REPORT_TYPES,
      now,
    );
    expect(s.id).toBe('new');
  });
});
