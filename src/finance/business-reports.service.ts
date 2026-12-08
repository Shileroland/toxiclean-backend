import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { todayInWat } from '../bookings/bookings.service.js';
import {
  type ProductCategory,
  PRODUCT_CATEGORIES,
} from '../catalog/catalog.entity.js';
import { stockStatus } from '../catalog/inventory.service.js';
import type { FinanceCountry, IncomeSource } from './finance.entity.js';
import { type Period, periodRange } from './periods.js';
import { type Bucket, chartBuckets } from './reports.service.js';

export type BusinessFilters = {
  country: FinanceCountry;
  branch?: string;
  period: Period;
};

type Range = { from: string; to: string } | null;

/** A timestamp's calendar day in West Africa Time, YYYY-MM-DD. */
const watDay = (column: string) =>
  `TO_CHAR(${column} AT TIME ZONE 'Africa/Lagos', 'YYYY-MM-DD')`;

const inRange = (day: string | null, range: Range) =>
  day !== null && (!range || (day >= range.from && day <= range.to));

const inBucket = (day: string | null, b: Bucket) =>
  day !== null && day >= b.from && day <= b.to;

const firstDay = (days: (string | null)[]) =>
  days.filter((d): d is string => d !== null).sort()[0] ?? null;

const share = (part: number, whole: number) => (whole ? part / whole : 0);

/** Bookings that finished the work, including those needing another visit. */
const DONE = ['completed', 'follow_up_required'];

// ---------------------------------------------------------------------------
// Revenue

export type IncomeRow = {
  date: string;
  source: IncomeSource;
  branch: string | null;
  amount: number;
};

export function summarizeRevenue(
  rows: IncomeRow[],
  period: Period,
  today = todayInWat(),
) {
  const total = (pick: (r: IncomeRow) => boolean) =>
    rows.filter(pick).reduce((t, r) => t + r.amount, 0);
  const services = total((r) => r.source === 'services');
  const products = total((r) => r.source === 'product_sales');
  const other = total((r) => r.source === 'other');
  const buckets = chartBuckets(
    period,
    firstDay(rows.map((r) => r.date)),
    today,
  );

  const names = [...new Set(rows.map((r) => r.branch ?? ''))];
  const branches = names
    .map((name) => {
      const mine = (source: IncomeSource) =>
        total((r) => (r.branch ?? '') === name && r.source === source);
      const row = {
        branch: name || 'No branch',
        services: mine('services'),
        products: mine('product_sales'),
        other: mine('other'),
      };
      return { ...row, total: row.services + row.products + row.other };
    })
    .sort((a, b) => b.total - a.total);

  return {
    summary: { total: services + products + other, services, products, other },
    chart: buckets.map((b) => ({
      label: b.label,
      revenue: total((r) => inBucket(r.date, b)),
    })),
    branches,
  };
}

// ---------------------------------------------------------------------------
// Bookings

export type BookingRow = {
  id: number;
  createdDay: string;
  completedDay: string | null;
  /** Hours from request to completion; null until completed. */
  hoursToComplete: number | null;
  status: string;
  /** The customer booked before (same email). */
  repeat: boolean;
  fumigators: { id: string; name: string }[];
};

export function summarizeBookings(
  rows: BookingRow[],
  period: Period,
  today = todayInWat(),
) {
  const range = periodRange(period, today);
  const created = rows.filter((r) => inRange(r.createdDay, range));
  const completedInPeriod = rows.filter(
    (r) => DONE.includes(r.status) && inRange(r.completedDay, range),
  );
  const done = created.filter((r) => DONE.includes(r.status));
  const timed = completedInPeriod.filter((r) => r.hoursToComplete !== null);
  const avgDays = timed.length
    ? timed.reduce((t, r) => t + r.hoursToComplete!, 0) / timed.length / 24
    : null;
  const recurring = created.filter((r) => r.repeat).length;
  const buckets = chartBuckets(
    period,
    firstDay(rows.map((r) => r.createdDay)),
    today,
  );

  const people = new Map<
    string,
    { id: string; name: string; assigned: number; completed: number }
  >();
  for (const r of created) {
    for (const f of r.fumigators) {
      const p = people.get(f.id) ?? { ...f, assigned: 0, completed: 0 };
      p.assigned += 1;
      if (DONE.includes(r.status)) p.completed += 1;
      people.set(f.id, p);
    }
  }

  return {
    summary: {
      total: created.length,
      averageCompletionDays:
        avgDays === null ? null : Math.round(avgDays * 10) / 10,
      completionRate: share(done.length, created.length),
    },
    chart: buckets.map((b) => ({
      label: b.label,
      total: created.filter((r) => inBucket(r.createdDay, b)).length,
      completed: completedInPeriod.filter((r) => inBucket(r.completedDay, b))
        .length,
    })),
    types: { oneOff: created.length - recurring, recurring },
    fumigators: [...people.values()].sort(
      (a, b) =>
        b.assigned - a.assigned ||
        b.completed - a.completed ||
        a.name.localeCompare(b.name),
    ),
  };
}

