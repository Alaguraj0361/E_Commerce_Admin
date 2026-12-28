'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
  Receipt,
  RefreshCw,
  Banknote,
  Smartphone,
  Layers,
  CheckCircle2,
  AlertCircle,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { useAdminAuthStore } from '../store/adminAuthStore';
import { formatCurrency } from '../lib/utils';
import { ShippingLabelModal } from '../components/ui/ShippingLabelModal';
import { PremiumLoader } from '../components/ui/PremiumLoader';
import { AdminPageBanner } from '../components/layout/AdminPageBanner';
import type { BillInvoice, ExpenseItem, SareePurchaseRecord } from '../types';

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export default function AdminDashboardPage() {
  const { isAuthenticated, isLoading: authLoading } = useAdminAuthStore();
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTestingMail, setIsTestingMail] = useState(false);
  const [labelOrder, setLabelOrder] = useState<any>(null);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);

  const handleTestLiveMail = async () => {
    setIsTestingMail(true);
    try {
      const res = await api.post('/admin/mail-test', {});
      if (res.data?.success) {
        toast.success(res.data.message || 'Live test email sent!');
      } else {
        toast.error(res.data?.message || 'Live mail test failed');
      }
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          error?.customMessage ||
          'SMTP mail test failed — check SMTP environment variables'
      );
    } finally {
      setIsTestingMail(false);
    }
  };

  const fetchAnalytics = useCallback(async (silent = false) => {
    try {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      const res = await api.get('/admin/analytics');
      if (res.data?.success && res.data.data) {
        setAnalytics(res.data.data);
      }
    } catch (error) {
      console.error('Failed to load admin analytics:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    fetchAnalytics(false);
  }, [authLoading, isAuthenticated, fetchAnalytics]);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <PremiumLoader
          title="Loading Nalmara Executive Report..."
          subtitle="Compiling Online Orders, POS Product & Stitching Billing, Stitching Studio, Stock & Expenses..."
        />
      </div>
    );
  }

  const m = {
    // Combined Business
    totalRevenue: 0,
    combinedRevenueTotal: 0,
    combinedRevenueMonth: 0,
    combinedRevenueToday: 0,
    netCashFlow: 0,
    thisMonthNetCashFlow: 0,
    todayNetCashFlow: 0,

    // Online
    onlineRevenueTotal: 0,
    onlineRevenueMonth: 0,
    onlineRevenueToday: 0,
    onlineOrdersMonth: 0,
    onlineOrdersToday: 0,
    totalOrders: 0,
    pendingOrders: 0,

    // POS
    posPaidTotal: 0,
    posPaidMonth: 0,
    posPaidToday: 0,
    posProductPaidTotal: 0,
    posProductPaidMonth: 0,
    posProductPaidToday: 0,
    posProductUnpaidTotal: 0,
    posProductUnpaidCount: 0,
    posProductCount: 0,
    posStitchingPaidTotal: 0,
    posStitchingPaidMonth: 0,
    posStitchingPaidToday: 0,
    posStitchingUnpaidTotal: 0,
    posStitchingUnpaidCount: 0,
    posStitchingCount: 0,
    posUnpaidTotal: 0,
    posUnpaidCount: 0,
    posUnpaidMonth: 0,
    posCashToday: 0,
    posDigitalToday: 0,

    // Stitching Studio
    stitchingActiveJobs: 0,
    stitchingDueToday: 0,
    stitchingOverdue: 0,
    stitchingReadyOrDispatched: 0,
    stitchingAdvanceTotal: 0,
    stitchingBalanceDue: 0,

    // Inventory & Customers
    totalCustomers: 0,
    totalProducts: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    resellerBoughtPieces: 0,
    resellerSoldPieces: 0,
    resellerInStockPieces: 0,

    // Expenses & Payables
    totalExpenses: 0,
    thisMonthExpenses: 0,
    todayExpenses: 0,
    otherExpensesTotal: 0,
    otherExpensesMonth: 0,
    dressPurchaseTotal: 0,
    dressPurchaseMonth: 0,
    wholesalePurchaseTotal: 0,
    resellerPurchaseTotal: 0,
    dealerBalanceDue: 0,
    tailorCostTotal: 0,
    tailorCostMonth: 0,
    tailorBalanceDue: 0,
    totalPayables: 0,
    totalPurchasedPieces: 0,
    ...(analytics?.metrics || {}),
  };

  const salesChart = Array.isArray(analytics?.salesChart) ? analytics.salesChart : [];
  const recentOrders = Array.isArray(analytics?.recentOrders) ? analytics.recentOrders : [];
  const recentBills: BillInvoice[] = Array.isArray(analytics?.recentBills)
    ? analytics.recentBills
    : [];
  const lowStockProducts = Array.isArray(analytics?.lowStockProducts)
    ? analytics.lowStockProducts
    : [];
  const recentExpenses: ExpenseItem[] = Array.isArray(analytics?.recentExpenses)
    ? analytics.recentExpenses
    : [];
  const recentDressPurchases: SareePurchaseRecord[] = Array.isArray(
    analytics?.recentDressPurchases
  )
    ? analytics.recentDressPurchases
    : [];

  const maxChartVal = Math.max(
    ...salesChart.map((d: any) => Math.max(Number(d.sales) || 0, Number(d.expenses) || 0)),
    100
  );

  const monthLabel = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const isStitchingBill = (b: BillInvoice) =>
    Boolean(b.stitchingOrderId || b.stitchingOrderNumber) ||
    Boolean(b.items?.some((it) => it.itemType === 'stitching'));

  return (
    <div className="space-y-7 pb-12 text-[#2B1726]">
      {/* Executive Command Banner */}
      <AdminPageBanner
        badge={`Nalmara Fashion • Complete System Report (${monthLabel})`}
        title="Executive Business"
        titleHighlight="Report"
        subtitle="One-glance summary of Online Orders, POS Product & Stitching Billing, Unpaid Receivables, Stitching Studio Pipeline, Stock, and Shop Expenses."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestLiveMail}
              disabled={isTestingMail}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-sm transition-all cursor-pointer disabled:opacity-60"
              title="Send a live production test email from Render to nalmarafashion@gmail.com"
            >
              <Mail className={`w-3.5 h-3.5 ${isTestingMail ? 'animate-pulse' : ''}`} />
              <span>{isTestingMail ? 'Testing Mail...' : 'Test Mail'}</span>
            </button>
            <button
              type="button"
              onClick={() => fetchAnalytics(true)}
              disabled={isRefreshing}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-sm transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            <Link
              href="/billing"
              className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] px-4 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-md inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New POS Bill</span>
            </Link>
            <Link
              href="/profit"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-sm transition-all"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Readymade Profit</span>
            </Link>
            <Link
              href="/stitching/dispatch"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-sm transition-all"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Stitching Studio</span>
            </Link>
          </div>
        }
      />

      {/* ================================================================= */}
      {/* SECTION 1: TOP FINANCIAL PULSE (4 HERO REPORT CARDS)              */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Total Business Income */}
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-emerald-300 shadow-[0_14px_34px_-10px_rgba(6,95,70,0.14)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800">
                This Month Income
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2.5 text-3xl font-sans font-extrabold tabular-nums text-emerald-800">
              {formatCurrency(m.combinedRevenueMonth)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#5B4152]">
              Today: <strong className="text-emerald-700">{formatCurrency(m.combinedRevenueToday)}</strong> • All-Time:{' '}
              <strong className="text-[#4A0D3F]">{formatCurrency(m.combinedRevenueTotal)}</strong>
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-emerald-100 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-[#6F4B62] block">Online</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.onlineRevenueMonth)}</strong>
            </div>
            <div>
              <span className="text-[#6F4B62] block">POS Prod</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.posProductPaidMonth)}</strong>
            </div>
            <div>
              <span className="text-[#6F4B62] block">POS Stitch</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.posStitchingPaidMonth)}</strong>
            </div>
          </div>
        </div>

        {/* 2. Total Business Expenses */}
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-rose-200 shadow-[0_14px_34px_-10px_rgba(159,18,57,0.12)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-800">
                This Month Expenses
              </span>
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2.5 text-3xl font-sans font-extrabold tabular-nums text-rose-700">
              {formatCurrency(m.thisMonthExpenses)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#5B4152]">
              Today: <strong className="text-rose-700">{formatCurrency(m.todayExpenses)}</strong> • All-Time:{' '}
              <strong className="text-[#4A0D3F]">{formatCurrency(m.totalExpenses)}</strong>
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-rose-100 grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-[#6F4B62] block">Dress</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.dressPurchaseMonth)}</strong>
            </div>
            <div>
              <span className="text-[#6F4B62] block">Tailor</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.tailorCostMonth)}</strong>
            </div>
            <div>
              <span className="text-[#6F4B62] block">Other</span>
              <strong className="text-[#2B1726] tabular-nums">{formatCurrency(m.otherExpensesMonth)}</strong>
            </div>
          </div>
        </div>

        {/* 3. Net Cash Flow (Income - Expenses) */}
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.15)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                This Month Net Cash
              </span>
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                  m.thisMonthNetCashFlow >= 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {m.thisMonthNetCashFlow >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
              </div>
            </div>
            <p
              className={`mt-2.5 text-3xl font-sans font-extrabold tabular-nums ${
                m.thisMonthNetCashFlow >= 0 ? 'text-emerald-800' : 'text-rose-700'
              }`}
            >
              {m.thisMonthNetCashFlow >= 0 ? '+' : ''}
              {formatCurrency(m.thisMonthNetCashFlow)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#5B4152]">
              Today Net:{' '}
              <strong className={m.todayNetCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                {m.todayNetCashFlow >= 0 ? '+' : ''}
                {formatCurrency(m.todayNetCashFlow)}
              </strong>
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#EEDDBB] flex items-center justify-between text-[11px]">
            <span className="text-[#6F4B62] font-medium">All-Time Net</span>
            <strong
              className={`tabular-nums ${
                m.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {m.netCashFlow >= 0 ? '+' : ''}
              {formatCurrency(m.netCashFlow)}
            </strong>
          </div>
        </div>

        {/* 4. Unpaid Receivables & Payable Dues */}
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-purple-300 shadow-[0_14px_34px_-10px_rgba(107,33,168,0.14)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-purple-800">
                Unpaid Customer Bills
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-100 border border-purple-300 flex items-center justify-center text-purple-800">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2.5 text-3xl font-sans font-extrabold tabular-nums text-purple-800">
              {formatCurrency(m.posUnpaidTotal)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-purple-700">
              {m.posUnpaidCount} unpaid POS bills • This month: {formatCurrency(m.posUnpaidMonth)}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-purple-100 flex items-center justify-between text-[11px]">
            <span className="text-[#6F4B62] font-medium">Dealer + Tailor Due</span>
            <strong className="text-rose-700 tabular-nums">
              {formatCurrency(m.totalPayables)}
            </strong>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 2: COMPLETE SYSTEM REPORT BY DEPARTMENT (6 MODULE CARDS)  */}
      {/* ================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-[#4A0D3F]">
              Department-Wise System Summary
            </h2>
            <p className="text-xs text-[#6F4B62]">
              Clear live breakdown of every module in Nalmara Fashion — tap any card to open full details.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* Module 1: Online Storefront Orders */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    Online Storefront Orders
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">www.nalmarafashion.com</p>
                </div>
              </div>
              <Link
                href="/orders"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Paid Revenue (All)</span>
                <strong className="text-sm text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.onlineRevenueTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">This Month</span>
                <strong className="text-sm text-emerald-700 tabular-nums">
                  {formatCurrency(m.onlineRevenueMonth)} ({m.onlineOrdersMonth})
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Total Orders / Customers</span>
                <strong className="text-sm text-[#2B1726]">
                  {m.totalOrders} orders • {m.totalCustomers} users
                </strong>
              </div>
              <div className="rounded-xl bg-purple-50 border border-purple-200 p-2.5">
                <span className="text-[10px] text-purple-800 block font-semibold">Pending Dispatch</span>
                <strong className="text-sm text-purple-900">{m.pendingOrders} orders</strong>
              </div>
            </div>
          </div>

          {/* Module 2: POS Product Invoices (NFP) */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    POS Product Billing
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">Counter Readymade &amp; Reseller Bills</p>
                </div>
              </div>
              <Link
                href="/billing/product-invoices"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">This Month Paid</span>
                <strong className="text-sm text-emerald-700 tabular-nums">
                  {formatCurrency(m.posProductPaidMonth)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Today Paid</span>
                <strong className="text-sm text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.posProductPaidToday)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">All-Time Paid ({m.posProductCount} bills)</span>
                <strong className="text-sm text-[#2B1726] tabular-nums">
                  {formatCurrency(m.posProductPaidTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-purple-50 border border-purple-200 p-2.5">
                <span className="text-[10px] text-purple-800 block font-semibold">
                  Unpaid ({m.posProductUnpaidCount} bills)
                </span>
                <strong className="text-sm text-purple-900 tabular-nums">
                  {formatCurrency(m.posProductUnpaidTotal)}
                </strong>
              </div>
            </div>
          </div>

          {/* Module 3: POS Stitching Invoices (NF) */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
                  <Scissors className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    POS Stitching Billing
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">Blouse, Aari &amp; Tailoring Invoices</p>
                </div>
              </div>
              <Link
                href="/billing/stitching-invoices"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">This Month Paid</span>
                <strong className="text-sm text-emerald-700 tabular-nums">
                  {formatCurrency(m.posStitchingPaidMonth)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Today Paid</span>
                <strong className="text-sm text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.posStitchingPaidToday)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">All-Time Paid ({m.posStitchingCount} bills)</span>
                <strong className="text-sm text-[#2B1726] tabular-nums">
                  {formatCurrency(m.posStitchingPaidTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-purple-50 border border-purple-200 p-2.5">
                <span className="text-[10px] text-purple-800 block font-semibold">
                  Unpaid ({m.posStitchingUnpaidCount} bills)
                </span>
                <strong className="text-sm text-purple-900 tabular-nums">
                  {formatCurrency(m.posStitchingUnpaidTotal)}
                </strong>
              </div>
            </div>
          </div>

          {/* Module 4: Stitching Studio Live Jobs */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    Stitching Studio Pipeline
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">Active Tailoring &amp; Dispatch Jobs</p>
                </div>
              </div>
              <Link
                href="/stitching/dispatch"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Active Jobs in Progress</span>
                <strong className="text-sm text-[#4A0D3F]">{m.stitchingActiveJobs} jobs</strong>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                <span className="text-[10px] text-amber-800 block font-semibold">Due Today</span>
                <strong className="text-sm text-amber-900">{m.stitchingDueToday} jobs</strong>
              </div>
              <div
                className={`rounded-xl border p-2.5 ${
                  m.stitchingOverdue > 0
                    ? 'bg-rose-50 border-rose-200'
                    : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <span
                  className={`text-[10px] block font-semibold ${
                    m.stitchingOverdue > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  Overdue Jobs
                </span>
                <strong
                  className={`text-sm ${
                    m.stitchingOverdue > 0 ? 'text-rose-800' : 'text-emerald-800'
                  }`}
                >
                  {m.stitchingOverdue} jobs
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Pending Job Balance</span>
                <strong className="text-sm text-[#720156] tabular-nums">
                  {formatCurrency(m.stitchingBalanceDue)}
                </strong>
              </div>
            </div>
          </div>

          {/* Module 5: Catalog & Reseller Stock */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    Inventory &amp; Reseller Stock
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">Catalog &amp; Reseller Pieces</p>
                </div>
              </div>
              <Link
                href="/products"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Products <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Active Catalog Products</span>
                <strong className="text-sm text-[#4A0D3F]">{m.totalProducts} items</strong>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
                <span className="text-[10px] text-rose-700 block font-semibold">Low / Out of Stock</span>
                <strong className="text-sm text-rose-800">
                  {m.lowStockCount} low • {m.outOfStockCount} out
                </strong>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                <span className="text-[10px] text-emerald-800 block font-semibold">Reseller In Stock</span>
                <strong className="text-sm text-emerald-900">
                  {m.resellerInStockPieces} pcs left
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Reseller Bought / Sold</span>
                <strong className="text-sm text-[#2B1726]">
                  {m.resellerBoughtPieces} bought • {m.resellerSoldPieces} sold
                </strong>
              </div>
            </div>
          </div>

          {/* Module 6: Expenses & Payables Breakdown */}
          <div className="bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_28px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <PackagePlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-[#4A0D3F]">
                    Expenses &amp; Supplier Dues
                  </h3>
                  <p className="text-[10.5px] text-[#6F4B62]">Dress, Tailor &amp; Shop Outflow</p>
                </div>
              </div>
              <Link
                href="/expenses"
                className="text-[11px] font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
              >
                Open <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Dress Purchases (All)</span>
                <strong className="text-sm text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.dressPurchaseTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Tailor &amp; Aari Wages</span>
                <strong className="text-sm text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.tailorCostTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-[#FFFDF8] border border-[#EEDDBB] p-2.5">
                <span className="text-[10px] text-[#6F4B62] block">Other Shop Expenses</span>
                <strong className="text-sm text-[#2B1726] tabular-nums">
                  {formatCurrency(m.otherExpensesTotal)}
                </strong>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
                <span className="text-[10px] text-rose-700 block font-semibold">Balance Payable</span>
                <strong className="text-sm text-rose-800 tabular-nums">
                  {formatCurrency(m.totalPayables)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 3: 7-DAY COMBINED SALES VS EXPENSES + TODAY PAYMENT SPLIT */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 7-Day Combined Chart */}
        <div className="lg:col-span-8 bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-serif text-base sm:text-lg font-bold text-[#4A0D3F]">
                Last 7 Days: Combined Income vs Expenses
              </h3>
              <p className="text-[11px] text-[#6F4B62]">
                Includes Online Paid Orders + POS Product &amp; Stitching Paid Bills vs Total Outflow
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Income
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Expenses
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-48 pt-4">
            {salesChart.map((day: any) => {
              const salesH = Math.max(4, Math.round(((Number(day.sales) || 0) / maxChartVal) * 100));
              const expH = Math.max(4, Math.round(((Number(day.expenses) || 0) / maxChartVal) * 100));
              const label = new Date(`${day.date}T00:00:00`).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              });
              return (
                <div key={day.date} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 h-36">
                    <div
                      title={`Income: ${formatCurrency(day.sales)} (Online: ${formatCurrency(
                        day.onlineSales || 0
                      )}, POS: ${formatCurrency(day.posSales || 0)})`}
                      className="w-3 sm:w-5 rounded-t-lg bg-gradient-to-t from-emerald-700 to-emerald-400 transition-all"
                      style={{ height: `${salesH}%` }}
                    />
                    <div
                      title={`Expenses: ${formatCurrency(day.expenses)}`}
                      className="w-3 sm:w-5 rounded-t-lg bg-gradient-to-t from-rose-700 to-rose-400 transition-all"
                      style={{ height: `${expH}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#5B4152] whitespace-nowrap">
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Today's Counter Collection Split & Alerts */}
        <div className="lg:col-span-4 bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)] flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#4A0D3F]">
              Today&apos;s Counter Snapshot
            </h3>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Banknote className="w-5 h-5 text-emerald-700" />
                <div>
                  <span className="text-[10.5px] font-bold uppercase text-emerald-800 block">
                    Cash Today (POS)
                  </span>
                  <span className="text-[10px] text-emerald-700">In counter cash drawer</span>
                </div>
              </div>
              <strong className="text-lg font-sans font-extrabold tabular-nums text-emerald-800">
                {formatCurrency(m.posCashToday)}
              </strong>
            </div>

            <div className="rounded-2xl bg-[#FAF3E6] border border-[#E2BF71] p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#720156]" />
                <div>
                  <span className="text-[10.5px] font-bold uppercase text-[#720156] block">
                    UPI / Card / Split Today
                  </span>
                  <span className="text-[10px] text-[#6F4B62]">Bank &amp; digital receipts</span>
                </div>
              </div>
              <strong className="text-lg font-sans font-extrabold tabular-nums text-[#720156]">
                {formatCurrency(m.posDigitalToday)}
              </strong>
            </div>

            <div className="rounded-2xl bg-[#FFFDF8] border border-[#EEDDBB] p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#6F4B62]">Online Orders Today</span>
                <strong className="text-[#4A0D3F] tabular-nums">
                  {formatCurrency(m.onlineRevenueToday)} ({m.onlineOrdersToday})
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F4B62]">Expenses Today</span>
                <strong className="text-rose-700 tabular-nums">
                  -{formatCurrency(m.todayExpenses)}
                </strong>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#EEDDBB] flex items-center justify-between text-xs">
            <span className="font-bold text-[#4A0D3F]">Wholesale vs Reseller</span>
            <span className="text-[11px] font-semibold text-[#6F4B62] tabular-nums">
              {formatCurrency(m.wholesalePurchaseTotal)} / {formatCurrency(m.resellerPurchaseTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 4: LIVE ACTIVITY PANELS (POS BILLS + ONLINE ORDERS)       */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent POS Invoices */}
        <div className="bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base sm:text-lg font-bold text-[#4A0D3F]">
                Recent POS Invoices
              </h3>
              <p className="text-[11px] text-[#6F4B62]">Latest Product &amp; Stitching counter bills</p>
            </div>
            <Link
              href="/billing/product-invoices"
              className="text-xs font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentBills.length === 0 ? (
            <p className="text-xs text-[#6F4B62] py-8 text-center">No POS invoices recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F2E7CF]">
              {recentBills.map((bill) => {
                const isUnpaid = bill.paymentStatus === 'Pending';
                const isVoided = bill.paymentStatus === 'Voided';
                const isStitch = isStitchingBill(bill);
                return (
                  <div
                    key={bill._id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-[#4A0D3F]">
                          {bill.invoiceNumber}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#FAF3E6] border border-[#E2BF71]/60 text-[9.5px] font-bold text-[#720156]">
                          {isStitch ? 'Stitching' : 'Product'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5B4152] truncate mt-0.5">
                        {bill.customerName}
                        {bill.customerPhone ? ` • ${bill.customerPhone}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          isVoided
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : isUnpaid
                              ? 'bg-purple-100 text-purple-800 border-purple-300'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        }`}
                      >
                        {isUnpaid ? 'Unpaid' : bill.paymentStatus}
                      </span>
                      <strong className="font-sans font-bold tabular-nums text-sm text-[#4A0D3F]">
                        {formatCurrency(bill.grandTotal)}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Online Orders */}
        <div className="bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base sm:text-lg font-bold text-[#4A0D3F]">
                Recent Online Orders
              </h3>
              <p className="text-[11px] text-[#6F4B62]">Storefront customer orders &amp; shipping labels</p>
            </div>
            <Link
              href="/orders"
              className="text-xs font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-xs text-[#6F4B62] py-8 text-center">No online orders yet.</p>
          ) : (
            <div className="divide-y divide-[#F2E7CF]">
              {recentOrders.map((order: any) => {
                const custName =
                  order.shippingAddress?.fullName ||
                  (order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : '') ||
                  'Customer';
                return (
                  <div
                    key={order._id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-[#4A0D3F]">#{order.orderNumber}</p>
                      <p className="text-[11px] text-[#5B4152] truncate mt-0.5">
                        {custName} • {order.orderStatus}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          order.paymentStatus === 'Paid'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-purple-100 text-purple-800 border-purple-300'
                        }`}
                      >
                        {order.paymentStatus}
                      </span>
                      <strong className="font-sans font-bold tabular-nums text-sm text-[#4A0D3F]">
                        {formatCurrency(order.total)}
                      </strong>
                      <button
                        type="button"
                        onClick={() => {
                          setLabelOrder(order);
                          setIsLabelModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-[#FAF3E6] hover:bg-[#720156] text-[#720156] hover:text-[#FCE8A8] border border-[#E2BF71] transition-colors cursor-pointer"
                        title="Print shipping label"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 5: LOW STOCK ALERTS + RECENT DRESS PURCHASES & EXPENSES   */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Low Stock Products */}
        <div className="bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)] space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h3 className="font-serif text-base font-bold text-[#4A0D3F]">
                Low Stock Alerts ({lowStockProducts.length})
              </h3>
            </div>
            <Link
              href="/products"
              className="text-xs font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
            >
              Manage Stock <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-emerald-700 font-semibold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> All active products have healthy stock!
            </div>
          ) : (
            <div className="divide-y divide-[#F2E7CF] max-h-64 overflow-y-auto">
              {lowStockProducts.slice(0, 6).map((prod: any) => (
                <div
                  key={prod._id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#2B1726] truncate">{prod.name}</p>
                    <p className="text-[10.5px] text-[#6F4B62] font-mono">{prod.sku}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
                      prod.stock <= 0
                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                  >
                    {prod.stock <= 0 ? 'Out of Stock' : `${prod.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Dress Purchases & Shop Expenses */}
        <div className="bg-white rounded-[24px] p-5 sm:p-6 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-10px_rgba(128,88,32,0.14)] space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#720156]" />
              <h3 className="font-serif text-base font-bold text-[#4A0D3F]">
                Recent Dress Purchases &amp; Expenses
              </h3>
            </div>
            <Link
              href="/expenses/saree-purchases"
              className="text-xs font-bold text-[#720156] hover:underline inline-flex items-center gap-0.5"
            >
              View Ledger <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#F2E7CF] max-h-64 overflow-y-auto">
            {recentDressPurchases.slice(0, 3).map((pur) => (
              <div
                key={pur._id}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#2B1726] truncate">
                    {pur.dealerName}{' '}
                    <span className="text-[10px] font-bold text-[#720156]">
                      ({pur.purchaseType || 'Wholesale'})
                    </span>
                  </p>
                  <p className="text-[10.5px] text-[#6F4B62]">
                    {pur.purchaseDate} • {pur.totalQuantity} pcs
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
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
                  <strong className="font-bold tabular-nums text-[#720156]">
                    {formatCurrency(pur.totalAmount)}
                  </strong>
                </div>
              </div>
            ))}
            {recentExpenses.slice(0, 3).map((exp) => (
              <div
                key={exp._id}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#2B1726] truncate">{exp.title}</p>
                  <p className="text-[10.5px] text-[#6F4B62]">
                    {exp.expenseDate} • {exp.category}
                  </p>
                </div>
                <strong className="font-bold tabular-nums text-rose-700 shrink-0">
                  -{formatCurrency(exp.amount)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shipping Label Modal */}
      {isLabelModalOpen && labelOrder && (
        <ShippingLabelModal
          order={labelOrder}
          isOpen={isLabelModalOpen}
          onClose={() => {
            setIsLabelModalOpen(false);
            setLabelOrder(null);
          }}
        />
      )}
    </div>
  );
}
