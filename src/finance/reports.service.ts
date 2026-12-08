import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type SelectQueryBuilder } from 'typeorm';
import { todayInWat } from '../bookings/bookings.service.js';
import { PAID } from './expenses.service.js';
import {
  Expense,
  type ExpenseCategory,
  ExpensePayment,
  type FinanceCountry,
  Income,
  type IncomeSource,
} from './finance.entity.js';
import { type Period, periodRange } from './periods.js';

type Filters = { country: FinanceCountry; branch?: string; period: Period };

/** Stock bought and the cost of what was sold; every other category is operating. */
const COST_OF_GOODS: readonly ExpenseCategory[] = [
  'cost_of_goods_sold',
  'inventory_purchase',
];

export type Bucket = { label: string; from: string; to: string };

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/**
 * The chart's columns: weeks of the month (days 1–7, 8–14, …), the months of a quarter or
 * year, or, for all time, the years from the first record to today.
 */
export function chartBuckets(
  period: Period,
  firstDate: string | null,
  today = todayInWat(),
): Bucket[] {
  const range = periodRange(period, today);
  if (!range) {
    const first = Number((firstDate ?? today).slice(0, 4));
    const last = Number(today.slice(0, 4));
    return Array.from({ length: last - first + 1 }, (_, i) => ({
      label: String(first + i),
      from: `${first + i}-01-01`,
      to: `${first + i}-12-31`,
    }));
  }
  const y = Number(range.from.slice(0, 4));
  const m = Number(range.from.slice(5, 7)) - 1;
  if (period === 'this_month' || period === 'last_month') {
    const lastDay = Number(range.to.slice(8, 10));
    return Array.from({ length: Math.ceil(lastDay / 7) }, (_, i) => ({
      label: `Week ${i + 1}`,
      from: iso(y, m, i * 7 + 1),
      to: iso(y, m, Math.min((i + 1) * 7, lastDay)),
    }));
  }
  const months = period === 'this_quarter' ? 3 : 12;
  return Array.from({ length: months }, (_, i) => ({
    label: MONTHS[(m + i) % 12],
    from: iso(y, m + i, 1),
    to: iso(y, m + i + 1, 0),
  }));
}

const sum = (rows: { amount: number }[]) =>
  rows.reduce((total, r) => total + r.amount, 0);

/** Adds up dated amounts into the chart's columns. */
export function intoBuckets(
  buckets: Bucket[],
  rows: { date: string; amount: number }[],
) {
  return buckets.map((b) =>
    rows
      .filter((r) => r.date >= b.from && r.date <= b.to)
      .reduce((sum, r) => sum + r.amount, 0),
  );
}

