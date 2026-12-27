'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  Package,
  Users,
  ShoppingBag,
  AlertTriangle,
  Clock,
  TrendingUp,
  TrendingDown,
  Plus,
  ArrowUpRight,
  Printer,
  Scissors,
  Wallet,
  PackagePlus,
  AlertCircle,
  ReceiptText,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAdminAuthStore } from '../store/adminAuthStore';
import { formatCurrency } from '../lib/utils';
import { ShippingLabelModal } from '../components/ui/ShippingLabelModal';
import { PremiumLoader } from '../components/ui/PremiumLoader';
import { AdminPageBanner } from '../components/layout/AdminPageBanner';
import type { ExpenseItem, SareePurchaseRecord } from '../types';

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export default function AdminDashboardPage() {
  const { isAuthenticated, isLoading: authLoading } = useAdminAuthStore();
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [labelOrder, setLabelOrder] = useState<any>(null);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    const fetchAnalytics = async () => {
      try {
        setIsLoading(true);
        const res = await api.get('/admin/analytics');
        let data: any = res.data?.success && res.data.data ? res.data.data : null;

        // Graceful fallback if deployed backend hasn't updated /admin/analytics yet
        if (data && data.metrics?.totalExpenses === undefined) {
          const [expRes, purRes] = await Promise.allSettled([
            api.get('/expenses'),
            api.get('/expenses/saree-purchases'),
          ]);

          const expPayload =
            expRes.status === 'fulfilled' && expRes.value.data?.success
              ? expRes.value.data.data
              : null;
          const purPayload =
            purRes.status === 'fulfilled' && purRes.value.data?.success
              ? purRes.value.data.data
              : null;

          const expensesList: ExpenseItem[] = Array.isArray(expPayload?.expenses)
            ? expPayload.expenses
            : [];
          const purchasesList: SareePurchaseRecord[] = Array.isArray(purPayload?.purchases)
            ? purPayload.purchases
            : [];

          const todayStr = new Date().toISOString().slice(0, 10);
          const otherExpensesTotal = Number(expPayload?.summary?.allTimeTotal) || 0;
          const otherExpensesMonth = Number(expPayload?.summary?.thisMonthTotal) || 0;
          const otherExpensesToday = Number(expPayload?.summary?.todayTotal) || 0;

          const dressPurchaseTotal = Number(purPayload?.summary?.allTimeTotal) || 0;
          const dressPurchaseMonth = Number(purPayload?.summary?.thisMonthTotal) || 0;
          const dressPurchaseToday = purchasesList
            .filter((p) => p.purchaseDate === todayStr)
            .reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);

          const totalExpenses = round2(otherExpensesTotal + dressPurchaseTotal);
          const thisMonthExpenses = round2(otherExpensesMonth + dressPurchaseMonth);
          const todayExpenses = round2(otherExpensesToday + dressPurchaseToday);
          const totalRevenue = Number(data.metrics?.totalRevenue) || 0;

          const mergedChart = Array.isArray(data.salesChart)
            ? data.salesChart.map((day: any) => {
                const dateStr = day.date;
                const dExp = expensesList
                  .filter((e) => e.expenseDate === dateStr)
                  .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                const dPur = purchasesList
                  .filter((p) => p.purchaseDate === dateStr)
                  .reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
                return {
                  ...day,
                  expenses: round2(dExp + dPur),
                };
              })
            : [];

          data = {
            ...data,
            metrics: {
              ...data.metrics,
              totalExpenses,
              thisMonthExpenses,
              todayExpenses,
              otherExpensesTotal: round2(otherExpensesTotal),
              otherExpensesMonth: round2(otherExpensesMonth),
              dressPurchaseTotal: round2(dressPurchaseTotal),
              dressPurchaseMonth: round2(dressPurchaseMonth),
              dealerBalanceDue: round2(Number(purPayload?.summary?.totalBalanceDue) || 0),
              totalPurchasedPieces: Number(purPayload?.summary?.totalSareesCount) || 0,
              netCashFlow: round2(totalRevenue - totalExpenses),
            },
            salesChart: mergedChart,
            recentExpenses: expensesList.slice(0, 5),
            recentDressPurchases: purchasesList.slice(0, 5),
          };
        }

        if (data) {
          setAnalytics(data);
        }
      } catch (error) {
        console.error('Failed to load admin analytics:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [authLoading, isAuthenticated]);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <PremiumLoader
          title="Loading Executive Operations Dashboard..."
          subtitle="Compiling real-time revenue analytics, boutique expenses, order pipelines and sales performance..."
        />
      </div>
    );
  }

  const metrics = {
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    pendingOrders: 0,
    lowStockCount: 0,
    totalExpenses: 0,
    thisMonthExpenses: 0,
    todayExpenses: 0,
    otherExpensesTotal: 0,
    otherExpensesMonth: 0,
    dressPurchaseTotal: 0,
    dressPurchaseMonth: 0,
    dealerBalanceDue: 0,
    totalPurchasedPieces: 0,
    netCashFlow: 0,
    ...(analytics?.metrics || {}),
  };

  const salesChart = Array.isArray(analytics?.salesChart) ? analytics.salesChart : [];
  const recentOrders = Array.isArray(analytics?.recentOrders) ? analytics.recentOrders : [];
  const lowStockProducts = Array.isArray(analytics?.lowStockProducts) ? analytics.lowStockProducts : [];
  const recentExpenses: ExpenseItem[] = Array.isArray(analytics?.recentExpenses)
    ? analytics.recentExpenses
    : [];
  const recentDressPurchases: SareePurchaseRecord[] = Array.isArray(
    analytics?.recentDressPurchases
  )
    ? analytics.recentDressPurchases
    : [];

  const netCashFlow =
    typeof metrics.netCashFlow === 'number'
      ? metrics.netCashFlow
      : round2((metrics.totalRevenue || 0) - (metrics.totalExpenses || 0));

  const cashFlowVolume = Math.max((metrics.totalRevenue || 0) + (metrics.totalExpenses || 0), 1);
  const revenueSharePct = Math.round(((metrics.totalRevenue || 0) / cashFlowVolume) * 100);
  const expenseSharePct = 100 - revenueSharePct;

  const statCards: {
    title: string;
    value: string | number;
    subtext?: string;
    href?: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    bg: string;
  }[] = [
    {
      title: 'Net Revenue',
      value: formatCurrency(metrics.totalRevenue || 0),
      subtext: 'Paid storefront sales',
      href: '/orders',
      icon: IndianRupee,
      color: 'text-emerald-700',
      bg: 'bg-emerald-50 border-emerald-200',
    },
    {
      title: 'Total Expenses',
      value: formatCurrency(metrics.totalExpenses || 0),
      subtext: `Dress ${formatCurrency(metrics.dressPurchaseTotal || 0)} • Other ${formatCurrency(
        metrics.otherExpensesTotal || 0
      )}`,
      href: '/expenses',
      icon: Wallet,
      color: 'text-rose-700',
      bg: 'bg-rose-50 border-rose-200',
    },
    {
      title: 'This Month Expenses',
      value: formatCurrency(metrics.thisMonthExpenses || 0),
      subtext: `Today outflow: ${formatCurrency(metrics.todayExpenses || 0)}`,
      href: '/expenses',
      icon: TrendingDown,
      color: 'text-[#720156]',
      bg: 'bg-[#FDF4FA] border-[#E2BF71]/70',
    },
    {
      title: 'Total Transactions',
      value: metrics.totalOrders,
      subtext: 'Cumulative orders',
      href: '/orders',
      icon: Package,
      color: 'text-[#9B6D1B]',
      bg: 'bg-[#FAF3E6] border-[#E2BF71]/70',
    },
    {
      title: 'Client Database',
      value: metrics.totalCustomers,
      subtext: 'Registered patrons',
      href: '/customers',
      icon: Users,
      color: 'text-[#720156]',
      bg: 'bg-[#FDF4FA] border-[#E2BF71]/70',
    },
    {
      title: 'Active Products',
      value: metrics.totalProducts,
      subtext: 'Live catalog items',
      href: '/products',
      icon: ShoppingBag,
      color: 'text-[#4A0D3F]',
      bg: 'bg-[#FAF3E6] border-[#E2BF71]/70',
    },
    {
      title: 'Pending Dispatch',
      value: metrics.pendingOrders,
      subtext: 'Awaiting fulfillment',
      href: '/orders',
      icon: Clock,
      color: 'text-amber-700',
      bg: 'bg-amber-50 border-amber-200',
    },
    {
      title: 'Low Stock Alerts',
      value: metrics.lowStockCount,
      subtext: 'Stock 5 or below',
      href: '/products',
      icon: AlertTriangle,
      color: 'text-rose-700',
      bg: 'bg-rose-50 border-rose-200',
    },
  ];

  const maxChartVal = Math.max(
    ...salesChart.map((d: any) => Math.max(Number(d.sales) || 0, Number(d.expenses) || 0)),
    100
  );

  return (
    <div className="space-y-8">
      {/* Royal Plum Velvet Command Banner */}
      <AdminPageBanner
        badge="Nalmara Fashion • Executive Suite"
        title="Royal Operations"
        titleHighlight="Command"
        subtitle="Real-time boutique revenue, wholesale dress purchases, shop expenses, storefront alerts, and bespoke tailoring workflows."
        actions={
          <>
            <Link
              href="/products"
              className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] flex items-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4" /> Add Product
            </Link>
            <Link
              href="/expenses"
              className="royal-btn-shine bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/80 px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors backdrop-blur-sm flex items-center gap-1.5"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Expenses</span>
            </Link>
            <Link
              href="/orders"
              className="royal-btn-shine bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/80 px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors backdrop-blur-sm"
            >
              Review Orders
            </Link>
            <Link
              href="/stitching/dispatch"
              className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:scale-[1.03] text-[#3D0231] border border-[#FFFDF9] px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] flex items-center gap-1.5"
            >
              <Scissors className="w-3.5 h-3.5 text-[#3D0231]" />
              <span>Stitching Atelier</span>
            </Link>
          </>
        }
      />

      {/* 1. Top KPI Stat Cards Grid (8 Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          const cardContent = (
            <div className="atelier-card-sheen h-full p-4 bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] hover:border-[#C8942D] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62] leading-snug">
                  {stat.title}
                </span>
                <div className={`p-1.5 sm:p-2 rounded-xl border ${stat.bg} ${stat.color} flex-shrink-0`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div>
                <span className="text-lg sm:text-xl font-sans font-bold tabular-nums text-[#4A0D3F] tracking-tight block">
                  {stat.value}
                </span>
                {stat.subtext && (
                  <span className="text-[10px] font-medium text-[#9B6D1B] mt-1 block truncate">
                    {stat.subtext}
                  </span>
                )}
              </div>
            </div>
          );

          return stat.href ? (
            <Link key={i} href={stat.href} className="block h-full">
              {cardContent}
            </Link>
          ) : (
            <div key={i} className="h-full">
              {cardContent}
            </div>
          );
        })}
      </div>

      {/* 2. Boutique Expenses Overview */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10.5px] uppercase font-bold tracking-[0.18em] text-[#9B6D1B]">
              Financial Outflow Summary
            </span>
            <h2 className="text-xl font-serif font-bold text-[#4A0D3F]">
              Boutique Expenses Overview
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/expenses/saree-purchases"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] bg-white border border-[#E2BF71] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 transition-colors"
            >
              <span>Dress Purchase</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
            <Link
              href="/expenses"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] bg-white border border-[#E2BF71] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 transition-colors"
            >
              <span>Other Expenses</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Dress Purchase Expenses */}
          <div className="atelier-card-sheen p-5 bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#9B6D1B]">
                  Wholesale Stock Spend
                </span>
                <h3 className="font-serif font-bold text-lg text-[#4A0D3F] mt-0.5">
                  Dress Purchase Expenses
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156] shrink-0">
                <PackagePlus className="w-5 h-5" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-sans font-bold tabular-nums text-[#720156]">
                  {formatCurrency(metrics.dressPurchaseTotal || 0)}
                </span>
                <span className="text-[11px] font-semibold text-[#6F4B62] tabular-nums">
                  {metrics.totalPurchasedPieces || 0} pcs bought
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEDDBB]/70 text-[11px]">
                <span className="text-[#5B4152] font-medium tabular-nums">
                  This Month:{' '}
                  <strong className="text-[#4A0D3F]">
                    {formatCurrency(metrics.dressPurchaseMonth || 0)}
                  </strong>
                </span>

                {(metrics.dealerBalanceDue || 0) > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[10px] tabular-nums">
                    <AlertCircle className="w-3 h-3" />
                    <span>Dealer Due: {formatCurrency(metrics.dealerBalanceDue)}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                    All Dealers Settled
                  </span>
                )}
              </div>
            </div>

            <Link
              href="/expenses/saree-purchases"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] inline-flex items-center gap-1 pt-1"
            >
              <span>Manage Purchases</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          {/* Card 2: Other Shop Expenses */}
          <div className="atelier-card-sheen p-5 bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#9B6D1B]">
                  Operational Petty Cash
                </span>
                <h3 className="font-serif font-bold text-lg text-[#4A0D3F] mt-0.5">
                  Other Shop Expenses
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156] shrink-0">
                <ReceiptText className="w-5 h-5" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-sans font-bold tabular-nums text-[#4A0D3F]">
                  {formatCurrency(metrics.otherExpensesTotal || 0)}
                </span>
                <span className="text-[11px] font-semibold text-[#6F4B62]">Rent, Wages &amp; Bills</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEDDBB]/70 text-[11px]">
                <span className="text-[#5B4152] font-medium tabular-nums">
                  This Month:{' '}
                  <strong className="text-[#4A0D3F]">
                    {formatCurrency(metrics.otherExpensesMonth || 0)}
                  </strong>
                </span>
                <span className="text-[#9B6D1B] font-semibold tabular-nums">
                  Today Total: {formatCurrency(metrics.todayExpenses || 0)}
                </span>
              </div>
            </div>

            <Link
              href="/expenses"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] inline-flex items-center gap-1 pt-1"
            >
              <span>Manage Expenses</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          {/* Card 3: Net Cash Flow (Revenue vs Expenses) */}
          <div className="atelier-card-sheen p-5 bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#9B6D1B]">
                  Revenue vs Outflow
                </span>
                <h3 className="font-serif font-bold text-lg text-[#4A0D3F] mt-0.5">
                  Net Cash Flow
                </h3>
              </div>
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  netCashFlow >= 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {netCashFlow >= 0 ? (
                  <TrendingUp className="w-5 h-5" />
                ) : (
                  <TrendingDown className="w-5 h-5" />
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-sans font-bold tabular-nums ${
                    netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {netCashFlow < 0 ? `- ${formatCurrency(Math.abs(netCashFlow))}` : formatCurrency(netCashFlow)}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    netCashFlow >= 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {netCashFlow >= 0 ? 'Surplus' : 'Net Outflow'}
                </span>
              </div>

              {/* Revenue vs Expenses Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-rose-100 overflow-hidden flex border border-[#E2BF71]/50">
                  <div
                    className="h-full bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#E2BF71] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, revenueSharePct))}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, expenseSharePct))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-semibold tabular-nums">
                  <span className="text-[#4A0D3F]">
                    Rev: {formatCurrency(metrics.totalRevenue || 0)}
                  </span>
                  <span className="text-rose-700">
                    Exp: {formatCurrency(metrics.totalExpenses || 0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Link
                href="/expenses/saree-purchases"
                className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] inline-flex items-center gap-0.5"
              >
                <span>Purchases</span>
                <ArrowUpRight className="w-3 h-3 text-[#C8942D]" />
              </Link>
              <span className="text-[#E2BF71]">•</span>
              <Link
                href="/expenses"
                className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] inline-flex items-center gap-0.5"
              >
                <span>Other Expenses</span>
                <ArrowUpRight className="w-3 h-3 text-[#C8942D]" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 7-Day Sales vs Expenses Volume Graph */}
      <div className="atelier-card-sheen p-5 sm:p-7 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase font-bold tracking-[0.18em] text-[#9B6D1B]">
              Cash Flow Analytics
            </span>
            <h3 className="text-xl font-serif font-bold text-[#4A0D3F] mt-0.5">
              Weekly Revenue vs Expenses Trajectory
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-[#FFFDF8] border border-[#E2BF71]/80 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#4A0D3F]">
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#4A0D3F] to-[#E2BF71]" />
                <span>Revenue</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-rose-600 to-amber-400" />
                <span>Expenses</span>
              </span>
            </div>

            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> 7-Day Pulse
            </span>
          </div>
        </div>

        <div className="h-60 flex items-end justify-between gap-2 sm:gap-4 pt-8 border-b border-[#E2BF71]/50">
          {salesChart.map((day: any, idx: number) => {
            const salesVal = Number(day.sales) || 0;
            const expVal = Number(day.expenses) || 0;
            const salesHeight = salesVal > 0 ? Math.max(12, (salesVal / maxChartVal) * 100) : 6;
            const expHeight = expVal > 0 ? Math.max(12, (expVal / maxChartVal) * 100) : 6;

            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-center whitespace-nowrap pointer-events-none">
                  <span className="block text-[10px] font-sans tabular-nums font-bold text-[#4A0D3F]">
                    R: {formatCurrency(salesVal)}
                  </span>
                  <span className="block text-[10px] font-sans tabular-nums font-bold text-rose-700">
                    E: {formatCurrency(expVal)}
                  </span>
                </div>

                <div className="w-full h-36 flex items-end justify-center gap-1 sm:gap-1.5">
                  <div
                    className="w-1/2 max-w-[26px] bg-gradient-to-t from-[#4A0D3F] via-[#720156] to-[#E2BF71] group-hover:from-[#3D0231] group-hover:to-[#FCE8A8] rounded-t-lg transition-all duration-300 shadow-xs"
                    style={{ height: `${salesHeight}%` }}
                    title={`Revenue: ${formatCurrency(salesVal)}`}
                  />
                  <div
                    className="w-1/2 max-w-[26px] bg-gradient-to-t from-rose-700 via-rose-500 to-amber-300 group-hover:brightness-110 rounded-t-lg transition-all duration-300 shadow-xs"
                    style={{ height: `${expHeight}%` }}
                    title={`Expenses: ${formatCurrency(expVal)}`}
                  />
                </div>

                <span className="text-[10px] font-mono font-semibold text-[#6F4B62] truncate w-full text-center">
                  {(day?.date || '').slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Recent Transactions + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Recent Orders */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">Recent Transactions</h3>
            <Link
              href="/orders"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              All Orders <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          <div className="divide-y divide-[#EEDDBB]/70 text-xs">
            {recentOrders.map((order: any) => (
              <div key={order._id} className="py-3.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#4A0D3F] block">
                    {order.orderNumber}
                  </span>
                  <span className="text-[#6F4B62]">
                    {order.shippingAddress?.fullName || 'Customer'} • {order.items?.length || 0} artifacts
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-bold tabular-nums text-[#4A0D3F] block">
                      {formatCurrency(order.total)}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        order.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-purple-100 text-purple-800 border-purple-300'
                      }`}
                    >
                      {order.paymentStatus}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setLabelOrder(order);
                      setIsLabelModalOpen(true);
                    }}
                    className="royal-btn-shine px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#580142] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71]/80 font-bold transition-all flex items-center gap-1 shadow-xs active:scale-95 text-xs"
                    title="Generate & Print Shipping Label"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Label</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Watch */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <div className="flex items-center gap-2 text-[#4A0D3F] font-serif font-bold text-lg">
              <AlertTriangle className="w-5 h-5 text-rose-600" /> Low Inventory Watch
            </div>
            <Link
              href="/products"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              Manage Catalog <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          <div className="divide-y divide-[#EEDDBB]/70 text-xs">
            {lowStockProducts.length === 0 ? (
              <p className="text-[#6F4B62] py-8 text-center font-serif italic">
                All inventory thresholds are satisfied.
              </p>
            ) : (
              lowStockProducts.map((prod: any) => (
                <div key={prod._id} className="py-3.5 flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-[#4A0D3F] line-clamp-1">{prod.name}</h4>
                    <span className="font-mono text-[#6F4B62] text-[11px]">{prod.sku}</span>
                  </div>
                  <span className="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded-full text-xs">
                    {prod.stock} left in stock
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 5. Recent Expenses & Dress Purchases Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Recent Dress Purchases */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <div className="flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-[#720156]" />
              <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
                Recent Dress Purchases
              </h3>
            </div>
            <Link
              href="/expenses/saree-purchases"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              All Purchases <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          {recentDressPurchases.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-[#6F4B62] text-xs font-serif italic">
                No dress purchases recorded yet.
              </p>
              <Link
                href="/expenses/saree-purchases"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-bold uppercase tracking-wider"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Dress Purchase</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#EEDDBB]/70 text-xs">
              {recentDressPurchases.map((pur) => (
                <div key={pur._id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-[#4A0D3F] block truncate">
                      {pur.dealerName}
                    </span>
                    <span className="text-[11px] text-[#6F4B62] tabular-nums">
                      {pur.purchaseDate} • {pur.totalQuantity} pcs
                      {pur.billNumber ? ` • Bill: ${pur.billNumber}` : ''}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-center justify-end gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          pur.paymentStatus === 'Paid'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : pur.paymentStatus === 'Partial'
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : 'bg-purple-100 text-purple-800 border-purple-300'
                        }`}
                      >
                        {pur.paymentStatus}
                      </span>
                      <span className="font-bold tabular-nums text-[#720156]">
                        {formatCurrency(pur.totalAmount)}
                      </span>
                    </div>
                    {pur.balanceDue > 0 && (
                      <span className="block text-[10px] font-bold text-rose-700 tabular-nums mt-0.5">
                        Due: {formatCurrency(pur.balanceDue)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Other Expenses */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#720156]" />
              <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
                Recent Other Expenses
              </h3>
            </div>
            <Link
              href="/expenses"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              All Expenses <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          {recentExpenses.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-[#6F4B62] text-xs font-serif italic">
                No other expenses recorded yet.
              </p>
              <Link
                href="/expenses"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-bold uppercase tracking-wider"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Expense</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#EEDDBB]/70 text-xs">
              {recentExpenses.map((exp) => (
                <div key={exp._id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-[#4A0D3F] block truncate">{exp.title}</span>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[10px] font-bold text-[#720156]">
                        {exp.category}
                      </span>
                      <span className="text-[11px] text-[#6F4B62] tabular-nums">
                        {exp.expenseDate}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-bold tabular-nums text-[#720156] block">
                      {formatCurrency(exp.amount)}
                    </span>
                    <span className="text-[10px] font-semibold text-[#9B6D1B]">
                      {exp.paymentMethod}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shipping Label Modal */}
      <ShippingLabelModal
        order={labelOrder}
        isOpen={isLabelModalOpen}
        onClose={() => {
          setIsLabelModalOpen(false);
          setLabelOrder(null);
        }}
      />
    </div>
  );
}
