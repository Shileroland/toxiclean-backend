import { nextRunAfter } from './report-timing.js';

// 2026-12-08 is a Tuesday. 07:00Z is 08:00 in Lagos.
const now = new Date('2026-12-08T06:30:00Z');

describe('nextRunAfter', () => {
  it('sends daily at the next 08:00 WAT', () => {
    expect(
      nextRunAfter({ frequency: 'daily', day: null, time: '08:00' }, now),
    ).toEqual(new Date('2026-12-08T07:00:00Z'));
    expect(
      nextRunAfter({ frequency: 'daily', day: null, time: '07:00' }, now),
    ).toEqual(new Date('2026-12-09T06:00:00Z'));
  });

  it('sends weekly on the chosen weekday, a week on if today has passed', () => {
    expect(
      nextRunAfter({ frequency: 'weekly', day: 1, time: '08:00' }, now),
    ).toEqual(new Date('2026-12-14T07:00:00Z'));
    expect(
      nextRunAfter({ frequency: 'weekly', day: 2, time: '07:00' }, now),
    ).toEqual(new Date('2026-12-15T06:00:00Z'));
    expect(
      nextRunAfter({ frequency: 'weekly', day: 2, time: '09:00' }, now),
    ).toEqual(new Date('2026-12-08T08:00:00Z'));
  });

  it('sends monthly on the chosen date, rolling into the next year', () => {
    expect(
      nextRunAfter({ frequency: 'monthly', day: 1, time: '08:00' }, now),
    ).toEqual(new Date('2027-01-01T07:00:00Z'));
    expect(
      nextRunAfter({ frequency: 'monthly', day: 20, time: '08:00' }, now),
    ).toEqual(new Date('2026-12-20T07:00:00Z'));
  });

  it('uses the Lagos date near midnight UTC', () => {
    // 23:30Z on the 8th is 00:30 on the 9th (Wednesday) in Lagos.
    const late = new Date('2026-12-08T23:30:00Z');
    expect(
      nextRunAfter({ frequency: 'weekly', day: 3, time: '08:00' }, late),
    ).toEqual(new Date('2026-12-09T07:00:00Z'));
  });
});
