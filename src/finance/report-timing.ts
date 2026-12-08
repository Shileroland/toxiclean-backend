import type { Period } from './periods.js';
import type { ReportFrequency } from './report-schedule.entity.js';

const WAT_OFFSET_MS = 60 * 60 * 1000;

type Timing = { frequency: ReportFrequency; day: number | null; time: string };

/**
 * The first delivery strictly after `now`. West Africa Time is UTC+1 all year, so the
 * maths runs on a shifted clock and shifts back.
 */
export function nextRunAfter({ frequency, day, time }: Timing, now: Date) {
  const [hh, mm] = time.split(':').map(Number);
  const wat = new Date(now.getTime() + WAT_OFFSET_MS);
  const at = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d, hh, mm) - WAT_OFFSET_MS);
  const [y, m, d] = [wat.getUTCFullYear(), wat.getUTCMonth(), wat.getUTCDate()];

  if (frequency === 'monthly') {
    const dom = day ?? 1;
    const thisMonth = at(y, m, dom);
    return thisMonth > now ? thisMonth : at(y, m + 1, dom);
  }
  if (frequency === 'weekly') {
    const ahead = ((day ?? 1) - wat.getUTCDay() + 7) % 7;
    const candidate = at(y, m, d + ahead);
    return candidate > now ? candidate : at(y, m, d + ahead + 7);
  }
  const today = at(y, m, d);
  return today > now ? today : at(y, m, d + 1);
}

/** What each email covers: month to date, or the whole of last month for monthly ones. */
export const periodFor = (frequency: ReportFrequency): Period =>
  frequency === 'monthly' ? 'last_month' : 'this_month';
