'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  FolderTree,
  Package,
  Tag,
  Users,
  MessageSquareQuote,
  ExternalLink,
  LogOut,
  X,
  Scissors,
  Target,
  AlertTriangle,
  Ruler,
  Sliders,
  Images,
  Receipt,
  UserCog,
  Wallet,
  PackagePlus,
  TrendingUp,
  Layers,
  FileText,
  Inbox,
  MailQuestion,
} from 'lucide-react';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { useStitchingStore } from '../../store/stitchingStore';
import { classifyDailyTargetOrders } from '../../lib/dailyTarget';
import { canAccessRoute, getDefaultRouteForRole, ROLE_META } from '../../lib/rbac';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      { name: 'Readymade Profit', href: '/profit', icon: TrendingUp, badge: 'Margin' },
    ],
  },
  {
    label: 'POS & Billing',
    items: [
      { name: 'Billing / POS', href: '/billing', icon: Receipt, badge: 'POS' },
      { name: 'Product Invoices', href: '/billing/product-invoices', icon: FileText },
      { name: 'Stitching Invoices', href: '/billing/stitching-invoices', icon: Scissors },
    ],
  },
  {
    label: 'Expenses',
    items: [
      { name: 'Dress Purchase', href: '/expenses/saree-purchases', icon: PackagePlus },
      { name: 'Raw Materials & Fabrics', href: '/expenses/raw-materials', icon: Layers },
      { name: 'Tailor & Aari Cost', href: '/expenses/tailor-costs', icon: Scissors, badge: 'Stitch' },
      { name: 'Other Expenses', href: '/expenses', icon: Wallet },
    ],
  },
  {
    label: 'Storefront',
    items: [
      { name: 'Products Catalog', href: '/products', icon: ShoppingBag },
      { name: 'Categories', href: '/categories', icon: FolderTree },
      { name: 'Orders & Dispatch', href: '/orders', icon: Package },
    ],
  },
  {
    label: 'Bespoke Atelier',
    items: [
      { name: 'Daily Target', href: '/stitching/daily-target', icon: Target, badge: 'Target' },
      { name: 'Overdue Orders', href: '/stitching/overdue', icon: AlertTriangle, badge: 'Late' },
      { name: 'Website Requests', href: '/stitching/requests', icon: Inbox, badge: 'Web' },
      { name: 'Stitching & Dispatch', href: '/stitching/dispatch', icon: Scissors, badge: 'Atelier' },
      { name: 'Customer Measurements', href: '/stitching/measurements', icon: Ruler },
      { name: 'Stitching Categories', href: '/stitching/categories', icon: Sliders },
      { name: 'Stitching Gallery', href: '/stitching/gallery', icon: Images },
    ],
  },
  {
    label: 'Growth & Care',
    items: [
      { name: 'Contact Enquiries', href: '/enquiries', icon: MailQuestion, badge: 'Inbox' },
      { name: 'Promotions & Coupons', href: '/coupons', icon: Tag },
      { name: 'Customer Database', href: '/customers', icon: Users },
      { name: 'Review Moderation', href: '/reviews', icon: MessageSquareQuote },
    ],
  },
  {
    label: 'Staff & Access',
    items: [{ name: 'Users & Roles', href: '/users', icon: UserCog }],
  },
];

