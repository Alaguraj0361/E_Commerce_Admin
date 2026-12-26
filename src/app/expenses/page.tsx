'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Calendar,
  IndianRupee,
  Download,
  Banknote,
  Smartphone,
  CreditCard,
  Landmark,
  Loader2,
  Tag,
  ReceiptText,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/utils';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';
import {
  ExpenseCategory,
  ExpenseItem,
  ExpensePaymentMethod,
  ExpenseSummary,
} from '../../types';

const EXCLUDED_OTHER_CATEGORIES: ExpenseCategory[] = [
  'Raw Materials & Fabrics',
  'Tailor & Staff Wages',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent & Utilities',
  'Packaging & Courier',
  'Marketing & Ads',
  'Maintenance & Repairs',
  'Tea, Snacks & Petty Cash',
  'Water Can',
  'Food',
  'Other',
];

const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethod[] = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
];

const getTodayLocalDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const escapeCsvCell = (value: unknown): string => {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
};

export default function OtherExpensesPage() {
  const { user } = useAdminAuthStore();
  const canEditOrDelete = user?.role === 'admin' || user?.role === 'manager';

  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary>({
    todayTotal: 0,
    thisMonthTotal: 0,
    allTimeTotal: 0,
    totalCount: 0,
    cashTotal: 0,
    digitalTotal: 0,
    topCategory: 'None',
  });
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | ExpensePaymentMethod>('all');
  const [monthFilter, setMonthFilter] = useState('');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Rent & Utilities');
  const [amount, setAmount] = useState<string>('');
  const [expenseDate, setExpenseDate] = useState<string>(getTodayLocalDate());
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('Cash');
  const [paidTo, setPaidTo] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<ExpenseItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchExpenses = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (monthFilter) params.set('month', monthFilter);
      const queryStr = params.toString();
      const res = await api.get(`/expenses${queryStr ? `?${queryStr}` : ''}`);
      if (res.data?.success && res.data.data) {
        const list: ExpenseItem[] = (res.data.data.expenses || []).filter(
          (exp: ExpenseItem) => !EXCLUDED_OTHER_CATEGORIES.includes(exp.category)
        );
        setExpenses(list);

        const todayStr = getTodayLocalDate();
        const targetMonth = monthFilter || todayStr.slice(0, 7);
        let todayTotal = 0;
        let thisMonthTotal = 0;
        let allTimeTotal = 0;
        let cashTotal = 0;
        let digitalTotal = 0;
        const categoryTotals: Record<string, number> = {};

        for (const exp of list) {
          const amt = Number(exp.amount) || 0;
          allTimeTotal += amt;
          if (exp.expenseDate === todayStr) todayTotal += amt;
          if (exp.expenseDate && exp.expenseDate.startsWith(targetMonth)) {
            thisMonthTotal += amt;
            if (exp.paymentMethod === 'Cash') cashTotal += amt;
            else digitalTotal += amt;
          }
          categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + amt;
        }

        let topCategory = 'None';
        let topCategoryAmt = 0;
        for (const [cat, total] of Object.entries(categoryTotals)) {
          if (total > topCategoryAmt) {
            topCategoryAmt = total;
            topCategory = cat;
          }
        }

        setSummary({
          todayTotal: Math.round(todayTotal * 100) / 100,
          thisMonthTotal: Math.round(thisMonthTotal * 100) / 100,
          allTimeTotal: Math.round(allTimeTotal * 100) / 100,
          totalCount: list.length,
          cashTotal: Math.round(cashTotal * 100) / 100,
          digitalTotal: Math.round(digitalTotal * 100) / 100,
          topCategory,
        });
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load expenses ledger');
    } finally {
      setIsLoading(false);
    }
  }, [monthFilter]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
      if (paymentFilter !== 'all' && exp.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q) ||
        (exp.paidTo && exp.paidTo.toLowerCase().includes(q)) ||
        (exp.referenceNumber && exp.referenceNumber.toLowerCase().includes(q)) ||
        (exp.notes && exp.notes.toLowerCase().includes(q)) ||
        exp.recordedByName.toLowerCase().includes(q)
      );
    });
  }, [expenses, categoryFilter, paymentFilter, searchQuery]);

  const filteredTotal = useMemo(
    () =>
      Math.round(filteredExpenses.reduce((acc, e) => acc + (e.amount || 0), 0) * 100) / 100,
    [filteredExpenses]
  );

  const openCreateModal = () => {
    setEditingExpense(null);
    setTitle('');
    setCategory('Rent & Utilities');
    setAmount('');
    setExpenseDate(getTodayLocalDate());
    setPaymentMethod('Cash');
    setPaidTo('');
    setReferenceNumber('');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (exp: ExpenseItem) => {
    setEditingExpense(exp);
    setTitle(exp.title);
    setCategory(
      EXPENSE_CATEGORIES.includes(exp.category) ? exp.category : 'Other'
    );
    setAmount(String(exp.amount));
    setExpenseDate(exp.expenseDate || getTodayLocalDate());
    setPaymentMethod(exp.paymentMethod);
    setPaidTo(exp.paidTo || '');
    setReferenceNumber(exp.referenceNumber || '');
    setNotes(exp.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = Number(amount);
    if (!title.trim()) {
      toast.error('Please enter an expense title.');
      return;
    }
    if (Number.isNaN(parsedAmt) || parsedAmt <= 0) {
      toast.error('Please enter a valid expense amount greater than 0.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        amount: parsedAmt,
        expenseDate: expenseDate || getTodayLocalDate(),
        paymentMethod,
        paidTo: paidTo.trim(),
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim(),
      };

      if (editingExpense) {
        const res = await api.put(`/expenses/${editingExpense._id}`, payload);
        if (res.data?.success) {
          toast.success('Expense updated successfully');
        }
      } else {
        const res = await api.post('/expenses', payload);
        if (res.data?.success) {
          toast.success(`Recorded expense "${title.trim()}"`);
        }
      }

      setIsModalOpen(false);
      await fetchExpenses();
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not save expense');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/expenses/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success(`Expense "${deleteTarget.title}" removed`);
        setDeleteTarget(null);
        await fetchExpenses();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete expense');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredExpenses.length === 0) {
      toast.error('No expenses available to export.');
      return;
    }

    const headers = [
      'Date',
      'Title',
      'Category',
      'Amount (INR)',
      'Payment Mode',
      'Paid To',
      'Reference No',
      'Recorded By',
      'Notes',
    ];
    const rows = filteredExpenses.map((e) =>
      [
        escapeCsvCell(e.expenseDate),
        escapeCsvCell(e.title),
        escapeCsvCell(e.category),
        escapeCsvCell(e.amount),
        escapeCsvCell(e.paymentMethod),
        escapeCsvCell(e.paidTo || ''),
        escapeCsvCell(e.referenceNumber || ''),
        escapeCsvCell(e.recordedByName),
        escapeCsvCell(e.notes || ''),
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nalmara-expenses-${monthFilter || getTodayLocalDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredExpenses.length} expense entries`);
  };

  return (
    <div className="space-y-6 text-[#2B1726]">
      <AdminPageBanner
        badge="Boutique Outflow & Petty Cash Ledger"
        title="Other"
        titleHighlight="Expenses"
        countBadge={`${summary.totalCount} Entries`}
        subtitle="Track daily shop expenses including rent, utilities, courier packaging, marketing, repairs, and counter petty cash."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FCE8A8]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_20px_rgba(226,191,113,0.4)] hover:scale-[1.03] transition-all cursor-pointer border border-[#FFFDF9]"
            >
              <Plus className="w-4 h-4 text-[#3D0231] stroke-[2.5]" />
              <span>Add Expense</span>
            </button>
          </div>
        }
      />

      {/* 4-Card Expense Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Today&apos;s Expenses
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#4A0D3F]">
            {formatCurrency(summary.todayTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">
            Recorded for {getTodayLocalDate()}
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
              {monthFilter ? `Month (${monthFilter})` : 'This Month'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#720156]">
            {formatCurrency(summary.thisMonthTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">
            Monthly operational outflow
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-800">
              Cash Outflow (Month)
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-amber-800">
            {formatCurrency(summary.cashTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#6F4B62] font-medium">
            Digital / Bank: {formatCurrency(summary.digitalTotal)}
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              All-Time Expenses
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#4A0D3F]">
            {formatCurrency(summary.allTimeTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium truncate">
            Top Category: {summary.topCategory}
          </p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, paid to, ref no, notes or staff..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
            >
              <option value="all">All Categories ({expenses.length})</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
              title="Filter by month"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="p-2 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] text-[#720156] hover:bg-[#F3E4C8] cursor-pointer shrink-0"
                title="Clear month filter"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaymentFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer border ${
                paymentFilter === 'all'
                  ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                  : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
              }`}
            >
              All Payments
            </button>
            {EXPENSE_PAYMENT_METHODS.map((pm) => (
              <button
                key={pm}
                type="button"
                onClick={() => setPaymentFilter(pm)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer border ${
                  paymentFilter === pm
                    ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                    : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
                }`}
              >
                {pm}
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-[#5B4152]">
            Showing <strong className="text-[#4A0D3F]">{filteredExpenses.length}</strong> entries • Total:{' '}
            <strong className="font-sans tabular-nums text-sm text-[#720156]">
              {formatCurrency(filteredTotal)}
            </strong>
          </div>
        </div>
      </div>

      {/* Expenses Ledger Table */}
      <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            <p className="text-xs font-medium text-[#5B4152]">Loading expenses ledger...</p>
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="py-16 text-center space-y-3 px-6">
            <div className="w-14 h-14 rounded-full bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center mx-auto text-[#720156]">
              <ReceiptText className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">No expenses recorded</h3>
            <p className="text-xs text-[#5B4152] max-w-sm mx-auto">
              Record shop rent, utilities, courier charges, marketing, repairs, or petty cash outlays using the Add Expense button.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={openCreateModal}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider cursor-pointer"
              >
                + Add First Expense
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.16em]">
                  <th className="py-3.5 px-5">Date</th>
                  <th className="py-3.5 px-4">Expense &amp; Category</th>
                  <th className="py-3.5 px-4">Paid To / Ref #</th>
                  <th className="py-3.5 px-4">Payment Mode</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Recorded By</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  {canEditOrDelete && <th className="py-3.5 px-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                {filteredExpenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-[#FFFDF8] transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#4A0D3F]">
                        {exp.expenseDate}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-sans font-bold text-sm text-[#2B1726]">
                        {exp.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[10px] font-bold text-[#720156]">
                          <Tag className="w-2.5 h-2.5" />
                          <span>{exp.category}</span>
                        </span>
                        {exp.notes && (
                          <span className="text-[11px] text-[#6F4B62] line-clamp-1 max-w-[240px]">
                            {exp.notes}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#2B1726]">
                        {exp.paidTo || '—'}
                      </p>
                      {exp.referenceNumber && (
                        <span className="font-mono text-[10.5px] text-[#8A6020]">
                          Ref: {exp.referenceNumber}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-[#E2BF71] text-[10.5px] font-bold text-[#4A0D3F]">
                        {exp.paymentMethod === 'Cash' ? (
                          <Banknote className="w-3 h-3 text-emerald-700" />
                        ) : exp.paymentMethod === 'UPI' ? (
                          <Smartphone className="w-3 h-3 text-[#720156]" />
                        ) : exp.paymentMethod === 'Card' ? (
                          <CreditCard className="w-3 h-3 text-[#720156]" />
                        ) : (
                          <Landmark className="w-3 h-3 text-[#8A6020]" />
                        )}
                        <span>{exp.paymentMethod}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4 hidden md:table-cell">
                      <p className="font-medium text-[#2B1726]">{exp.recordedByName}</p>
                      <span className="text-[10px] uppercase font-bold text-[#9A7228]">
                        {exp.recordedByRole}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <span className="font-sans font-bold text-sm text-[#720156] tabular-nums">
                        {formatCurrency(exp.amount)}
                      </span>
                    </td>

                    {canEditOrDelete && (
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            className="p-2 rounded-xl text-[#8A6020] hover:text-[#4A0D3F] hover:bg-[#FAF0DD] transition-colors cursor-pointer"
                            title="Edit expense"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exp)}
                            className="p-2 rounded-xl text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete expense"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-[#FCE8A8] flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Boutique Expense Entry</span>
                </span>
                <h2 className="text-xl font-serif font-bold text-white mt-0.5">
                  {editingExpense ? `Edit: ${editingExpense.title}` : 'Record New Expense'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-[#FCE8A8]/20 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                  Expense Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Monthly Boutique Rent / Mulmul Lining Roll"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 1500"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Payment Mode *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                  >
                    {EXPENSE_PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Paid To / Vendor
                  </label>
                  <input
                    type="text"
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                    placeholder="e.g. Sri Murugan Textiles / TNEB"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Bill / Reference No.
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="e.g. UPI-839201 / INV-44"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details about this expense..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                />
              </div>

              <div className="pt-3 border-t border-[#E8DCC8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer flex items-center gap-2"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingExpense ? 'Update Expense' : 'Save Expense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">Delete Expense Entry?</h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Are you sure you want to remove <strong>{deleteTarget.title}</strong> (
              {formatCurrency(deleteTarget.amount)}) from the expenses ledger?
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
    </div>
  );
}