// ---------------------------------------------------------------------------
// Inventory

export type StockRow = {
  product: string;
  category: ProductCategory;
  price: number | null;
  location: string;
  onHand: number;
  reserved: number;
  reorderLevel: number | null;
};

export function summarizeInventory(
  stock: StockRow[],
  movement: { product: string; units: number }[],
) {
  const valued = stock.map((s) => ({
    ...s,
    available: s.onHand - s.reserved,
    value: Math.max(0, s.onHand) * (s.price ?? 0),
    status: stockStatus(s.onHand - s.reserved, s.reorderLevel),
  }));
  const totalValue = valued.reduce((t, s) => t + s.value, 0);
  const categories = PRODUCT_CATEGORIES.map((category) => {
    const value = valued
      .filter((s) => s.category === category)
      .reduce((t, s) => t + s.value, 0);
    return { category, value, share: share(value, totalValue) };
  })
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const reorder = valued
    .filter((s) => s.status !== 'in_stock')
    .sort(
      (a, b) =>
        Number(b.status === 'out_of_stock') -
          Number(a.status === 'out_of_stock') ||
        a.available - b.available ||
        a.product.localeCompare(b.product),
    )
    .map((s) => ({
      product: s.product,
      location: s.location,
      available: s.available,
      reorderLevel: s.reorderLevel,
      status: s.status,
    }));

  return {
    summary: {
      totalValue,
      outOfStock: valued.filter((s) => s.status === 'out_of_stock').length,
      lowStock: valued.filter((s) => s.status === 'low_stock').length,
    },
    movement: movement
      .filter((m) => m.units > 0)
      .sort((a, b) => b.units - a.units || a.product.localeCompare(b.product))
      .slice(0, 5),
    categories,
    reorder,
  };
}

// ---------------------------------------------------------------------------
// Customers

export type LeadRow = { status: string; reached: boolean };

/**
 * A customer is an email that booked or sent a purchase request. New: their first
 * activity falls in the period. Returning: they were active in it again after their
 * first day.
 */
export function summarizeCustomers(
  activity: { email: string; day: string }[],
  leads: LeadRow[],
  period: Period,
  today = todayInWat(),
) {
  const range = periodRange(period, today);
  const first = new Map<string, string>();
  for (const a of activity) {
    const seen = first.get(a.email);
    if (!seen || a.day < seen) first.set(a.email, a.day);
  }
  const count = (from: string | null, to: string | null) => {
    const within = (d: string) => (!from || d >= from) && (!to || d <= to);
    let fresh = 0;
    const back = new Set<string>();
    for (const [, day] of first) if (within(day)) fresh += 1;
    for (const a of activity)
      if (within(a.day) && a.day > first.get(a.email)!) back.add(a.email);
    return { fresh, back: back.size };
  };
  const totals = count(range?.from ?? null, range?.to ?? null);
  const buckets = chartBuckets(period, firstDay([...first.values()]), today);
  const converted = leads.filter((l) => l.status === 'won').length;

  return {
    summary: {
      newCustomers: totals.fresh,
      returningCustomers: totals.back,
      leadConversionRate: share(converted, leads.length),
    },
    chart: buckets.map((b) => {
      const c = count(b.from, b.to);
      return {
        label: b.label,
        newCustomers: c.fresh,
        returningCustomers: c.back,
      };
    }),
    leads: {
      total: leads.length,
      reached: leads.filter(
        (l) => l.reached || ['quoted', 'won'].includes(l.status),
      ).length,
      converted,
    },
  };
}

// ---------------------------------------------------------------------------

