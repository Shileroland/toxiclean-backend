import {
  chartBuckets,
  intoBuckets,
  ReportsService,
} from './reports.service.js';

describe('chartBuckets', () => {
  it('splits a month into weeks of seven days, the last one short', () => {
    const weeks = chartBuckets('this_month', null, '2026-12-08');
    expect(weeks.map((w) => w.label)).toEqual([
      'Week 1',
      'Week 2',
      'Week 3',
      'Week 4',
      'Week 5',
    ]);
    expect(weeks[0]).toMatchObject({ from: '2026-12-01', to: '2026-12-07' });
    expect(weeks[4]).toMatchObject({ from: '2026-12-29', to: '2026-12-31' });
    // February 2026 has 28 days: exactly four weeks.
    expect(chartBuckets('last_month', null, '2026-03-10')).toHaveLength(4);
  });

  it('uses months for a quarter or year, and years for all time', () => {
    expect(
      chartBuckets('this_quarter', null, '2026-11-15').map((b) => b.label),
    ).toEqual(['Oct', 'Nov', 'Dec']);
    const year = chartBuckets('this_year', null, '2026-11-15');
    expect(year).toHaveLength(12);
    expect(year[1]).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
    expect(
      chartBuckets('all', '2024-06-01', '2026-11-15').map((b) => b.label),
    ).toEqual(['2024', '2025', '2026']);
  });

  it('adds dated amounts into their columns', () => {
    const weeks = chartBuckets('this_month', null, '2026-12-08');
    expect(
      intoBuckets(weeks, [
        { date: '2026-12-01', amount: 100 },
        { date: '2026-12-07', amount: 50 },
        { date: '2026-12-08', amount: 20 },
        { date: '2026-12-31', amount: 5 },
      ]),
    ).toEqual([150, 20, 0, 0, 5]);
  });
});

describe('ReportsService.profitAndLoss', () => {
  const repo = (rows: object[]) => {
    const query = {
      innerJoin: () => query,
      where: () => query,
      andWhere: () => query,
      select: () => query,
      addSelect: () => query,
      groupBy: () => query,
      addGroupBy: () => query,
      getRawMany: () => Promise.resolve(rows),
    };
    return { createQueryBuilder: () => query };
  };

  it('sorts revenue by source and expenses into cost of goods and operating', async () => {
    const service = new ReportsService(
      repo([
        { date: '2026-12-02', group: 'services', amount: '1850000' },
        { date: '2026-12-09', group: 'product_sales', amount: '520000' },
        { date: '2026-12-09', group: 'other', amount: '80000' },
      ]) as never,
      repo([
        { date: '2026-12-03', group: 'inventory_purchase', amount: '300000' },
        { date: '2026-12-03', group: 'cost_of_goods_sold', amount: '120000' },
        { date: '2026-12-10', group: 'payroll', amount: '900000' },
      ]) as never,
      repo([]) as never,
    );
    const r = await service.profitAndLoss({ country: 'NG', period: 'all' });
    expect(r.summary).toEqual({
      revenue: 2_450_000,
      expenses: 1_320_000,
      net: 1_130_000,
    });
    expect(r.breakdown).toEqual({
      serviceRevenue: 1_850_000,
      productRevenue: 520_000,
      otherIncome: 80_000,
      costOfGoodsSold: 420_000,
      operatingExpenses: 900_000,
    });
    // Every amount lands in exactly one column, whatever today's date.
    const total = (key: 'revenue' | 'expenses') =>
      r.chart.reduce((sum, c) => sum + c[key], 0);
    expect([total('revenue'), total('expenses')]).toEqual([
      2_450_000, 1_320_000,
    ]);
  });
});