/** Finance Reports: figures for one country, optionally one branch, over a period. */
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Income) private readonly incomes: Repository<Income>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(ExpensePayment)
    private readonly payments: Repository<ExpensePayment>,
  ) {}

  private scoped<T extends Income | Expense>(
    query: SelectQueryBuilder<T>,
    alias: string,
    { country, branch, period }: Filters,
  ) {
    const range = periodRange(period);
    query.where(`${alias}.country = :country`, { country });
    if (range) query.andWhere(`${alias}.date BETWEEN :from AND :to`, range);
    if (branch) query.andWhere(`${alias}.branch = :branch`, { branch });
    return query;
  }

  /** Totals per day and per group (income source or expense category). */
  private async daily<T extends Income | Expense>(
    repo: Repository<T>,
    alias: string,
    group: string,
    filters: Filters,
  ) {
    const rows = await this.scoped(
      repo.createQueryBuilder(alias),
      alias,
      filters,
    )
      .select(`TO_CHAR(${alias}.date, 'YYYY-MM-DD')`, 'date')
      .addSelect(`${alias}.${group}`, 'group')
      .addSelect(`SUM(${alias}.amount)`, 'amount')
      .groupBy(`${alias}.date`)
      .addGroupBy(`${alias}.${group}`)
      .getRawMany<{ date: string; group: string; amount: string }>();
    return rows.map((r) => ({
      date: r.date,
      group: r.group,
      amount: Number(r.amount),
    }));
  }

  /** Revenue (income recorded) against expenses (incurred) in the period. */
  async profitAndLoss(filters: Filters) {
    const [income, expenses] = await Promise.all([
      this.daily(this.incomes, 'i', 'source', filters),
      this.daily(this.expenses, 'e', 'category', filters),
    ]);
    const bySource = (source: IncomeSource) =>
      sum(income.filter((r) => r.group === source));
    const isCost = (r: { group: string }) =>
      (COST_OF_GOODS as readonly string[]).includes(r.group);

    const revenue = sum(income);
    const spent = sum(expenses);
    const first = [...income, ...expenses].map((r) => r.date).sort()[0];
    const buckets = chartBuckets(filters.period, first ?? null);
    const revenueByBucket = intoBuckets(buckets, income);
    const expensesByBucket = intoBuckets(buckets, expenses);

    return {
      summary: { revenue, expenses: spent, net: revenue - spent },
      chart: buckets.map((b, i) => ({
        label: b.label,
        revenue: revenueByBucket[i],
        expenses: expensesByBucket[i],
      })),
      breakdown: {
        serviceRevenue: bySource('services'),
        productRevenue: bySource('product_sales'),
        otherIncome: bySource('other'),
        costOfGoodsSold: sum(expenses.filter(isCost)),
        operatingExpenses: sum(expenses.filter((r) => !isCost(r))),
      },
    };
  }

  /**
   * Expense payments made in the period (by payment date), sorted into payroll, supplier
   * payments (an expense with a vendor) and other operating costs.
   */
  private async outflows({ country, branch, period }: Filters) {
    const range = periodRange(period);
    const query = this.payments
      .createQueryBuilder('p')
      .innerJoin('p.expense', 'e')
      .where('e.country = :country', { country });
    if (range) query.andWhere('p.date BETWEEN :from AND :to', range);
    if (branch) query.andWhere('e.branch = :branch', { branch });
    const rows = await query
      .select(`TO_CHAR(p.date, 'YYYY-MM-DD')`, 'date')
      .addSelect(
        `CASE WHEN e.category = 'payroll' THEN 'payroll' WHEN e."supplierId" IS NOT NULL THEN 'suppliers' ELSE 'operating' END`,
        'group',
      )
      .addSelect('SUM(p.amount)', 'amount')
      .groupBy('p.date')
      .addGroupBy('"group"')
      .getRawMany<{ date: string; group: string; amount: string }>();
    return rows.map((r) => ({
      date: r.date,
      group: r.group as 'payroll' | 'suppliers' | 'operating',
      amount: Number(r.amount),
    }));
  }

  /** Money received (income) against money paid out (expense payments) in the period. */
  async cashFlow(filters: Filters) {
    const [inflows, outflows] = await Promise.all([
      this.daily(this.incomes, 'i', 'source', filters),
      this.outflows(filters),
    ]);
    const cashIn = sum(inflows);
    const cashOut = sum(outflows);
    const first = [...inflows, ...outflows].map((r) => r.date).sort()[0];
    const buckets = chartBuckets(filters.period, first ?? null);
    const inByBucket = intoBuckets(buckets, inflows);
    const outByBucket = intoBuckets(buckets, outflows);
    const group = <T extends { group: string; amount: number }>(
      rows: T[],
      g: string,
    ) => sum(rows.filter((r) => r.group === g));

    return {
      summary: { inflows: cashIn, outflows: cashOut, net: cashIn - cashOut },
      chart: buckets.map((b, i) => ({
        label: b.label,
        inflows: inByBucket[i],
        outflows: outByBucket[i],
      })),
      breakdown: {
        customerPayments: group(inflows, 'services'),
        productPayments: group(inflows, 'product_sales'),
        otherCashIn: group(inflows, 'other'),
        supplierPayments: group(outflows, 'suppliers'),
        operatingExpenses: group(outflows, 'operating'),
        payroll: group(outflows, 'payroll'),
      },
    };
  }

  /**
   * Expenses incurred in the period per category, largest first, with what is still unpaid
   * on them. A payment beyond an expense's amount doesn't reduce another's balance.
   */
  async expensesByCategory(filters: Filters) {
    const rows = await this.scoped(
      this.expenses.createQueryBuilder('e'),
      'e',
      filters,
    )
      .select('e.category', 'category')
      .addSelect('SUM(e.amount)', 'amount')
      .addSelect(`SUM(LEAST(${PAID}, e.amount))`, 'paid')
      .groupBy('e.category')
      .getRawMany<{
        category: ExpenseCategory;
        amount: string;
        paid: string;
      }>();
    const categories = rows
      .map((r) => ({
        category: r.category,
        amount: Number(r.amount),
        paid: Number(r.paid),
      }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const total = sum(categories);
    const top = categories[0];

    return {
      summary: {
        total,
        outstanding: total - categories.reduce((t, r) => t + r.paid, 0),
        highest: top
          ? {
              category: top.category,
              amount: top.amount,
              share: top.amount / total,
            }
          : null,
      },
      categories: categories.map(({ category, amount }) => ({
        category,
        amount,
      })),
    };
  }

  /**
   * Suppliers billed in the period (by expense date): what has been paid against those
   * expenses and what is still owed, biggest spend first.
   */
  async vendorSpend(filters: Filters) {
    const rows = await this.scoped(
      this.expenses.createQueryBuilder('e'),
      'e',
      filters,
    )
      .innerJoin('e.supplier', 's')
      .select('s.id', 'id')
      .addSelect('s.name', 'name')
      .addSelect('SUM(e.amount)', 'billed')
      .addSelect(`SUM(LEAST(${PAID}, e.amount))`, 'paid')
      .groupBy('s.id')
      .addGroupBy('s.name')
      .getRawMany<{ id: string; name: string; billed: string; paid: string }>();
    const vendors = rows
      .map((r) => ({
        id: r.id,
        name: r.name,
        paid: Number(r.paid),
        outstanding: Number(r.billed) - Number(r.paid),
      }))
      .sort((a, b) => b.paid - a.paid || b.outstanding - a.outstanding);
    const paid = vendors.reduce((t, v) => t + v.paid, 0);
    const outstanding = vendors.reduce((t, v) => t + v.outstanding, 0);
    return {
      summary: { spend: paid, vendors: vendors.length, outstanding },
      vendors,
    };
  }
}
