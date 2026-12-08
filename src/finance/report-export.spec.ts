import { toCsv, toPdf } from './report-export.js';

const req = {
  type: 'vendors' as const,
  country: 'BJ' as const,
  branch: '',
  period: 'last_month' as const,
};
const rows = [
  ['Vendor / Supplier', 'Total Paid', 'Outstanding Balance'],
  ['=HYPERLINK("x")', 1500, 0],
  ['Société, Ltd', 200.5, 10],
];

describe('report files', () => {
  it('writes a safe CSV with the report details first', () => {
    const csv = toCsv(req, rows).toString('utf8');
    expect(
      csv.startsWith(
        '﻿Report,Vendor Spend\r\nCountry,Benin Republic\r\nBranch,All Branches\r\nPeriod,Last Month\r\nCurrency,XOF',
      ),
    ).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",1500,0`);
    expect(csv).toContain('"Société, Ltd",200.5,10');
  });

  it('writes a PDF', async () => {
    const pdf = await toPdf(req, rows, '8 Dec 2026, 08:00');
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