interface AdminSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const AdminSidebar = ({ isOpen = false, onClose }: AdminSidebarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAdminAuthStore();
  const dispatchOrders = useStitchingStore((s) => s.dispatchOrders);
  const dailyStats = React.useMemo(
    () => classifyDailyTargetOrders(dispatchOrders),
    [dispatchOrders]
  );

  const handleLogout = async () => {
    await logout();
    if (onClose) onClose();
    router.push('/login');
  };

  const handleLinkClick = () => {
    if (onClose) onClose();
  };

  const storefrontUrl = process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000';

  const visibleNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessRoute(user?.role, item.href)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] print:hidden border-r-[1.5px] border-[#E2BF71]/65 flex flex-col justify-between h-screen transition-transform duration-300 ease-in-out shadow-[8px_0_32px_rgba(43,0,33,0.28)] lg:static lg:w-[272px] lg:h-screen lg:sticky lg:top-0 lg:flex-shrink-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
      style={{
        background: 'linear-gradient(180deg, #3D0231 0%, #52043E 52%, #2A0020 100%)',
      }}
    >
      <div className="p-5 space-y-5 overflow-y-auto flex-1">
        {/* Brand Crest Header */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Link
              href={getDefaultRouteForRole(user?.role)}
              onClick={handleLinkClick}
              className="flex items-center gap-3 group min-w-0"
            >
              <div className="w-11 h-11 relative rounded-full p-[2px] bg-gradient-to-br from-[#FFF4C4] via-[#E2BF71] to-[#B8801C] flex-shrink-0 shadow-[0_6px_18px_rgba(226,191,113,0.3)] group-hover:scale-105 transition-transform duration-200">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#1D0117]">
                  <Image
                    src="/images/nalmara_logo.png"
                    alt="NALMARA"
                    width={44}
                    height={44}
                    priority
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg font-bold tracking-tight text-white font-serif truncate">
                    Nalmara<sup className="text-[9px] font-sans ml-0.5 text-[#FCE8A8]">™</sup>
                  </span>
                </div>
                <p className="text-[9.5px] text-[#FCE8A8] font-sans font-bold tracking-[0.26em] uppercase">
                  Admin Atelier
                </p>
              </div>
            </Link>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#FCE8A8] hover:bg-white/10 lg:hidden transition-colors"
              title="Close navigation menu"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 24K Gold Hairline + Lotus Crest Divider */}
          <div className="flex items-center gap-2 pt-1">
            <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#E2BF71]/60" />
            <svg viewBox="0 0 40 26" fill="none" className="w-6 h-4 shrink-0" aria-hidden="true">
              <path d="M20 2C22.8 8.2 22.8 14.5 20 19.5C17.2 14.5 17.2 8.2 20 2Z" fill="#F6D782" />
              <path d="M18.2 19C12.2 14.6 9.5 8.8 11.4 5.2C14.8 7.5 17.2 12.6 18.2 19Z" fill="#E5B64C" />
              <path d="M21.8 19C27.8 14.6 30.5 8.8 28.6 5.2C25.2 7.5 22.8 12.6 21.8 19Z" fill="#E5B64C" />
            </svg>
            <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#E2BF71]/60" />
          </div>
        </div>

        {/* Grouped Navigation (Role-Filtered) */}
        <nav className="space-y-4 text-xs">
          {visibleNavGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <p className="px-3 text-[9.5px] font-sans font-bold uppercase tracking-[0.22em] text-[#DFBE76]/75">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={handleLinkClick}
                      className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] font-bold shadow-[0_8px_22px_rgba(226,191,113,0.32)] border border-[#FFFDF9]'
                          : 'text-[#F3E4D2]/90 font-medium hover:bg-white/10 hover:text-[#FCE8A8] border border-transparent hover:border-[#E2BF71]/35'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#3D0231]' : 'text-[#E2BF71]'
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {item.href === '/stitching/daily-target' ? (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 tracking-wide uppercase ${
                            dailyStats.dueTodayPending.length > 0
                              ? isActive
                                ? 'bg-[#3D0231] text-[#FCE8A8]'
                                : 'bg-amber-500 text-white border border-amber-200/70'
                              : isActive
                                ? 'bg-[#3D0231] text-[#FCE8A8]'
                                : 'bg-white/10 text-[#FCE8A8] border border-[#E2BF71]/45'
                          }`}
                        >
                          {dailyStats.dueTodayPending.length > 0
                            ? `${dailyStats.dueTodayPending.length} Due`
                            : 'Today'}
                        </span>
                      ) : item.href === '/stitching/overdue' ? (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 tracking-wide uppercase ${
                            dailyStats.overdue.length > 0
                              ? isActive
                                ? 'bg-rose-700 text-white'
                                : 'bg-rose-600 text-white border border-rose-300/60 animate-pulse'
                              : isActive
                                ? 'bg-[#3D0231] text-[#FCE8A8]'
                                : 'bg-white/10 text-[#FCE8A8] border border-[#E2BF71]/45'
                          }`}
                        >
                          {dailyStats.overdue.length > 0
                            ? `${dailyStats.overdue.length} Late`
                            : 'Clear'}
                        </span>
                      ) : item.badge ? (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 tracking-wide uppercase ${
                            isActive
                              ? 'bg-[#3D0231] text-[#FCE8A8]'
                              : 'bg-white/10 text-[#FCE8A8] border border-[#E2BF71]/45'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Area */}
      <div className="p-4 sm:p-5 border-t border-[#E2BF71]/30 space-y-3 bg-[#24001B]/85 backdrop-blur-sm">
        <a
          href={storefrontUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="royal-btn-shine flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E2BF71]/60 text-[11px] font-semibold text-[#FCE8A8] transition-colors shadow-xs"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-[#FCE8A8]" /> Live Storefront
          </span>
          <span className="text-[9.5px] bg-[#3D0231] text-[#FCE8A8] px-2 py-0.5 rounded-full font-bold tracking-wider border border-[#E2BF71]/50">
            OPEN
          </span>
        </a>

        {user && (
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] flex items-center justify-center font-bold text-xs flex-shrink-0 border border-[#FFFDF9] shadow-xs">
                {user.firstName?.[0] || 'A'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {user.firstName || 'Staff'} {user.lastName || ''}
                </p>
                <p className="text-[10px] text-[#FCE8A8] font-bold uppercase tracking-wider truncate">
                  {ROLE_META[user.role]?.label || user.role}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-[#FCE8A8]/85 hover:text-rose-300 hover:bg-rose-950/60 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
