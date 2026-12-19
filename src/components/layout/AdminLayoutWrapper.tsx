'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Menu, ExternalLink, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { AdminSidebar } from './AdminSidebar';
import { DailyTargetNotifier } from './DailyTargetNotifier';
import { ToastProvider } from '../ui/ToastProvider';
import { PremiumLoader } from '../ui/PremiumLoader';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { canAccessRoute, getDefaultRouteForRole, ROLE_META } from '../../lib/rbac';

const PAGE_TITLES: Record<string, { title: string; section: string }> = {
  '/': { title: 'Executive Overview', section: 'Command Center' },
  '/billing': { title: 'Boutique Billing & POS', section: 'POS Counter' },
  '/expenses': { title: 'Other Expenses', section: 'Expenses' },
  '/expenses/saree-purchases': { title: 'Dress Purchase Expenses', section: 'Expenses' },
  '/expenses/tailor-costs': { title: 'Tailor & Aari Work Costs', section: 'Expenses' },
  '/products': { title: 'Products Catalog', section: 'Storefront' },
  '/categories': { title: 'Taxonomy & Categories', section: 'Storefront' },
  '/orders': { title: 'Orders & Dispatch', section: 'Storefront' },
  '/stitching/daily-target': { title: 'Daily Stitching Target', section: 'Bespoke Atelier' },
  '/stitching/overdue': { title: 'Overdue Stitching Orders', section: 'Bespoke Atelier' },
  '/stitching/dispatch': { title: 'Stitching & Dispatch', section: 'Bespoke Atelier' },
  '/stitching/measurements': { title: 'Customer Measurements', section: 'Bespoke Atelier' },
  '/stitching/categories': { title: 'Stitching Categories', section: 'Bespoke Atelier' },
  '/stitching/gallery': { title: 'Stitching Gallery', section: 'Bespoke Atelier' },
  '/coupons': { title: 'Promotions & Coupons', section: 'Growth & Care' },
  '/customers': { title: 'Customer Directory', section: 'Growth & Care' },
  '/reviews': { title: 'Review Moderation', section: 'Growth & Care' },
  '/users': { title: 'Users & Staff Roles', section: 'Access Control' },
};

export const AdminLayoutWrapper = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, checkAuth } = useAdminAuthStore();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const isLoginPage = pathname === '/login';
  const pageMeta = PAGE_TITLES[pathname] || {
    title: 'Nalmara Operations',
    section: 'Royal Boutique',
  };

  useEffect(() => {
    const verify = async () => {
      const valid = await checkAuth();
      if (!valid && !isLoginPage) {
        router.push('/login');
      }
    };
    verify();
  }, [checkAuth, isLoginPage, router]);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isLoading && user && !isLoginPage && !canAccessRoute(user.role, pathname)) {
      const target = getDefaultRouteForRole(user.role);
      if (target !== pathname) {
        toast.error('Redirected: Your role does not have permission for that section.');
        router.replace(target);
      }
    }
  }, [isLoading, user, isLoginPage, pathname, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const storefrontUrl = process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000';

  if (isLoginPage) {
    return (
      <div className="min-h-screen text-[#2B1726] overflow-x-clip">
        <ToastProvider />
        {children}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <ToastProvider />
        <PremiumLoader
          title="Verifying Royal Atelier Session..."
          subtitle="Securing administrator credentials and initializing Nalmara Fashion Console..."
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[#2B1726] flex flex-col lg:flex-row overflow-x-clip">
      <ToastProvider />

      {/* Mobile Backdrop Overlay */}
      {isMobileNavOpen && (
        <div
          onClick={() => setIsMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-[#2B0021]/60 backdrop-blur-xs transition-opacity lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Admin Sidebar */}
      <AdminSidebar
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Desktop Sticky Frosted Editorial Bar (Matches Storefront Sticky Navbar) */}
        <header className="hidden lg:flex print:hidden sticky top-0 z-30 h-16 px-8 items-center justify-between bg-[#FFFDF8]/92 backdrop-blur-md border-b border-[#E2BF71]/60 shadow-[0_6px_22px_-12px_rgba(74,13,63,0.14)]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[11px] font-sans font-bold uppercase tracking-[0.2em] text-[#9B6D1B]">
              {pageMeta.section}
            </span>
            <span className="text-[#DFBE76]">/</span>
            <span className="font-serif font-bold text-base text-[#4A0D3F] truncate">
              {pageMeta.title}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71]/70 text-[11px] font-semibold text-[#5B2E48]">
              <Sparkles className="w-3.5 h-3.5 text-[#C8942D]" />
              Thoothukudi Boutique • Live
            </span>

            <a
              href={storefrontUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FAF3E6] border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] transition-colors shadow-2xs"
            >
              <span>View Store</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#C8942D]" />
            </a>

            {user && ['admin', 'manager', 'tailor'].includes(user.role) && (
              <DailyTargetNotifier variant="desktop" />
            )}

            {user && (
              <div className="flex items-center gap-2 pl-2 border-l border-[#E2BF71]/50">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#720156] to-[#3D0231] text-[#FCE8A8] flex items-center justify-center font-bold text-xs border border-[#E2BF71] shadow-xs">
                  {user.firstName?.[0] || 'A'}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-[#4A0D3F] max-w-[120px] truncate">
                    {user.firstName || 'Staff'}
                  </span>
                  <span
                    className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      ROLE_META[user.role]?.badgeClass || 'bg-[#FAF3E6] text-[#4A0D3F]'
                    }`}
                  >
                    {ROLE_META[user.role]?.shortLabel || user.role}
                  </span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Mobile Sticky Royal Plum Top Navbar */}
        <header
          className="sticky top-0 z-30 flex print:hidden items-center justify-between px-4 py-3 border-b-[1.5px] border-[#E2BF71]/75 text-white lg:hidden shadow-[0_8px_24px_rgba(43,0,33,0.22)]"
          style={{
            background: 'linear-gradient(135deg, #3D0231 0%, #580142 52%, #2B0021 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileNavOpen(true)}
              className="p-2 rounded-xl text-[#FCE8A8] hover:bg-white/10 border border-[#E2BF71]/60 bg-white/5 transition-colors"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href={getDefaultRouteForRole(user?.role)} className="flex items-center gap-2">
              <div className="w-8 h-8 relative rounded-full overflow-hidden border border-[#E2BF71] bg-[#1D0117] flex-shrink-0">
                <Image
                  src="/images/nalmara_logo.png"
                  alt="NALMARA"
                  width={32}
                  height={32}
                  priority
                  unoptimized
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-wide text-white font-serif">
                  Nalmara<sup className="text-[8px] text-[#FCE8A8]">™</sup>
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] tracking-wider uppercase">
                  {ROLE_META[user?.role || 'admin']?.shortLabel || 'Staff'}
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {user && ['admin', 'manager', 'tailor'].includes(user.role) && (
              <DailyTargetNotifier variant="mobile" />
            )}

            <a
              href={storefrontUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E2BF71]/55 text-[#FCE8A8] transition-colors"
              title="View Storefront"
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            {user && (
              <div className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] flex items-center justify-center font-bold text-xs border border-[#FFFDF9]">
                {user.firstName?.[0] || 'A'}
              </div>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0">
          <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
