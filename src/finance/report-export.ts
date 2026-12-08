import PDFDocument from 'pdfkit';
import type { ExpenseCategory, FinanceCountry } from './finance.entity.js';
import type { Period } from './periods.js';
import type { BusinessReportsService } from './business-reports.service.js';
import type { ReportsService } from './reports.service.js';
import type { ReportFormat, ReportType } from './report-schedule.entity.js';

type Cell = string | number;
type Row = Cell[];

export const REPORT_TITLES: Record<ReportType, string> = {
  'profit-loss': 'Profit & Loss',
  'cash-flow': 'Cash Flow',
  expenses: 'Expenses by Category',
  vendors: 'Vendor Spend',
  revenue: 'Revenue Report',
  bookings: 'Booking Report',
  inventory: 'Inventory Report',
  customers: 'Customer Report',
};

const PRODUCT_CATEGORY_LABELS: Record<string, string> = {
  equipment: 'Equipment',
  chemicals: 'Chemicals',
  spare_parts: 'Spare Parts',
  safety_equipment: 'Safety Equipment',
};

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Rows for the general Reports page's tabs. */
async function businessRows(
  business: BusinessReportsService,
  type: 'revenue' | 'bookings' | 'inventory' | 'customers',
  filters: { country: FinanceCountry; branch?: string; period: Period },
): Promise<Row[]> {
  if (type === 'revenue') {
    const r = await business.revenue(filters);
    return [
      ['Line', 'Amount'],
      ['Service Revenue', r.summary.services],
      ['Product Revenue', r.summary.products],
      ['Other Revenue', r.summary.other],
      ['Total Revenue', r.summary.total],
      [],
      ['Period', 'Revenue'],
      ...r.chart.map((c) => [c.label, c.revenue]),
      [],
      ['Branch', 'Services', 'Products', 'Other Revenue', 'Total Revenue'],
      ...r.branches.map((b) => [
        b.branch,
        b.services,
        b.products,
        b.other,
        b.total,
      ]),
      [
        'Total',
        r.summary.services,
        r.summary.products,
        r.summary.other,
        r.summary.total,
      ],
    ];
  }
  if (type === 'bookings') {
    const r = await business.bookings(filters);
    return [
      ['Line', 'Value'],
      ['Total Bookings', r.summary.total],
      [
        'Average Completion Time (days)',
        r.summary.averageCompletionDays ?? '—',
      ],
      ['Completion Rate', percent(r.summary.completionRate)],
      ['One-off Bookings', r.types.oneOff],
      ['Recurring Bookings', r.types.recurring],
      [],
      ['Period', 'Total Bookings', 'Completed Bookings'],
      ...r.chart.map((c) => [c.label, c.total, c.completed]),
      [],
      ['Fumigator', 'Assigned Bookings', 'Completed Bookings'],
      ...r.fumigators.map((f) => [f.name, f.assigned, f.completed]),
    ];
  }
  if (type === 'inventory') {
    const r = await business.inventory(filters);
    return [
      ['Line', 'Value'],
      ['Total Stock Value', r.summary.totalValue],
      ['Out of Stock Products', r.summary.outOfStock],
      ['Low Stock Products', r.summary.lowStock],
      [],
      ['Category', 'Stock Value', 'Share'],
      ...r.categories.map((c) => [
        PRODUCT_CATEGORY_LABELS[c.category] ?? c.category,
        c.value,
        percent(c.share),
      ]),
      [],
      ['Product', 'Units Out'],
      ...r.movement.map((m) => [m.product, m.units]),
      [],
      [
        'Product',
        'Location',
        'Available Stock',
        'Reorder Level',
        'Stock Status',
      ],
      ...r.reorder.map((s) => [
        s.product,
        s.location,
        s.available,
        s.reorderLevel ?? '—',
        s.status === 'out_of_stock' ? 'Out of Stock' : 'Low Stock',
      ]),
    ];
  }
  const r = await business.customers(filters);
  return [
    ['Line', 'Value'],
    ['New Customers', r.summary.newCustomers],
    ['Returning Customers', r.summary.returningCustomers],
    ['Lead Conversion Rate', percent(r.summary.leadConversionRate)],
    ['Total Leads', r.leads.total],
    ['Leads Reached', r.leads.reached],
    ['Converted Leads', r.leads.converted],
    [],
    ['Period', 'New Customers', 'Returning Customers'],
    ...r.chart.map((c) => [c.label, c.newCustomers, c.returningCustomers]),
  ];
}

export const PERIOD_LABELS: Record<Period, string> = {
  this_month: 'This Month (to date)',
  last_month: 'Last Month',
  this_quarter: 'This Quarter',
  this_year: 'This Year',
  all: 'All Time',
};

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  inventory_purchase: 'Inventory Purchase',
  cost_of_goods_sold: 'Cost of Goods Sold',
  payroll: 'Payroll',
  rent_utilities: 'Rent & Utilities',
  transport: 'Transport',
  marketing: 'Marketing',
  licensing_compliance: 'Licensing / Compliance',
  other: 'Other',
};

export const COUNTRY_NAMES: Record<FinanceCountry, string> = {
  NG: 'Nigeria',
  BJ: 'Benin Republic',
};

const CURRENCY: Record<FinanceCountry, string> = { NG: 'NGN', BJ: 'XOF' };

export type ReportRequest = {
  type: ReportType;
  country: FinanceCountry;
  branch: string;
  period: Period;
};

