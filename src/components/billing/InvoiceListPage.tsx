'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Receipt,
  IndianRupee,
  Banknote,
  Smartphone,
  FileText,
  Loader2,
  Eye,
  PencilLine,
  Ban,
  CheckCircle2,
  Trash2,
  ShoppingBag,
  Scissors,
  Plus,
  Calendar,
  Clock,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/utils';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { AdminPageBanner } from '../layout/AdminPageBanner';
import { PrintableInvoiceModal } from './PrintableInvoiceModal';
import { BillInvoice, BillPaymentMethod } from '../../types';

interface InvoiceListPageProps {
  mode: 'products' | 'stitching';
}

const isStitchingInvoice = (inv: BillInvoice): boolean => {
  if (inv.stitchingOrderId || inv.stitchingOrderNumber) return true;
  return Boolean(inv.items?.some((it) => it.itemType === 'stitching'));
};

const getLocalDateKey = (dateInput: string | Date): string => {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getCurrentMonthKey = (): string => getLocalDateKey(new Date()).slice(0, 7);

const formatMonthLabel = (monthKey: string): string => {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
};

const isSameLocalDay = (dateStr: string): boolean => {
  return getLocalDateKey(dateStr) === getLocalDateKey(new Date());
};

export function InvoiceListPage({ mode }: InvoiceListPageProps) {
  const router = useRouter();
  const { user } = useAdminAuthStore();
  const canManageInvoices = user?.role === 'admin' || user?.role === 'manager';

  const [invoices, setInvoices] = useState<BillInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | BillPaymentMethod>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<BillInvoice | null>(null);
  const [statusActionTarget, setStatusActionTarget] = useState<{
    type: 'paid' | 'void';
    invoice: BillInvoice;
  } | null>(null);
  const [confirmPaymentMethod, setConfirmPaymentMethod] = useState<BillPaymentMethod>('Cash');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BillInvoice | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isStitchingMode = mode === 'stitching';

  const fetchInvoices = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/billing/invoices');
      if (res.data?.success && res.data.data) {
        const all: BillInvoice[] = res.data.data.invoices || [];
        const matching = all.filter((inv) =>
          isStitchingMode ? isStitchingInvoice(inv) : !isStitchingInvoice(inv)
        );
        setInvoices(matching);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load invoices');
    } finally {
      setIsLoading(false);
    }
  }, [isStitchingMode]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const summary = useMemo(() => {
    let todayTotal = 0;
    let todayCount = 0;
    let monthTotal = 0;
    let monthCount = 0;
    let monthUnpaidTotal = 0;
    let monthUnpaidCount = 0;
    let allTimeUnpaidTotal = 0;
    let cashTotal = 0;
    let digitalTotal = 0;
    let allTimeTotal = 0;
    let activeCount = 0;

    const targetMonth = selectedMonth || getCurrentMonthKey();

    for (const inv of invoices) {
      if (inv.paymentStatus === 'Voided') continue;
      const amt = Number(inv.grandTotal) || 0;
      const invDateKey = getLocalDateKey(inv.createdAt);
      const isUnpaid = inv.paymentStatus === 'Pending';
      allTimeTotal += amt;
      activeCount += 1;

      if (isUnpaid) {
        allTimeUnpaidTotal += amt;
      }

      if (invDateKey.startsWith(targetMonth)) {
        monthTotal += amt;
        monthCount += 1;
        if (isUnpaid) {
          monthUnpaidTotal += amt;
          monthUnpaidCount += 1;
        }
      }

      if (isSameLocalDay(inv.createdAt)) {
        todayTotal += amt;
        todayCount += 1;
        if (!isUnpaid) {
          if (inv.paymentMethod === 'Cash') cashTotal += amt;
          else digitalTotal += amt;
        }
      }
    }

    return {
      todayTotal: Math.round(todayTotal * 100) / 100,
      todayCount,
      monthTotal: Math.round(monthTotal * 100) / 100,
      monthCount,
      monthUnpaidTotal: Math.round(monthUnpaidTotal * 100) / 100,
      monthUnpaidCount,
      allTimeUnpaidTotal: Math.round(allTimeUnpaidTotal * 100) / 100,
      cashTotal: Math.round(cashTotal * 100) / 100,
      digitalTotal: Math.round(digitalTotal * 100) / 100,
      allTimeTotal: Math.round(allTimeTotal * 100) / 100,
      activeCount,
    };
  }, [invoices, selectedMonth]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (paymentFilter === 'unpaid') {
        if (inv.paymentStatus !== 'Pending') return false;
      } else if (paymentFilter !== 'all') {
        if (inv.paymentStatus === 'Pending' || inv.paymentMethod !== paymentFilter) return false;
      }
      const invDateKey = getLocalDateKey(inv.createdAt);
      if (fromDate && invDateKey < fromDate) return false;
      if (toDate && invDateKey > toDate) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone && inv.customerPhone.toLowerCase().includes(q)) ||
        inv.cashierName.toLowerCase().includes(q) ||
        (inv.stitchingOrderNumber && inv.stitchingOrderNumber.toLowerCase().includes(q)) ||
        inv.items.some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [invoices, searchQuery, paymentFilter, fromDate, toDate]);

  const filteredActiveTotal = useMemo(() => {
    const sum = filteredInvoices.reduce(
      (acc, inv) => (inv.paymentStatus === 'Voided' ? acc : acc + (Number(inv.grandTotal) || 0)),
      0
    );
    return Math.round(sum * 100) / 100;
  }, [filteredInvoices]);

  const openStatusConfirm = (type: 'paid' | 'void', inv: BillInvoice) => {
    setConfirmPaymentMethod(inv.paymentMethod || 'Cash');
    setStatusActionTarget({ type, invoice: inv });
  };

  const handleConfirmStatusAction = async () => {
    if (!statusActionTarget) return;
    const { type, invoice } = statusActionTarget;
    setIsUpdatingStatus(true);
    try {
      if (type === 'void') {
        const res = await api.patch(`/billing/invoices/${invoice._id}/void`);
        if (res.data?.success) {
          toast.success(`Invoice ${invoice.invoiceNumber} voided`);
          setStatusActionTarget(null);
          await fetchInvoices();
        }
      } else {
        const res = await api.patch(`/billing/invoices/${invoice._id}/paid`, {
          paymentMethod: confirmPaymentMethod,
        });
        if (res.data?.success) {
          toast.success(`Invoice ${invoice.invoiceNumber} marked as Paid (${confirmPaymentMethod})`);
          setStatusActionTarget(null);
          await fetchInvoices();
        }
      }
    } catch (error: any) {
      toast.error(
        error?.customMessage ||
          (type === 'void' ? 'Could not void invoice' : 'Could not mark invoice as paid')
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/billing/invoices/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success(`Invoice ${deleteTarget.invoiceNumber} deleted permanently`);
        if (activeInvoice?._id === deleteTarget._id) {
          setActiveInvoice(null);
        }
        setDeleteTarget(null);
        await fetchInvoices();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete invoice');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="space-y-6 text-[#2B1726] print:hidden">
        <AdminPageBanner
          badge={isStitchingMode ? 'Atelier Tailoring Billing' : 'Readymade Counter POS'}
          title={isStitchingMode ? 'Stitching' : 'Product'}
          titleHighlight="Invoices"
          countBadge={`${invoices.length} Bills`}
          subtitle={
            isStitchingMode
              ? 'Dedicated register for custom blouse, Aari, bridal, and bespoke stitching invoices (NF-YYYY-XXXX).'
              : 'Dedicated register for readymade saree & boutique product counter invoices (NFP-YYYY-0001).'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/billing"
                className="royal-btn-shine px-4 py-2 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border border-[#FFFDF9] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>New POS Bill</span>
              </Link>
              <Link
                href={isStitchingMode ? '/billing/product-invoices' : '/billing/stitching-invoices'}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold inline-flex items-center gap-1.5 transition-all"
              >
                {isStitchingMode ? (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Product Invoices</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-4 h-4" />
                    <span>Stitching Invoices</span>
                  </>
                )}
              </Link>
            </div>
          }
        />

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
                Today&apos;s Sales
              </span>
              <IndianRupee className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#4A0D3F]">
              {formatCurrency(summary.todayTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-[#9B6D1B] font-medium">
              All-time: {formatCurrency(summary.allTimeTotal)}
            </p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156] truncate">
                {selectedMonth === getCurrentMonthKey()
                  ? 'This Month Sales'
                  : `${formatMonthLabel(selectedMonth)} Sales`}
              </span>
              <Calendar className="w-4 h-4 text-[#C8942D] shrink-0" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#720156]">
              {formatCurrency(summary.monthTotal)}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-1.5">
              <span className="text-[10px] text-[#6F4B62] font-medium whitespace-nowrap">
                {summary.monthCount} bills
              </span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value || getCurrentMonthKey())}
                aria-label="Select month for sales summary"
                className="px-1.5 py-0.5 rounded-lg bg-[#FAF3E6] border border-[#E2BF71]/80 text-[10px] font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer max-w-[116px]"
              />
            </div>
          </div>

          <div
            onClick={() => setPaymentFilter(paymentFilter === 'unpaid' ? 'all' : 'unpaid')}
            className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-purple-300 hover:border-purple-500 shadow-[0_12px_30px_-8px_rgba(107,33,168,0.14)] cursor-pointer transition-all"
            title="Click to filter Unpaid bills"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-purple-800 truncate">
                {selectedMonth === getCurrentMonthKey()
                  ? 'This Month Unpaid'
                  : `${formatMonthLabel(selectedMonth)} Unpaid`}
              </span>
              <Clock className="w-4 h-4 text-purple-700 shrink-0" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-purple-800">
              {formatCurrency(summary.monthUnpaidTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-purple-700 font-medium">
              {summary.monthUnpaidCount} unpaid • All: {formatCurrency(summary.allTimeUnpaidTotal)}
            </p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
                Invoices Today
              </span>
              <Receipt className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#4A0D3F]">
              {summary.todayCount}
            </p>
            <p className="mt-1 text-[10.5px] text-[#9B6D1B] font-medium">
              Total active bills: {summary.activeCount}
            </p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800">
                Cash Today
              </span>
              <Banknote className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-emerald-700">
              {formatCurrency(summary.cashTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-emerald-700 font-medium">Counter cash sales</p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                UPI / Card / Split
              </span>
              <Smartphone className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#720156]">
              {formatCurrency(summary.digitalTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-[#6F4B62] font-medium">Digital counter payments</p>
          </div>
        </div>

        {/* Search, Date Range & Payment Filter */}
        <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="relative flex-1 lg:max-w-md">
              <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isStitchingMode
                    ? 'Search invoice #, STITCH #, customer, phone...'
                    : 'Search invoice #, product, customer, phone...'
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
              />
            </div>

            {/* From Date - To Date Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-[#FFFDF8] border border-[#DFBE76]/85 rounded-xl px-2.5 py-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6020]">
                  From
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  aria-label="From date"
                  className="bg-transparent text-xs font-semibold text-[#4A0D3F] focus:outline-none cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-[#FFFDF8] border border-[#DFBE76]/85 rounded-xl px-2.5 py-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6020]">
                  To
                </span>
                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                  aria-label="To date"
                  className="bg-transparent text-xs font-semibold text-[#4A0D3F] focus:outline-none cursor-pointer"
                />
              </div>

              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="px-2.5 py-2 rounded-xl bg-[#FAF0DD] hover:bg-[#E2BF71]/40 text-[#720156] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  title="Clear date filter"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[#F2E7CF]">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'Cash', 'UPI', 'Card', 'Split', 'unpaid'] as const).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentFilter(pm)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold cursor-pointer border transition-all ${
                    paymentFilter === pm
                      ? pm === 'unpaid'
                        ? 'bg-purple-700 text-white border-purple-700'
                        : 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                      : pm === 'unpaid'
                        ? 'bg-purple-50 text-purple-800 border-purple-300 hover:bg-purple-100'
                        : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80'
                  }`}
                >
                  {pm === 'all' ? 'All Payments' : pm === 'unpaid' ? 'Unpaid' : pm}
                </button>
              ))}
            </div>

            <div className="text-xs font-medium text-[#5B4152]">
              Showing <strong className="text-[#4A0D3F]">{filteredInvoices.length}</strong> bills •
              Active Total:{' '}
              <strong className="font-sans tabular-nums text-sm text-[#720156]">
                {formatCurrency(filteredActiveTotal)}
              </strong>
            </div>
          </div>
        </div>

        {/* Invoices Table */}
        <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="py-16 text-center space-y-2 px-4">
              <FileText className="w-10 h-10 text-[#E2BF71] mx-auto" />
              <p className="font-serif font-bold text-base text-[#4A0D3F]">
                {isStitchingMode ? 'No stitching invoices found' : 'No product invoices found'}
              </p>
              <p className="text-xs text-[#5B4152]">
                {isStitchingMode
                  ? 'Generated stitching counter bills will appear here.'
                  : 'Generated product counter bills will appear here.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.16em]">
                    <th className="py-3.5 px-5">Invoice #</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Items</th>
                    <th className="py-3.5 px-4">Total</th>
                    <th className="py-3.5 px-4">Mode / Cashier</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                  {filteredInvoices.map((inv) => {
                    const isVoided = inv.paymentStatus === 'Voided';
                    const isUnpaid = inv.paymentStatus === 'Pending';
                    return (
                      <tr key={inv._id} className="hover:bg-[#FFFDF8] transition-colors">
                        <td className="py-3.5 px-5">
                          <p className="font-mono font-bold text-[#4A0D3F]">{inv.invoiceNumber}</p>
                          <p className="text-[10.5px] text-[#6F4B62]">
                            {new Date(inv.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-sans font-bold text-[#2B1726]">{inv.customerName}</p>
                          {inv.customerPhone && (
                            <p className="text-[10.5px] text-[#9A7228]">{inv.customerPhone}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#5B4152] max-w-[240px]">
                          <p className="text-[11px] font-bold text-[#2B1726] truncate">
                            {inv.items[0]?.name || `${inv.items.length} item(s)`}
                            {inv.items.length > 1 ? ` +${inv.items.length - 1} more` : ''}
                          </p>
                          {inv.items[0]?.variantLabel && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[9.5px] font-semibold text-[#720156]">
                              {inv.items[0].variantLabel}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-sans font-bold tabular-nums text-sm text-[#4A0D3F]">
                          {formatCurrency(inv.grandTotal)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                              isUnpaid
                                ? 'bg-purple-100 text-purple-800 border-purple-300'
                                : 'bg-[#FAF0DD] text-[#720156] border-[#E2BF71]/60'
                            }`}
                          >
                            {isUnpaid ? 'Unpaid' : inv.paymentMethod}
                          </span>
                          <p className="text-[10.5px] text-[#5B4152] mt-0.5">{inv.cashierName}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isVoided
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : isUnpaid
                                  ? 'bg-purple-100 text-purple-800 border border-purple-300'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {isVoided ? (
                              <Ban className="w-3 h-3" />
                            ) : isUnpaid ? (
                              <Clock className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            <span>{isUnpaid ? 'Unpaid' : inv.paymentStatus}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setActiveInvoice(inv)}
                              className="px-3 py-1.5 rounded-xl bg-[#FAF0DD] hover:bg-[#E2BF71]/40 text-[#4A0D3F] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View / Print</span>
                            </button>
                            {canManageInvoices && (
                              <button
                                type="button"
                                onClick={() => router.push(`/billing?editInvoice=${inv._id}`)}
                                className="px-2.5 py-1.5 rounded-xl bg-[#FAF3E6] hover:bg-[#FFE59E] text-[#720156] border border-[#E2BF71] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="Reopen this invoice in POS to add or change items"
                              >
                                <PencilLine className="w-3.5 h-3.5" />
                                <span>Edit Bill</span>
                              </button>
                            )}
                            {canManageInvoices && !isVoided && (
                              <button
                                type="button"
                                onClick={() => openStatusConfirm('void', inv)}
                                className="p-1.5 rounded-xl text-amber-700 hover:bg-amber-50 cursor-pointer"
                                title="Void Invoice"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                            {canManageInvoices && (isVoided || isUnpaid) && (
                              <button
                                type="button"
                                onClick={() => openStatusConfirm('paid', inv)}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title={
                                  isUnpaid
                                    ? 'Mark Unpaid Invoice as Paid'
                                    : 'Restore Voided Invoice to Paid'
                                }
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            {canManageInvoices && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(inv)}
                                className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete Invoice Permanently"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Printable Invoice Modal */}
      <PrintableInvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />

      {/* Mark Paid / Void Invoice Confirmation Modal */}
      {statusActionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                  statusActionTarget.type === 'paid'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {statusActionTarget.type === 'paid' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Ban className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-[#2B1726]">
                  {statusActionTarget.type === 'paid'
                    ? `Mark ${statusActionTarget.invoice.invoiceNumber} as Paid?`
                    : `Void Invoice ${statusActionTarget.invoice.invoiceNumber}?`}
                </h3>
                <p className="text-xs text-[#5B4152] mt-1 leading-relaxed">
                  {statusActionTarget.type === 'paid' ? (
                    <>
                      Confirm payment received from{' '}
                      <strong>{statusActionTarget.invoice.customerName}</strong> for{' '}
                      <strong className="text-[#4A0D3F]">
                        {formatCurrency(statusActionTarget.invoice.grandTotal)}
                      </strong>
                      .
                    </>
                  ) : (
                    <>
                      Are you sure you want to void the invoice for{' '}
                      <strong>{statusActionTarget.invoice.customerName}</strong> (
                      <strong className="text-[#4A0D3F]">
                        {formatCurrency(statusActionTarget.invoice.grandTotal)}
                      </strong>
                      )? Linked product/reseller stock will be restored.
                    </>
                  )}
                </p>
              </div>
            </div>

            {statusActionTarget.type === 'paid' && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                  Payment Mode Received
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Cash', 'UPI', 'Card', 'Split'] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setConfirmPaymentMethod(pm)}
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        confirmPaymentMethod === pm
                          ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                          : 'bg-white text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => setStatusActionTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleConfirmStatusAction}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 ${
                  statusActionTarget.type === 'paid'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {isUpdatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {statusActionTarget.type === 'paid' ? 'Confirm Paid' : 'Confirm Void'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">
              Delete Invoice {deleteTarget.invoiceNumber}?
            </h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Permanently delete invoice for <strong>{deleteTarget.customerName}</strong> (
              {formatCurrency(deleteTarget.grandTotal)})? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
