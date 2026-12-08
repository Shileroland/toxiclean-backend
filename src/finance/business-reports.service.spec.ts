import {
  type BookingRow,
  summarizeBookings,
  summarizeCustomers,
  summarizeInventory,
  summarizeRevenue,
} from './business-reports.service.js';

const TODAY = '2026-12-08';

describe('summarizeRevenue', () => {
  it('totals sources, weeks and branches', () => {
    const r = summarizeRevenue(
      [
        {
          date: '2026-12-02',
          source: 'services',
          branch: 'Ikeja Branch',
          amount: 1000,
        },
        {
          date: '2026-12-03',
          source: 'product_sales',
          branch: 'Ikeja Branch',
          amount: 500,
        },
        { date: '2026-12-09', source: 'other', branch: null, amount: 80 },
      ],
      'this_month',
      TODAY,
    );
    expect(r.summary).toEqual({
      total: 1580,
      services: 1000,
      products: 500,
      other: 80,
    });
    expect(r.chart.slice(0, 2)).toEqual([
      { label: 'Week 1', revenue: 1500 },
      { label: 'Week 2', revenue: 80 },
    ]);
    expect(r.chart).toHaveLength(5);
    expect(r.branches).toEqual([
      {
        branch: 'Ikeja Branch',
        services: 1000,
        products: 500,
        other: 0,
        total: 1500,
      },
      { branch: 'No branch', services: 0, products: 0, other: 80, total: 80 },
    ]);
  });
});

describe('summarizeBookings', () => {
  const ade = { id: 'f1', name: 'Ade' };
  const bola = { id: 'f2', name: 'Bola' };
  const row = (b: Partial<BookingRow>): BookingRow => ({
    id: 1,
    createdDay: '2026-12-01',
    completedDay: null,
    hoursToComplete: null,
    status: 'scheduled',
    repeat: false,
    fumigators: [],
    ...b,
  });

  it('counts bookings, completion and fumigator workload', () => {
    const r = summarizeBookings(
      [
        row({
          id: 1,
          status: 'completed',
          completedDay: '2026-12-03',
          hoursToComplete: 48,
          fumigators: [ade],
        }),
        row({
          id: 2,
          status: 'follow_up_required',
          completedDay: '2026-12-09',
          hoursToComplete: 24,
          repeat: true,
          fumigators: [ade, bola],
        }),
        row({ id: 3, createdDay: '2026-12-10', fumigators: [bola] }),
        row({ id: 4, status: 'scheduled', fumigators: [] }),
        // Created last month, completed this month: counts as a completion only.
        row({
          id: 5,
          createdDay: '2026-11-28',
          status: 'completed',
          completedDay: '2026-12-02',
          hoursToComplete: 96,
        }),
      ],
      'this_month',
      TODAY,
    );
    expect(r.summary).toEqual({
      total: 4,
      averageCompletionDays: 2.3,
      completionRate: 0.5,
    });
    expect(r.types).toEqual({ oneOff: 3, recurring: 1 });
    expect(r.chart[0]).toEqual({ label: 'Week 1', total: 3, completed: 2 });
    expect(r.chart[1]).toEqual({ label: 'Week 2', total: 1, completed: 1 });
    expect(r.fumigators).toEqual([
      { id: 'f1', name: 'Ade', assigned: 2, completed: 2 },
      { id: 'f2', name: 'Bola', assigned: 2, completed: 1 },
    ]);
  });

  it('has no average before anything is completed', () => {
    expect(summarizeBookings([], 'this_month', TODAY).summary).toEqual({
      total: 0,
      averageCompletionDays: null,
      completionRate: 0,
    });
  });
});

describe('summarizeInventory', () => {
  it('values stock and lists what to reorder', () => {
    const r = summarizeInventory(
      [
        {
          product: 'Sprayer',
          category: 'equipment',
          price: 1000,
          location: 'Ikeja Branch',
          onHand: 10,
          reserved: 0,
          reorderLevel: 5,
        },
        {
          product: 'Gel',
          category: 'chemicals',
          price: 500,
          location: 'Ikeja Branch',
          onHand: 4,
          reserved: 1,
          reorderLevel: 5,
        },
        {
          product: 'Hose',
          category: 'spare_parts',
          price: null,
          location: 'Ikeja Branch',
          onHand: 0,
          reserved: 0,
          reorderLevel: 2,
        },
      ],
      [
        { product: 'Gel', units: 3 },
        { product: 'Sprayer', units: 8 },
      ],
    );
    expect(r.summary).toEqual({
      totalValue: 12000,
      outOfStock: 1,
      lowStock: 1,
    });
    expect(r.categories).toEqual([
      { category: 'equipment', value: 10000, share: 10000 / 12000 },
      { category: 'chemicals', value: 2000, share: 2000 / 12000 },
    ]);
    expect(r.movement.map((m) => m.product)).toEqual(['Sprayer', 'Gel']);
    expect(r.reorder).toEqual([
      {
        product: 'Hose',
        location: 'Ikeja Branch',
        available: 0,
        reorderLevel: 2,
        status: 'out_of_stock',
      },
      {
        product: 'Gel',
        location: 'Ikeja Branch',
        available: 3,
        reorderLevel: 5,
        status: 'low_stock',
      },
    ]);
  });
});

describe('summarizeCustomers', () => {
  it('splits new and returning customers and converts leads', () => {
    const r = summarizeCustomers(
      [
        { email: 'a@x.com', day: '2026-11-10' },
        { email: 'a@x.com', day: '2026-12-02' },
        { email: 'b@x.com', day: '2026-12-03' },
        { email: 'b@x.com', day: '2026-12-12' },
        { email: 'c@x.com', day: '2026-10-01' },
      ],
      [
        { status: 'won', reached: true },
        { status: 'quoted', reached: false },
        { status: 'new', reached: false },
        { status: 'lost', reached: true },
      ],
      'this_month',
      TODAY,
    );
    expect(r.summary).toEqual({
      newCustomers: 1,
      returningCustomers: 2,
      leadConversionRate: 0.25,
    });
    expect(r.chart[0]).toEqual({
      label: 'Week 1',
      newCustomers: 1,
      returningCustomers: 1,
    });
    expect(r.chart[1]).toEqual({
      label: 'Week 2',
      newCustomers: 0,
      returningCustomers: 1,
    });
    expect(r.leads).toEqual({ total: 4, reached: 3, converted: 1 });
  });
});
