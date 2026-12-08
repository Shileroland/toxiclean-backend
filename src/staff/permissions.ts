/**
 * What a role can be granted, module by module. A permission key is `<module>.<action>`.
 * `paths` are the admin API prefixes (after `admin/`) the module covers: reading them
 * needs `<module>.view`, changing anything needs one of the module's other actions.
 */
export const PERMISSION_MODULES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    actions: [['view', 'View']],
    paths: ['overview'],
  },
  {
    key: 'customers',
    label: 'Customers',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
    ],
    paths: ['customers'],
  },
  {
    key: 'leads',
    label: 'Leads',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['proformas', 'Send Proformas'],
    ],
    paths: ['leads', 'proformas'],
  },
  {
    key: 'purchase_requests',
    label: 'Purchase Requests',
    actions: [
      ['view', 'View'],
      ['edit', 'Edit'],
      ['payments', 'Record Payments'],
      ['notes', 'Add Notes'],
    ],
    paths: ['purchase-requests'],
  },
  {
    key: 'bookings',
    label: 'Bookings',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['assign', 'Assign Fumigators'],
      ['cancel', 'Cancel'],
    ],
    paths: ['bookings'],
  },
  {
    key: 'fumigators',
    label: 'Fumigators',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['deactivate', 'Deactivate'],
    ],
    paths: ['fumigators'],
  },
  {
    key: 'products',
    label: 'Products & Inventory',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['stock', 'Adjust Stock'],
    ],
    paths: ['products', 'brands', 'inventory'],
  },
  {
    key: 'invoices',
    label: 'Invoices',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['payments', 'Record Payments'],
    ],
    paths: ['finance/invoices'],
  },
  {
    key: 'payments',
    label: 'Income & Expenses',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
    ],
    paths: ['finance/income', 'finance/expenses'],
  },
  {
    key: 'accounting',
    label: 'Accounts',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['transfer', 'Transfer Funds'],
    ],
    paths: ['finance/accounts', 'finance/transfers'],
  },
  {
    key: 'vendors',
    label: 'Vendors & Suppliers',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
    ],
    paths: ['finance/vendors'],
  },
  {
    key: 'reports',
    label: 'Finance Reports',
    actions: [
      ['view', 'View'],
      ['schedule', 'Schedule Reports'],
    ],
    paths: ['finance/reports', 'finance/report-schedules'],
  },
  {
    key: 'business_reports',
    label: 'Reports',
    actions: [
      ['view', 'View'],
      ['schedule', 'Schedule Reports'],
    ],
    paths: ['reports'],
  },
  {
    key: 'compliance',
    label: 'Compliance',
    actions: [
      ['view', 'View'],
      ['upload', 'Upload Documents'],
      ['edit', 'Edit'],
      ['delete', 'Delete'],
    ],
    paths: ['msds', 'licenses'],
  },
  {
    key: 'content',
    label: 'Content',
    actions: [
      ['view', 'View'],
      ['create', 'Create'],
      ['edit', 'Edit'],
      ['publish', 'Publish'],
      ['delete', 'Delete'],
    ],
    paths: ['blog', 'service-pages', 'faqs', 'testimonials'],
  },
  {
    key: 'users',
    label: 'Users & Roles',
    actions: [
      ['view', 'View'],
      ['manage_users', 'Manage Users'],
      ['manage_roles', 'Manage Roles'],
    ],
    paths: ['staff', 'roles'],
  },
] as const satisfies readonly {
  key: string;
  label: string;
  actions: readonly (readonly [string, string])[];
  paths: readonly string[];
}[];

export const PERMISSIONS: readonly string[] = PERMISSION_MODULES.flatMap((m) =>
  m.actions.map(([action]) => `${m.key}.${action}`),
);

/** Lookups many screens share (branch and account pickers); any staff member may read them. */
const SHARED_LOOKUPS = [
  'fumigators/options',
  'finance/accounts/options',
  'finance/vendors/options',
  'finance/invoices/defaults',
  // The product form's MSDS picker.
  'msds/options',
];

/**
 * Whether `permissions` let a request through. `path` is the route after `admin/`.
 * Paths no module covers are left to full-access staff.
 */
export function allows(
  permissions: readonly string[],
  method: string,
  path: string,
) {
  const clean = path.replace(/^\/+|\/+$/g, '').split('?')[0];
  if (method === 'GET' && SHARED_LOOKUPS.some((p) => clean.startsWith(p)))
    return true;
  const mod = PERMISSION_MODULES.find((m) =>
    m.paths.some((p) => clean === p || clean.startsWith(`${p}/`)),
  );
  if (!mod) return false;
  const granted = permissions.filter((p) => p.startsWith(`${mod.key}.`));
  if (method === 'GET' || method === 'HEAD')
    return granted.includes(`${mod.key}.view`);
  return granted.some((p) => p !== `${mod.key}.view`);
}
