import { UserRole } from '../types';

export const ADMIN_PANEL_ROLES: UserRole[] = ['admin', 'manager', 'cashier', 'tailor'];
export const ALL_ROLES: UserRole[] = ['admin', 'manager', 'cashier', 'tailor', 'customer'];

export const isAdminPanelRole = (role?: string | null): role is UserRole => {
  return Boolean(role && ADMIN_PANEL_ROLES.includes(role as UserRole));
};

export const getDefaultRouteForRole = (role?: UserRole | string | null): string => {
  switch (role) {
    case 'cashier':
      return '/billing';
    case 'tailor':
      return '/stitching/daily-target';
    case 'manager':
    case 'admin':
      return '/';
    default:
      return '/login';
  }
};

export const ROUTE_PERMISSIONS: Record<string, UserRole[]> = {
  '/': ['admin', 'manager'],
  '/profit': ['admin', 'manager'],
  '/billing': ['admin', 'manager', 'cashier'],
  '/billing/product-invoices': ['admin', 'manager', 'cashier'],
  '/billing/stitching-invoices': ['admin', 'manager', 'cashier'],
  '/expenses': ['admin', 'manager', 'cashier'],
  '/expenses/saree-purchases': ['admin', 'manager', 'cashier'],
  '/expenses/raw-materials': ['admin', 'manager', 'cashier'],
  '/expenses/tailor-costs': ['admin', 'manager', 'cashier'],
  '/products': ['admin', 'manager'],
  '/categories': ['admin', 'manager'],
  '/orders': ['admin', 'manager'],
  '/stitching/daily-target': ['admin', 'manager', 'tailor'],
  '/stitching/overdue': ['admin', 'manager', 'tailor'],
  '/stitching/requests': ['admin', 'manager', 'tailor'],
  '/stitching/dispatch': ['admin', 'manager', 'tailor'],
  '/stitching/measurements': ['admin', 'manager', 'tailor'],
  '/stitching/categories': ['admin', 'manager', 'tailor'],
  '/stitching/gallery': ['admin', 'manager', 'tailor'],
  '/coupons': ['admin', 'manager'],
  '/customers': ['admin', 'manager'],
  '/enquiries': ['admin', 'manager'],
  '/reviews': ['admin', 'manager'],
  '/users': ['admin', 'manager'],
};

export const canAccessRoute = (role: UserRole | undefined | null, pathname: string): boolean => {
  if (!isAdminPanelRole(role)) return false;
  if (pathname === '/login') return true;

  const exact = ROUTE_PERMISSIONS[pathname];
  if (exact) {
    return exact.includes(role);
  }

  const matchedPrefix = Object.keys(ROUTE_PERMISSIONS)
    .filter((prefix) => prefix !== '/' && pathname.startsWith(prefix))
    .sort((a, b) => b.length - a.length)[0];

  if (matchedPrefix) {
    return ROUTE_PERMISSIONS[matchedPrefix].includes(role);
  }

  return role === 'admin';
};

export interface RoleMetadata {
  value: UserRole;
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
  accessSummary: string[];
  adminPanelAllowed: boolean;
}

export const ROLE_META: Record<UserRole, RoleMetadata> = {
  admin: {
    value: 'admin',
    label: 'Administrator',
    shortLabel: 'Admin',
    badgeClass: 'bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71]',
    description: 'Full executive authority over billing, catalog, stitching atelier, staff roles, and destructive actions.',
    accessSummary: [
      'Full Dashboard & Analytics',
      'Billing & POS Counter (+ Void Bills)',
      'Storefront Catalog, Orders & Coupons',
      'Bespoke Stitching & Gallery',
      'Staff User Creation & Deletion',
    ],
    adminPanelAllowed: true,
  },
  manager: {
    value: 'manager',
    label: 'Boutique Manager',
    shortLabel: 'Manager',
    badgeClass: 'bg-[#FAF0DD] text-[#720156] border border-[#C8942D]',
    description: 'Store & workshop operations head with access to billing, inventory, orders, stitching, and cashier/tailor accounts.',
    accessSummary: [
      'Dashboard & Store Analytics',
      'Billing & POS Counter (+ Void Bills)',
      'Products, Categories, Orders & Reviews',
      'Bespoke Stitching & Gallery',
      'Create & Manage Cashier / Tailor / Customer',
    ],
    adminPanelAllowed: true,
  },
  cashier: {
    value: 'cashier',
    label: 'POS Cashier',
    shortLabel: 'Cashier',
    badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-300',
    description: 'Counter billing specialist who logs directly into the Boutique POS & Invoice system.',
    accessSummary: [
      'Direct Login to Billing & POS Counter',
      'Create Bills for Products, Stitching & Custom Items',
      'Print A4 / 80mm Receipts & View Invoice History',
    ],
    adminPanelAllowed: true,
  },
  tailor: {
    value: 'tailor',
    label: 'Master Tailor',
    shortLabel: 'Tailor',
    badgeClass: 'bg-amber-50 text-amber-900 border border-amber-300',
    description: 'Atelier specialist dedicated to custom stitching jobs, body measurements, categories, and design gallery.',
    accessSummary: [
      'Daily Stitching Target & Due-Today Alerts',
      'Stitching & Dispatch Workflow',
      'Customer Body Measurements',
      'Stitching Categories & Design Gallery',
    ],
    adminPanelAllowed: true,
  },
  customer: {
    value: 'customer',
    label: 'Storefront Customer',
    shortLabel: 'Customer',
    badgeClass: 'bg-rose-50 text-rose-800 border border-rose-200',
    description: 'Online shopper account for nalmara storefront orders, wishlists, and reviews.',
    accessSummary: [
      'Online Storefront Shopping & Orders Only',
      'Blocked from Signing Into Admin Panel',
    ],
    adminPanelAllowed: false,
  },
};