describe('ReportsService.cashFlow', () => {
  const repo = (rows: object[]) => {
    const query = {
      innerJoin: () => query,
      where: () => query,
      andWhere: () => query,
      select: () => query,
      addSelect: () => query,
      groupBy: () => query,
      addGroupBy: () => query,
      getRawMany: () => Promise.resolve(rows),
    };
    return { createQueryBuilder: () => query };
  };

  it('sets money received against payments made, by kind', async () => {
    const service = new ReportsService(
      repo([
        { date: '2026-12-02', group: 'services', amount: '2370000' },
        { date: '2026-12-09', group: 'product_sales', amount: '185000' },
        { date: '2026-12-09', group: 'other', amount: '80000' },
      ]) as never,
      repo([]) as never,
      repo([
        { date: '2026-12-03', group: 'suppliers', amount: '540000' },
        { date: '2026-12-10', group: 'operating', amount: '620000' },
        { date: '2026-12-28', group: 'payroll', amount: '250000' },
      ]) as never,
    );
    const r = await service.cashFlow({ country: 'NG', period: 'all' });
    expect(r.summary).toEqual({
      inflows: 2_635_000,
      outflows: 1_410_000,
      net: 1_225_000,
    });
    expect(r.breakdown).toEqual({
      customerPayments: 2_370_000,
      productPayments: 185_000,
      otherCashIn: 80_000,
      supplierPayments: 540_000,
      operatingExpenses: 620_000,
      payroll: 250_000,
    });
  });
});

describe('ReportsService.expensesByCategory', () => {
  const repo = (rows: object[]) => {
    const query = {
      where: () => query,
      andWhere: () => query,
      select: () => query,
      addSelect: () => query,
      groupBy: () => query,
      getRawMany: () => Promise.resolve(rows),
    };
    return { createQueryBuilder: () => query };
  };
  const service = (rows: object[]) =>
    new ReportsService(
      repo([]) as never,
      repo(rows) as never,
      repo([]) as never,
    );

  it('lists categories largest first, with the top one and what is unpaid', async () => {
    const r = await service([
      { category: 'transport', amount: '130000', paid: '130000' },
      { category: 'payroll', amount: '420000', paid: '200000' },
      { category: 'marketing', amount: '110000', paid: '0' },
    ]).expensesByCategory({ country: 'NG', period: 'this_month' });
    expect(r.categories.map((c) => c.category)).toEqual([
      'payroll',
      'transport',
      'marketing',
    ]);
    expect(r.summary).toEqual({
      total: 660_000,
      outstanding: 330_000,
      highest: { category: 'payroll', amount: 420_000, share: 420 / 660 },
    });
  });

  it('has no top category when nothing was spent', async () => {
    const r = await service([]).expensesByCategory({
      country: 'NG',
      period: 'this_month',
    });
    expect(r).toEqual({
      summary: { total: 0, outstanding: 0, highest: null },
      categories: [],
    });
  });
});

describe('ReportsService.vendorSpend', () => {
  const repo = (rows: object[]) => {
    const query = {
      innerJoin: () => query,
      where: () => query,
      andWhere: () => query,
      select: () => query,
      addSelect: () => query,
      groupBy: () => query,
      addGroupBy: () => query,
      getRawMany: () => Promise.resolve(rows),
    };
    return { createQueryBuilder: () => query };
  };

  it('totals what was paid and is owed per vendor, biggest spend first', async () => {
    const service = new ReportsService(
      repo([]) as never,
      repo([
        { id: 'b', name: 'Creative Hub', billed: '195000', paid: '55000' },
        { id: 'a', name: 'Apex Supplies', billed: '360000', paid: '360000' },
      ]) as never,
      repo([]) as never,
    );
    const r = await service.vendorSpend({ country: 'NG', period: 'all' });
    expect(r.vendors).toEqual([
      { id: 'a', name: 'Apex Supplies', paid: 360_000, outstanding: 0 },
      { id: 'b', name: 'Creative Hub', paid: 55_000, outstanding: 140_000 },
    ]);
    expect(r.summary).toEqual({
      spend: 415_000,
      vendors: 2,
      outstanding: 140_000,
    });
  });
});