/** The same rows as the admin's Export Report CSV. */
export async function reportRows(
  reports: ReportsService,
  business: BusinessReportsService,
  { type, country, branch, period }: ReportRequest,
): Promise<Row[]> {
  const filters = { country, branch: branch || undefined, period };
  if (
    type === 'revenue' ||
    type === 'bookings' ||
    type === 'inventory' ||
    type === 'customers'
  ) {
    return businessRows(business, type, filters);
  }
  if (type === 'profit-loss') {
    const r = await reports.profitAndLoss(filters);
    const b = r.breakdown;
    return [
      ['Line', 'Amount'],
      ['Service Revenue', b.serviceRevenue],
      ['Product Revenue', b.productRevenue],
      ['Other Income', b.otherIncome],
      ['Total Revenue', r.summary.revenue],
      ['Cost of Goods Sold', b.costOfGoodsSold],
      ['Operating Expenses', b.operatingExpenses],
      ['Total Expenses', r.summary.expenses],
      [r.summary.net < 0 ? 'Net Loss' : 'Net Profit', r.summary.net],
      [],
      ['Period', 'Revenue', 'Expenses'],
      ...r.chart.map((c) => [c.label, c.revenue, c.expenses]),
    ];
  }
  if (type === 'cash-flow') {
    const r = await reports.cashFlow(filters);
    const b = r.breakdown;
    return [
      ['Line', 'Amount'],
      ['Customer Payments Received', b.customerPayments],
      ['Product Payments Received', b.productPayments],
      ['Other Cash In', b.otherCashIn],
      ['Total Inflows', r.summary.inflows],
      ['Supplier Payments', b.supplierPayments],
      ['Operating Expenses', b.operatingExpenses],
      ['Payroll & Admin', b.payroll],
      ['Total Outflows', r.summary.outflows],
      ['Net Cash Flow', r.summary.net],
      [],
      ['Period', 'Inflows', 'Outflows'],
      ...r.chart.map((c) => [c.label, c.inflows, c.outflows]),
    ];
  }
  if (type === 'expenses') {
    const r = await reports.expensesByCategory(filters);
    const total = r.summary.total;
    return [
      ['Category', 'Amount', 'Share of Total'],
      ...r.categories.map((c) => [
        CATEGORY_LABELS[c.category],
        c.amount,
        total ? `${((c.amount / total) * 100).toFixed(1)}%` : '',
      ]),
      ['Total', total, total ? '100%' : ''],
      ['Outstanding', r.summary.outstanding, ''],
    ];
  }
  const r = await reports.vendorSpend(filters);
  return [
    ['Vendor / Supplier', 'Total Paid', 'Outstanding Balance'],
    ...r.vendors.map((v) => [v.name, v.paid, v.outstanding]),
    ['Total', r.summary.spend, r.summary.outstanding],
  ];
}

const header = (req: ReportRequest): Row[] => [
  ['Report', REPORT_TITLES[req.type]],
  ['Country', COUNTRY_NAMES[req.country]],
  ['Branch', req.branch || 'All Branches'],
  ['Period', PERIOD_LABELS[req.period]],
  ['Currency', CURRENCY[req.country]],
];

const csvCell = (v: Cell) => {
  const s = String(v);
  // Defuse formulas a spreadsheet would run; quote separators and quotes.
  const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(req: ReportRequest, rows: Row[]) {
  const all = [...header(req), [], ...rows];
  // The byte-order mark makes Excel read accented names correctly.
  return Buffer.from(
    '﻿' + all.map((r) => r.map(csvCell).join(',')).join('\r\n'),
    'utf8',
  );
}

const money = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

/** A one-table A4 PDF: the report's details, then its rows (blank rows start a new table). */
export function toPdf(req: ReportRequest, rows: Row[], generatedAt: string) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) =>
    doc.on('end', () => resolve(Buffer.concat(chunks))),
  );

  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .text(`Toxiclean · ${REPORT_TITLES[req.type]}`);
  doc.moveDown(0.5).font('Helvetica').fontSize(10).fillColor('#555555');
  for (const [k, v] of header(req).slice(1)) doc.text(`${k}: ${v}`);
  doc.text(`Generated: ${generatedAt}`);
  doc.fillColor('#000000').moveDown();

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  let head = true;
  for (const row of rows) {
    if (row.length === 0) {
      head = true;
      doc.moveDown();
      continue;
    }
    if (doc.y > doc.page.height - doc.page.margins.bottom - 20) doc.addPage();
    const colWidth = width / row.length;
    const y = doc.y;
    doc.font(head ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
    let bottom = y;
    row.forEach((cell, i) => {
      doc.text(
        typeof cell === 'number' ? money(cell) : cell,
        left + i * colWidth,
        y,
        {
          width: colWidth - 8,
          align: i === 0 ? 'left' : 'right',
        },
      );
      bottom = Math.max(bottom, doc.y);
    });
    doc.x = left;
    doc.y = bottom;
    doc.moveDown(0.4);
    doc
      .moveTo(left, doc.y)
      .lineTo(left + width, doc.y)
      .strokeColor(head ? '#999999' : '#e5e5e5')
      .stroke();
    doc.moveDown(0.4);
    head = false;
  }
  doc.end();
  return done;
}

export async function reportFile(
  reports: ReportsService,
  business: BusinessReportsService,
  req: ReportRequest,
  format: ReportFormat,
  generatedAt: string,
) {
  const rows = await reportRows(reports, business, req);
  const base = `toxiclean-${req.type}-${req.country.toLowerCase()}-${req.period.replace('_', '-')}`;
  return format === 'csv'
    ? { name: `${base}.csv`, content: toCsv(req, rows) }
    : { name: `${base}.pdf`, content: await toPdf(req, rows, generatedAt) };
}