/** Reports: revenue, bookings, inventory and customers for one country. */
@Injectable()
export class BusinessReportsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async revenue({ country, branch, period }: BusinessFilters) {
    const range = periodRange(period);
    const params: unknown[] = [country];
    let where = 'i.country = $1';
    if (range) {
      params.push(range.from, range.to);
      where += ` AND i.date BETWEEN $2 AND $3`;
    }
    if (branch) {
      params.push(branch);
      where += ` AND i.branch = $${params.length}`;
    }
    const rows = await this.db.query<
      {
        date: string;
        source: IncomeSource;
        branch: string | null;
        amount: string;
      }[]
    >(
      `SELECT TO_CHAR(i.date, 'YYYY-MM-DD') AS date, i.source, i.branch, SUM(i.amount) AS amount
       FROM incomes i WHERE ${where} GROUP BY i.date, i.source, i.branch`,
      params,
    );
    return summarizeRevenue(
      rows.map((r) => ({ ...r, amount: Number(r.amount) })),
      period,
    );
  }

  async bookings({ country, branch, period }: BusinessFilters) {
    const range = periodRange(period);
    const params: unknown[] = [country];
    let where = 'b.country = $1';
    if (range) {
      params.push(range.from, range.to);
      where += ` AND (${watDay('b."createdAt"')} BETWEEN $2 AND $3 OR ${watDay('b."completedAt"')} BETWEEN $2 AND $3)`;
    }
    if (branch) {
      params.push(branch);
      where += ` AND EXISTS (SELECT 1 FROM booking_fumigators bf JOIN fumigators f ON f.id = bf."fumigatorsId"
        WHERE bf."bookingsId" = b.id AND f.branch = $${params.length})`;
    }
    const rows = await this.db.query<
      {
        id: number;
        createdDay: string;
        completedDay: string | null;
        hours: string | null;
        status: string;
        repeat: boolean;
      }[]
    >(
      `SELECT b.id, ${watDay('b."createdAt"')} AS "createdDay", ${watDay('b."completedAt"')} AS "completedDay",
         EXTRACT(EPOCH FROM (b."completedAt" - b."createdAt")) / 3600 AS hours, b.status,
         EXISTS (SELECT 1 FROM bookings p WHERE LOWER(p.email) = LOWER(b.email) AND p."createdAt" < b."createdAt") AS repeat
       FROM bookings b WHERE ${where}`,
      params,
    );
    const ids = rows.map((r) => r.id);
    const crew = ids.length
      ? await this.db.query<
          {
            bookingId: number;
            id: string;
            name: string;
            branch: string | null;
          }[]
        >(
          `SELECT bf."bookingsId" AS "bookingId", f.id, f."fullName" AS name, f.branch
           FROM booking_fumigators bf JOIN fumigators f ON f.id = bf."fumigatorsId"
           WHERE bf."bookingsId" = ANY($1)`,
          [ids],
        )
      : [];
    return summarizeBookings(
      rows.map((r) => ({
        id: r.id,
        createdDay: r.createdDay,
        completedDay: r.completedDay,
        hoursToComplete: r.hours === null ? null : Number(r.hours),
        status: r.status,
        repeat: r.repeat,
        // With a branch chosen, only that branch's fumigators are listed.
        fumigators: crew
          .filter(
            (c) => c.bookingId === r.id && (!branch || c.branch === branch),
          )
          .map((c) => ({ id: c.id, name: c.name })),
      })),
      period,
    );
  }

  async inventory({ country, branch, period }: BusinessFilters) {
    const range = periodRange(period);
    const price = country === 'NG' ? 'p."priceNgn"' : 'p."priceXof"';
    const params: unknown[] = [country];
    let where = 's.country = $1';
    if (branch) {
      params.push(branch);
      where += ' AND s.location = $2';
    }
    const stock = await this.db.query<StockRow[]>(
      `SELECT p.name AS product, p.category, ${price} AS price, s.location, s."onHand", s.reserved, s."reorderLevel"
       FROM stock_levels s JOIN products p ON p.id = s."productId" WHERE ${where}`,
      params,
    );
    const mParams: unknown[] = [country];
    let mWhere = `m.country = $1 AND m.type = 'issued'`;
    if (range) {
      mParams.push(range.from, range.to);
      mWhere += ' AND m.date BETWEEN $2 AND $3';
    }
    if (branch) {
      mParams.push(branch);
      mWhere += ` AND m.location = $${mParams.length}`;
    }
    const movement = await this.db.query<{ product: string; units: string }[]>(
      `SELECT p.name AS product, SUM(ABS(m.quantity)) AS units
       FROM stock_movements m JOIN products p ON p.id = m."productId" WHERE ${mWhere} GROUP BY p.name`,
      mParams,
    );
    return summarizeInventory(
      stock.map((s) => ({
        ...s,
        price: s.price === null ? null : Number(s.price),
      })),
      movement.map((m) => ({ product: m.product, units: Number(m.units) })),
    );
  }

  /** Customers have no branch, so the branch filter doesn't apply here. */
  async customers({ country, period }: BusinessFilters) {
    const range = periodRange(period);
    const activity = await this.db.query<{ email: string; day: string }[]>(
      `SELECT DISTINCT LOWER(email) AS email, ${watDay('"createdAt"')} AS day FROM bookings WHERE country = $1
       UNION SELECT DISTINCT LOWER(email), ${watDay('"createdAt"')} FROM quote_requests WHERE country = $1`,
      [country],
    );
    const params: unknown[] = [country];
    let where = 'l.country = $1';
    if (range) {
      params.push(range.from, range.to);
      where += ` AND ${watDay('l."createdAt"')} BETWEEN $2 AND $3`;
    }
    const leads = await this.db.query<LeadRow[]>(
      `SELECT l.status, EXISTS (SELECT 1 FROM lead_contacts c WHERE c."leadId" = l.id AND c.outcome = 'customer_reached') AS reached
       FROM leads l WHERE ${where}`,
      params,
    );
    return summarizeCustomers(activity, leads, period);
  }
}
