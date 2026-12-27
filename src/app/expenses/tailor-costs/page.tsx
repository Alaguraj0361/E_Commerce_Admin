'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Scissors,
  Sparkles,
  Layers,
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Download,
  Loader2,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  IndianRupee,
  Wallet,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../lib/api';
import { formatCurrency } from '../../../lib/utils';
import { useAdminAuthStore } from '../../../store/adminAuthStore';
import { useStitchingStore } from '../../../store/stitchingStore';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';
import {
  ExpenseItem,
  TailorCostItem,
  TailorCostPaymentMethod,
  TailorCostPaymentStatus,
  TailorCostRecord,
  TailorCostSummary,
  TailorCostWorkerType,
} from '../../../types';

const WORKER_TYPES: TailorCostWorkerType[] = [
  'Blouse Tailor',
  'Aari Designer',
  'Saree Pre-Pleating',
  'Own Tailor',
];

const getWorkerTypeDisplayLabel = (type: TailorCostWorkerType): string => {
  if (type === 'Own Tailor') return 'Tailor & Staff Wages';
  return type;
};

const WAGE_EXPENSE_PREFIX = 'exp-wage-';

const mapWageExpenseToTailorCost = (exp: ExpenseItem): TailorCostRecord => {
  const amt = Math.round((Number(exp.amount) || 0) * 100) / 100;
  const safePaymentMethod: TailorCostPaymentMethod = (
    ['Cash', 'UPI', 'Bank Transfer', 'Card'] as TailorCostPaymentMethod[]
  ).includes(exp.paymentMethod as TailorCostPaymentMethod)
    ? (exp.paymentMethod as TailorCostPaymentMethod)
    : 'Cash';

  return {
    _id: `${WAGE_EXPENSE_PREFIX}${exp._id}`,
    entryDate: exp.expenseDate || getTodayLocalDate(),
    workerType: 'Own Tailor',
    workerName: (exp.paidTo || '').trim() || exp.title,
    workerPhone: '',
    stitchingOrderNumber: exp.referenceNumber || '',
    customerName: '',
    items: [
      {
        itemName: exp.title,
        workDescription: exp.notes || 'Tailor & Staff Wages',
        quantity: 1,
        rate: amt,
        lineTotal: amt,
      },
    ],
    totalPieces: 1,
    totalAmount: amt,
    paymentMethod: safePaymentMethod,
    paymentStatus: 'Paid',
    amountPaid: amt,
    balanceDue: 0,
    notes: exp.notes || '',
    recordedByName: exp.recordedByName,
    createdAt: exp.createdAt,
    updatedAt: exp.updatedAt,
  };
};
const PAYMENT_METHODS: TailorCostPaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Card'];
const PAYMENT_STATUSES: TailorCostPaymentStatus[] = ['Paid', 'Partial', 'Pending'];
const LOCAL_STORAGE_KEY = 'nalmara_tailor_costs_local_v1';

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

const computeSummary = (records: TailorCostRecord[], monthFilter: string): TailorCostSummary => {
  const targetMonth = monthFilter || getTodayLocalDate().slice(0, 7);
  let thisMonthTotal = 0;
  let allTimeTotal = 0;
  let blouseTailorTotal = 0;
  let aariDesignerTotal = 0;
  let sareePrePleatingTotal = 0;
  let ownTailorTotal = 0;
  let totalBalanceDue = 0;
  let totalPieces = 0;

  for (const rec of records) {
    const amt = Number(rec.totalAmount) || 0;
    const due = Number(rec.balanceDue) || 0;
    const pcs = Number(rec.totalPieces) || 0;
    allTimeTotal += amt;
    totalBalanceDue += due;
    totalPieces += pcs;

    if (rec.entryDate && rec.entryDate.startsWith(targetMonth)) {
      thisMonthTotal += amt;
    }
    if (rec.workerType === 'Blouse Tailor') blouseTailorTotal += amt;
    else if (rec.workerType === 'Aari Designer') aariDesignerTotal += amt;
    else if (rec.workerType === 'Saree Pre-Pleating') sareePrePleatingTotal += amt;
    else if (rec.workerType === 'Own Tailor') ownTailorTotal += amt;
  }

  return {
    thisMonthTotal: Math.round(thisMonthTotal * 100) / 100,
    allTimeTotal: Math.round(allTimeTotal * 100) / 100,
    blouseTailorTotal: Math.round(blouseTailorTotal * 100) / 100,
    aariDesignerTotal: Math.round(aariDesignerTotal * 100) / 100,
    sareePrePleatingTotal: Math.round(sareePrePleatingTotal * 100) / 100,
    ownTailorTotal: Math.round(ownTailorTotal * 100) / 100,
    totalBalanceDue: Math.round(totalBalanceDue * 100) / 100,
    totalPieces,
    totalCount: records.length,
  };
};

const loadLocalRecords = (): TailorCostRecord[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLocalRecords = (records: TailorCostRecord[]) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
};

interface DraftItemRow {
  itemName: string;
  workDescription: string;
  customerRef: string;
  stitchingOrderNumber: string;
  quantity: string;
  rate: string;
}

const createEmptyRow = (): DraftItemRow => ({
  itemName: '',
  workDescription: '',
  customerRef: '',
  stitchingOrderNumber: '',
  quantity: '1',
  rate: '',
});

const getWorkerBadgeStyle = (type: TailorCostWorkerType) => {
  switch (type) {
    case 'Aari Designer':
      return 'bg-[#FAF0DD] text-[#720156] border-[#E2BF71]';
    case 'Saree Pre-Pleating':
      return 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200';
    case 'Own Tailor':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    default:
      return 'bg-amber-50 text-amber-900 border-amber-300';
  }
};

const getStatusBadgeStyle = (status: TailorCostPaymentStatus) => {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Partial':
      return 'bg-amber-50 text-amber-900 border-amber-300';
    default:
      return 'bg-purple-100 text-purple-800 border-purple-300';
  }
};

export default function TailorCostsPage() {
  const { user } = useAdminAuthStore();
  const canEditOrDelete = user?.role === 'admin' || user?.role === 'manager';
  const dispatchOrders = useStitchingStore((s) => s.dispatchOrders);
  const fetchDispatchOrders = useStitchingStore((s) => s.fetchDispatchOrders);

  const [records, setRecords] = useState<TailorCostRecord[]>([]);
  const [summary, setSummary] = useState<TailorCostSummary>({
    thisMonthTotal: 0,
    allTimeTotal: 0,
    blouseTailorTotal: 0,
    aariDesignerTotal: 0,
    sareePrePleatingTotal: 0,
    ownTailorTotal: 0,
    totalBalanceDue: 0,
    totalPieces: 0,
    totalCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  // Filters
  const [workerTab, setWorkerTab] = useState<'all' | TailorCostWorkerType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TailorCostPaymentStatus>('all');
  const [monthFilter, setMonthFilter] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TailorCostRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [viewRecord, setViewRecord] = useState<TailorCostRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TailorCostRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form Fields
  const [entryDate, setEntryDate] = useState<string>(getTodayLocalDate());
  const [workerType, setWorkerType] = useState<TailorCostWorkerType>('Blouse Tailor');
  const [workerName, setWorkerName] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [stitchingOrderNumber, setStitchingOrderNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [draftItems, setDraftItems] = useState<DraftItemRow[]>([createEmptyRow()]);
  const [paymentMethod, setPaymentMethod] = useState<TailorCostPaymentMethod>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<TailorCostPaymentStatus>('Paid');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [notes, setNotes] = useState('');

  const fetchRecords = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (monthFilter) params.set('month', monthFilter);
      const qs = params.toString();

      const wageParams = new URLSearchParams();
      wageParams.set('category', 'Tailor & Staff Wages');
      if (monthFilter) wageParams.set('month', monthFilter);

      const [res, wageRes] = await Promise.all([
        api.get(`/expenses/tailor-costs${qs ? `?${qs}` : ''}`),
        api.get(`/expenses?${wageParams.toString()}`).catch(() => null),
      ]);

      const switchedWageRecords: TailorCostRecord[] =
        wageRes?.data?.success && Array.isArray(wageRes.data.data?.expenses)
          ? (wageRes.data.data.expenses as ExpenseItem[])
              .filter((e) => e.category === 'Tailor & Staff Wages')
              .map(mapWageExpenseToTailorCost)
          : [];

      if (res.data?.success && res.data.data) {
        setUsingLocalFallback(false);
        const list: TailorCostRecord[] = res.data.data.records || [];
        const merged = [...list, ...switchedWageRecords].sort((a, b) =>
          (b.entryDate || '').localeCompare(a.entryDate || '')
        );
        setRecords(merged);
        setSummary(computeSummary(merged, monthFilter));
        return;
      }
    } catch (error: any) {
      if (error?.response?.status === 404 || error?.code === 'ERR_NETWORK') {
        const local = loadLocalRecords();
        setUsingLocalFallback(true);
        setRecords(local);
        setSummary(computeSummary(local, monthFilter));
        return;
      }
      toast.error(error?.customMessage || 'Failed to load tailor & Aari cost records');
    } finally {
      setIsLoading(false);
    }
  }, [monthFilter]);

  useEffect(() => {
    fetchRecords();
    fetchDispatchOrders();
  }, [fetchRecords, fetchDispatchOrders]);

  const knownWorkerNames = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.workerName) set.add(r.workerName);
    }
    for (const o of dispatchOrders) {
      if (o.assignedTailor) set.add(o.assignedTailor);
    }
    return Array.from(set).sort();
  }, [records, dispatchOrders]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (monthFilter && rec.entryDate && !rec.entryDate.startsWith(monthFilter)) return false;
      if (workerTab !== 'all' && rec.workerType !== workerTab) return false;
      if (statusFilter !== 'all' && rec.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.workerName.toLowerCase().includes(q) ||
        (rec.customerName || '').toLowerCase().includes(q) ||
        (rec.stitchingOrderNumber || '').toLowerCase().includes(q) ||
        (rec.notes || '').toLowerCase().includes(q) ||
        rec.items.some(
          (it) =>
            it.itemName.toLowerCase().includes(q) ||
            (it.workDescription || '').toLowerCase().includes(q) ||
            (it.customerRef || '').toLowerCase().includes(q)
        )
      );
    });
  }, [records, monthFilter, workerTab, statusFilter, searchQuery]);

  const draftTotalAmount = useMemo(() => {
    return (
      Math.round(
        draftItems.reduce((sum, r) => {
          const qty = Math.max(1, Math.floor(Number(r.quantity) || 1));
          const rate = Math.max(0, Number(r.rate) || 0);
          return sum + qty * rate;
        }, 0) * 100
      ) / 100
    );
  }, [draftItems]);

  const draftTotalPieces = useMemo(() => {
    return draftItems.reduce((sum, r) => sum + Math.max(1, Math.floor(Number(r.quantity) || 1)), 0);
  }, [draftItems]);

  const computedPaidPreview = useMemo(() => {
    if (paymentStatus === 'Paid') return draftTotalAmount;
    if (paymentStatus === 'Pending') return 0;
    const p = Number(amountPaid) || 0;
    return Math.round(Math.min(draftTotalAmount, Math.max(0, p)) * 100) / 100;
  }, [paymentStatus, draftTotalAmount, amountPaid]);

  const computedBalancePreview = useMemo(
    () => Math.round(Math.max(0, draftTotalAmount - computedPaidPreview) * 100) / 100,
    [draftTotalAmount, computedPaidPreview]
  );

  const openCreateModal = (defaultType: TailorCostWorkerType = 'Blouse Tailor') => {
    setEditingRecord(null);
    setEntryDate(getTodayLocalDate());
    setWorkerType(defaultType);
    setWorkerName('');
    setWorkerPhone('');
    setStitchingOrderNumber('');
    setCustomerName('');
    setDraftItems([createEmptyRow()]);
    setPaymentMethod('Cash');
    setPaymentStatus('Paid');
    setAmountPaid('');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: TailorCostRecord) => {
    setEditingRecord(rec);
    setEntryDate(rec.entryDate);
    setWorkerType(rec.workerType);
    setWorkerName(rec.workerName);
    setWorkerPhone(rec.workerPhone || '');
    setStitchingOrderNumber(rec.stitchingOrderNumber || '');
    setCustomerName(rec.customerName || '');
    setDraftItems(
      rec.items.length > 0
        ? rec.items.map((it) => ({
            itemName: it.itemName,
            workDescription: it.workDescription || '',
            customerRef: it.customerRef || '',
            stitchingOrderNumber: it.stitchingOrderNumber || '',
            quantity: String(it.quantity || 1),
            rate: String(it.rate ?? ''),
          }))
        : [createEmptyRow()]
    );
    setPaymentMethod(rec.paymentMethod);
    setPaymentStatus(rec.paymentStatus);
    setAmountPaid(String(rec.amountPaid ?? ''));
    setNotes(rec.notes || '');
    setIsModalOpen(true);
  };

  const handleLinkStitchingJob = (jobNumber: string) => {
    setStitchingOrderNumber(jobNumber);
    if (!jobNumber) return;
    const found = dispatchOrders.find((o) => o.stitchingOrderNumber === jobNumber);
    if (!found) return;
    setCustomerName(found.customerName || '');
    if (found.assignedTailor && !workerName.trim() && workerType === 'Blouse Tailor') {
      setWorkerName(found.assignedTailor);
    }
    const defaultWorkDesc =
      workerType === 'Aari Designer'
        ? 'Aari / embroidery work'
        : workerType === 'Saree Pre-Pleating'
          ? 'Saree pre-pleating & box folding'
          : 'Blouse stitching';
    if (found.garments && found.garments.length > 0) {
      setDraftItems(
        found.garments.map((g) => ({
          itemName: g.categoryName,
          workDescription: defaultWorkDesc,
          customerRef: found.customerName || '',
          stitchingOrderNumber: found.stitchingOrderNumber,
          quantity: String(Math.max(1, g.quantity || 1)),
          rate: '',
        }))
      );
    } else if (found.categoryName) {
      setDraftItems([
        {
          itemName: found.categoryName,
          workDescription: defaultWorkDesc,
          customerRef: found.customerName || '',
          stitchingOrderNumber: found.stitchingOrderNumber,
          quantity: '1',
          rate: '',
        },
      ]);
    }
    toast.success(`Linked job ${found.stitchingOrderNumber} (${found.customerName})`);
  };

  const handleUpdateRow = (idx: number, field: keyof DraftItemRow, value: string) => {
    setDraftItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setDraftItems((prev) => [...prev, createEmptyRow()]);
  };

  const handleRemoveRow = (idx: number) => {
    if (draftItems.length === 1) return;
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerName.trim()) {
      toast.error('Please enter Tailor, Aari Designer, or Pre-Pleating name.');
      return;
    }

    const validItems: TailorCostItem[] = draftItems
      .map((row) => {
        const name = row.itemName.trim();
        const qty = Math.max(1, Math.floor(Number(row.quantity) || 1));
        const rate = Math.round(Math.max(0, Number(row.rate) || 0) * 100) / 100;
        return {
          itemName: name,
          workDescription: row.workDescription.trim(),
          customerRef: row.customerRef.trim() || customerName.trim(),
          stitchingOrderNumber: row.stitchingOrderNumber.trim() || stitchingOrderNumber.trim(),
          quantity: qty,
          rate,
          lineTotal: Math.round(qty * rate * 100) / 100,
        };
      })
      .filter((it) => Boolean(it.itemName));

    if (validItems.length === 0) {
      toast.error('Please enter at least one blouse / work charge row.');
      return;
    }

    const totalPieces = validItems.reduce((s, i) => s + i.quantity, 0);
    const totalAmount = Math.round(validItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
    const paid =
      paymentStatus === 'Paid'
        ? totalAmount
        : paymentStatus === 'Pending'
          ? 0
          : Math.round(Math.min(totalAmount, Math.max(0, Number(amountPaid) || 0)) * 100) / 100;
    const normalizedStatus: TailorCostPaymentStatus =
      paid <= 0 ? 'Pending' : paid >= totalAmount ? 'Paid' : 'Partial';

    const payload = {
      entryDate: entryDate || getTodayLocalDate(),
      workerType,
      workerName: workerName.trim(),
      workerPhone: workerPhone.trim(),
      stitchingOrderNumber: stitchingOrderNumber.trim(),
      customerName: customerName.trim(),
      items: validItems,
      totalPieces,
      totalAmount,
      paymentMethod,
      paymentStatus: normalizedStatus,
      amountPaid: paid,
      balanceDue: Math.round(Math.max(0, totalAmount - paid) * 100) / 100,
      notes: notes.trim(),
    };

    setIsSaving(true);
    try {
      if (editingRecord) {
        if (editingRecord._id.startsWith(WAGE_EXPENSE_PREFIX)) {
          const legacyExpenseId = editingRecord._id.slice(WAGE_EXPENSE_PREFIX.length);
          const createRes = await api.post('/expenses/tailor-costs', payload);
          if (createRes.data?.success) {
            await api.delete(`/expenses/${legacyExpenseId}`).catch(() => {});
            toast.success('Tailor & staff wage updated and migrated!');
            setIsModalOpen(false);
            await fetchRecords();
          }
          return;
        }
        if (usingLocalFallback || editingRecord._id.startsWith('tc-local-')) {
          const updated = records.map((r) =>
            r._id === editingRecord._id
              ? { ...r, ...payload, updatedAt: new Date().toISOString() }
              : r
          );
          setRecords(updated);
          setSummary(computeSummary(updated, monthFilter));
          saveLocalRecords(updated);
          toast.success('Tailor / Aari cost updated (local storage)');
          setIsModalOpen(false);
          return;
        }
        const res = await api.put(`/expenses/tailor-costs/${editingRecord._id}`, payload);
        if (res.data?.success) {
          toast.success('Tailor / Aari cost updated!');
          setIsModalOpen(false);
          await fetchRecords();
        }
      } else {
        try {
          const res = await api.post('/expenses/tailor-costs', payload);
          if (res.data?.success) {
            toast.success('Tailor / Aari cost saved!');
            setIsModalOpen(false);
            await fetchRecords();
            return;
          }
        } catch (err: any) {
          if (err?.response?.status === 404 || err?.code === 'ERR_NETWORK') {
            const localRec: TailorCostRecord = {
              _id: `tc-local-${Date.now()}`,
              ...payload,
              recordedByName:
                `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Admin',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            const next = [localRec, ...loadLocalRecords()];
            setUsingLocalFallback(true);
            setRecords(next);
            setSummary(computeSummary(next, monthFilter));
            saveLocalRecords(next);
            toast.success('Saved locally (redeploy backend to sync with database)');
            setIsModalOpen(false);
            return;
          }
          throw err;
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not save tailor cost entry');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickMarkPaid = async (rec: TailorCostRecord) => {
    try {
      if (usingLocalFallback || rec._id.startsWith('tc-local-')) {
        const updated = records.map((r) =>
          r._id === rec._id
            ? { ...r, paymentStatus: 'Paid' as const, amountPaid: r.totalAmount, balanceDue: 0 }
            : r
        );
        setRecords(updated);
        setSummary(computeSummary(updated, monthFilter));
        saveLocalRecords(updated);
        toast.success(`Marked ${rec.workerName} entry as Paid`);
        return;
      }
      const res = await api.put(`/expenses/tailor-costs/${rec._id}`, {
        paymentStatus: 'Paid',
        amountPaid: rec.totalAmount,
      });
      if (res.data?.success) {
        toast.success(`Marked ${rec.workerName} entry as Paid`);
        await fetchRecords();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not update payment status');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget._id.startsWith(WAGE_EXPENSE_PREFIX)) {
        const legacyExpenseId = deleteTarget._id.slice(WAGE_EXPENSE_PREFIX.length);
        const res = await api.delete(`/expenses/${legacyExpenseId}`);
        if (res.data?.success) {
          toast.success('Tailor & staff wage entry deleted');
          setDeleteTarget(null);
          await fetchRecords();
        }
        return;
      }
      if (usingLocalFallback || deleteTarget._id.startsWith('tc-local-')) {
        const next = records.filter((r) => r._id !== deleteTarget._id);
        setRecords(next);
        setSummary(computeSummary(next, monthFilter));
        saveLocalRecords(next);
        toast.success('Entry deleted');
        setDeleteTarget(null);
        return;
      }
      const res = await api.delete(`/expenses/tailor-costs/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success('Tailor / Aari cost entry deleted');
        setDeleteTarget(null);
        await fetchRecords();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete entry');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      toast.error('No records to export.');
      return;
    }
    const headers = [
      'Date',
      'Worker Type',
      'Tailor / Designer Name',
      'Customer Name',
      'Job #',
      'Blouse / Work Items',
      'Total Pcs',
      'Total Amount (INR)',
      'Amount Paid (INR)',
      'Balance Due (INR)',
      'Payment Mode',
      'Payment Status',
      'Notes',
    ];
    const rows = filteredRecords.map((r) => [
      r.entryDate,
      r.workerType,
      r.workerName,
      r.customerName || '',
      r.stitchingOrderNumber || '',
      r.items
        .map(
          (i) =>
            `${i.itemName}${i.workDescription ? ` (${i.workDescription})` : ''} x${i.quantity} @${i.rate}`
        )
        .join(' | '),
      r.totalPieces,
      r.totalAmount,
      r.amountPaid,
      r.balanceDue,
      r.paymentMethod,
      r.paymentStatus,
      r.notes || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nalmara-tailor-aari-costs-${getTodayLocalDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported successfully');
  };

  const itemLabels = useMemo(() => {
    if (workerType === 'Aari Designer') {
      return {
        heading: 'Aari Work Blouse Charge Details',
        itemLabel: 'Blouse / Saree Name *',
        itemPlaceholder: 'e.g. Bridal Silk Blouse',
        descLabel: 'Aari Work Design Details',
        descPlaceholder: 'e.g. Peacock zardozi, hand sleeve, stone border',
        rateLabel: 'Aari Charge (₹) *',
      };
    }
    if (workerType === 'Saree Pre-Pleating') {
      return {
        heading: 'Saree Pre-Pleating Charge Details',
        itemLabel: 'Saree Name / Type *',
        itemPlaceholder: 'e.g. Kanchipuram Silk Saree, Bridal Muhurtham Saree',
        descLabel: 'Pre-Pleating Details',
        descPlaceholder: 'e.g. Box folding, iron & pin setting, pallu pleating',
        rateLabel: 'Pre-Pleating Charge (₹) *',
      };
    }
    if (workerType === 'Own Tailor') {
      return {
        heading: 'Own Tailor Salary / Wage Details',
        itemLabel: 'Wage / Work Type *',
        itemPlaceholder: 'e.g. Monthly Salary / Weekly Wage / Overtime',
        descLabel: 'Period / Details',
        descPlaceholder: 'e.g. Dec 1 - Dec 15 or 28 working days',
        rateLabel: 'Amount (₹) *',
      };
    }
    return {
      heading: 'Blouse Tailor Stitching Charge Details',
      itemLabel: 'Blouse / Garment Name *',
      itemPlaceholder: 'e.g. Model Blouse, Princess Cut Blouse',
      descLabel: 'Stitching Details',
      descPlaceholder: 'e.g. With lining, piping, puff sleeve',
      rateLabel: 'Rate / Piece (₹) *',
    };
  }, [workerType]);

  return (
    <div className="space-y-5 text-[#2B1726]">
      {/* Desktop Banner */}
      <div className="hidden sm:block">
        <AdminPageBanner
          badge="Workshop Expenses • Stitching & Embroidery"
          title="Tailor &"
          titleHighlight="Aari Work Cost"
          countBadge={`${summary.totalCount} Entries`}
          subtitle="Track blouse piece-rate tailor charges and bridal Aari designer work costs per blouse and customer."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal('Blouse Tailor')}
                className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-2 shadow-[0_6px_20px_rgba(226,191,113,0.4)] cursor-pointer border border-[#FFFDF9]"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Tailor / Aari Cost</span>
              </button>
            </div>
          }
        />
      </div>

      {/* Compact Mobile Header */}
      <div
        className="sm:hidden rounded-2xl p-4 border-[1.5px] border-[#E2BF71]/80 text-white shadow-lg space-y-3"
        style={{
          background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
              Workshop Expenses
            </p>
            <h1 className="font-serif font-bold text-xl leading-tight">
              Tailor &amp; Aari Cost
            </h1>
            <p className="text-[11px] text-[#FCE8A8]/85 mt-0.5">
              {summary.totalCount} entries • {formatCurrency(summary.thisMonthTotal)} this month
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="Export CSV"
            className="p-2 rounded-xl bg-white/10 border border-[#E2BF71]/60 text-[#FCE8A8] cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('Blouse Tailor')}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Tailor / Aari Cost</span>
        </button>
      </div>

      {usingLocalFallback && (
        <div className="rounded-2xl px-4 py-2.5 bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Saving entries locally until the updated backend API (<code>/api/expenses/tailor-costs</code>) is deployed to Render.
          </span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        <div className="rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 bg-white border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
              This Month Total
            </span>
            <Wallet className="w-4 h-4 text-[#C8942D]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-[#3D0231]">
            {formatCurrency(summary.thisMonthTotal)}
          </p>
          <p className="text-[10.5px] text-[#6F4B62] mt-1">
            All-time: {formatCurrency(summary.allTimeTotal)}
          </p>
        </div>

        <div
          onClick={() => setWorkerTab('Blouse Tailor')}
          className="cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 bg-white border-[1.5px] border-[#E2BF71] hover:border-amber-400 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-amber-800">
              Blouse Tailor
            </span>
            <Scissors className="w-4 h-4 text-amber-700" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-amber-950">
            {formatCurrency(summary.blouseTailorTotal)}
          </p>
          <p className="text-[10.5px] text-[#6F4B62] mt-1">
            Piece-rate stitching charges
          </p>
        </div>

        <div
          onClick={() => setWorkerTab('Aari Designer')}
          className="cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 bg-white border-[1.5px] border-[#E2BF71] hover:border-[#720156] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
              Aari Designer
            </span>
            <Sparkles className="w-4 h-4 text-[#720156]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-[#720156]">
            {formatCurrency(summary.aariDesignerTotal)}
          </p>
          <p className="text-[10.5px] text-[#6F4B62] mt-1">
            Bridal &amp; embroidery charges
          </p>
        </div>

        <div
          onClick={() => setWorkerTab('Saree Pre-Pleating')}
          className="cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 bg-white border-[1.5px] border-[#E2BF71] hover:border-fuchsia-400 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-fuchsia-800">
              Saree Pre-Pleating
            </span>
            <Layers className="w-4 h-4 text-fuchsia-700" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-fuchsia-900">
            {formatCurrency(summary.sareePrePleatingTotal || 0)}
          </p>
          <p className="text-[10.5px] text-[#6F4B62] mt-1">
            Pleating &amp; box folding charges
          </p>
        </div>

        <div
          onClick={() => setStatusFilter('Pending')}
          className="cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 bg-white border-[1.5px] border-[#E2BF71] hover:border-rose-400 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-rose-800">
              Pending Due
            </span>
            <Clock className="w-4 h-4 text-rose-700" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-rose-700">
            {formatCurrency(summary.totalBalanceDue)}
          </p>
          <p className="text-[10.5px] text-[#6F4B62] mt-1">
            Balance to pay tailors
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['all', ...WORKER_TYPES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setWorkerTab(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                workerTab === tab
                  ? 'bg-gradient-to-r from-[#720156] to-[#9E0277] text-[#FCE8A8] shadow-sm'
                  : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
              }`}
            >
              {tab === 'all' ? 'All Workers' : getWorkerTypeDisplayLabel(tab)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A6020] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tailor, designer, blouse, customer..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A6020] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TailorCostPaymentStatus)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer"
          >
            <option value="all">Payment Status: All</option>
            {PAYMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="w-4 h-4 text-[#8A6020] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Filter by month"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
              />
            </div>
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="px-2.5 py-2.5 rounded-xl bg-[#FAF0DD] text-[#720156] text-xs font-bold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Records List */}
      {isLoading ? (
        <div className="bg-white rounded-[22px] p-14 border-[1.5px] border-[#E2BF71] flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#720156]" />
          <p className="text-xs text-[#6F4B62]">Loading tailor &amp; Aari cost entries...</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-white rounded-[22px] p-12 border-[1.5px] border-dashed border-[#E2BF71] text-center space-y-2.5">
          <Scissors className="w-9 h-9 text-[#C8942D] mx-auto" />
          <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
            No tailor or Aari work cost entries yet
          </h3>
          <p className="text-xs text-[#6F4B62] max-w-md mx-auto">
            Click <strong>Add Tailor / Aari Cost</strong> to record blouse piece-rate tailor charges and Aari work designer fees.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredRecords.map((rec) => (
              <div
                key={rec._id}
                className="rounded-2xl bg-white border-[1.5px] border-[#E2BF71] p-4 shadow-sm space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getWorkerBadgeStyle(
                          rec.workerType
                        )}`}
                      >
                        {getWorkerTypeDisplayLabel(rec.workerType)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeStyle(
                          rec.paymentStatus
                        )}`}
                      >
                        {rec.paymentStatus}
                      </span>
                    </div>
                    <h4 className="font-serif font-bold text-base text-[#2B1726]">
                      {rec.workerName}
                    </h4>
                    <p className="text-[11px] text-[#8A6020]">{rec.entryDate}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-base font-extrabold text-[#4A0D3F] tabular-nums">
                      {formatCurrency(rec.totalAmount)}
                    </p>
                    {rec.balanceDue > 0 && (
                      <p className="text-[10.5px] font-bold text-rose-700">
                        Due: {formatCurrency(rec.balanceDue)}
                      </p>
                    )}
                  </div>
                </div>

                {(rec.customerName || rec.stitchingOrderNumber) && (
                  <p className="text-[11px] text-[#5B4152] bg-[#FAF8F5] px-2.5 py-1.5 rounded-lg border border-[#EEDDBB]">
                    For:{' '}
                    <strong>{rec.customerName || 'Workshop Order'}</strong>
                    {rec.stitchingOrderNumber ? ` (${rec.stitchingOrderNumber})` : ''}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {rec.items.map((it, i) => (
                    <span
                      key={`${rec._id}-mi-${i}`}
                      className="px-2 py-1 rounded-lg bg-[#FAF3E6] border border-[#E2BF71]/70 text-[10.5px] font-semibold text-[#4A0D3F]"
                    >
                      {it.itemName} ×{it.quantity} ({formatCurrency(it.lineTotal)})
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EEDDBB]">
                  {rec.balanceDue > 0 && (
                    <button
                      type="button"
                      onClick={() => handleQuickMarkPaid(rec)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Paid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewRecord(rec)}
                    className="p-2 rounded-lg bg-[#FAF0DD] text-[#4A0D3F]"
                    aria-label="View details"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {(canEditOrDelete || usingLocalFallback || rec._id.startsWith('tc-local-')) && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="p-2 rounded-lg bg-[#FAF3E6] text-[#720156]"
                        aria-label="Edit entry"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rec)}
                        className="p-2 rounded-lg bg-rose-50 text-rose-600"
                        aria-label="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr
                    className="text-[#FCE8A8] text-[10.5px] uppercase tracking-wider"
                    style={{
                      background: 'linear-gradient(135deg, #3D0231 0%, #580142 100%)',
                    }}
                  >
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Worker Type / Name</th>
                    <th className="py-3.5 px-4">Blouse / Aari Work Details</th>
                    <th className="py-3.5 px-4">Total / Paid</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEDDBB]">
                  {filteredRecords.map((rec) => (
                    <tr key={rec._id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#5B4152]">
                        {rec.entryDate}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border mb-1 ${getWorkerBadgeStyle(
                            rec.workerType
                          )}`}
                        >
                          {getWorkerTypeDisplayLabel(rec.workerType)}
                        </span>
                        <p className="font-bold text-[#2B1726]">{rec.workerName}</p>
                        {rec.workerPhone && (
                          <p className="text-[10.5px] text-[#8A6020]">{rec.workerPhone}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[340px]">
                        {(rec.customerName || rec.stitchingOrderNumber) && (
                          <p className="text-[10.5px] font-bold text-[#720156] mb-1">
                            Customer: {rec.customerName || '—'}
                            {rec.stitchingOrderNumber ? ` • ${rec.stitchingOrderNumber}` : ''}
                          </p>
                        )}
                        <div className="space-y-0.5">
                          {rec.items.slice(0, 3).map((it, idx) => (
                            <p key={`${rec._id}-d-${idx}`} className="text-[11px] text-[#2B1726]">
                              <strong>{it.itemName}</strong>
                              {it.workDescription ? ` — ${it.workDescription}` : ''}{' '}
                              <span className="text-[#8A6020]">
                                (×{it.quantity} • {formatCurrency(it.lineTotal)})
                              </span>
                            </p>
                          ))}
                          {rec.items.length > 3 && (
                            <p className="text-[10px] font-bold text-[#8A6020]">
                              +{rec.items.length - 3} more item(s)
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-extrabold text-sm text-[#4A0D3F] tabular-nums">
                          {formatCurrency(rec.totalAmount)}
                        </p>
                        <p className="text-[10.5px] text-emerald-700 font-semibold">
                          Paid: {formatCurrency(rec.amountPaid)} ({rec.paymentMethod})
                        </p>
                        {rec.balanceDue > 0 && (
                          <p className="text-[10.5px] text-rose-700 font-bold">
                            Due: {formatCurrency(rec.balanceDue)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeStyle(
                            rec.paymentStatus
                          )}`}
                        >
                          {rec.paymentStatus === 'Paid' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {rec.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {rec.balanceDue > 0 && (
                            <button
                              type="button"
                              onClick={() => handleQuickMarkPaid(rec)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewRecord(rec)}
                            className="p-1.5 rounded-lg bg-[#FAF0DD] hover:bg-[#E2BF71]/40 text-[#4A0D3F] cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(canEditOrDelete ||
                            usingLocalFallback ||
                            rec._id.startsWith('tc-local-')) && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(rec)}
                                className="p-1.5 rounded-lg bg-[#FAF3E6] hover:bg-[#FFE59E] text-[#720156] cursor-pointer"
                                title="Edit Entry"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(rec)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                title="Delete Entry"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92vh] rounded-[24px] bg-[#FFFDF9] border-[1.5px] border-[#E2BF71] shadow-2xl overflow-hidden flex flex-col">
            <div
              className="px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0"
              style={{
                background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)',
              }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                  Stitching &amp; Embroidery Cost Entry
                </p>
                <h2 className="font-serif font-bold text-lg sm:text-xl">
                  {editingRecord ? 'Edit Tailor / Aari Cost' : 'Add Tailor / Aari Work Cost'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/15 text-[#FCE8A8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              {/* Worker Type Selector */}
              <div className="space-y-1.5">
                <label className="block font-bold text-[#2B1726]">Select Worker Type *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {(
                    [
                      {
                        type: 'Blouse Tailor' as const,
                        label: 'Blouse Tailor',
                        sub: 'Per-blouse stitching',
                        icon: Scissors,
                      },
                      {
                        type: 'Aari Designer' as const,
                        label: 'Aari Designer',
                        sub: 'Bridal & Aari work',
                        icon: Sparkles,
                      },
                      {
                        type: 'Saree Pre-Pleating' as const,
                        label: 'Saree Pre-Pleating',
                        sub: 'Pleating & box folding',
                        icon: Layers,
                      },
                      {
                        type: 'Own Tailor' as const,
                        label: 'Tailor & Staff Wages',
                        sub: 'Salary / weekly wages',
                        icon: Users,
                      },
                    ]
                  ).map(({ type, label, sub, icon: Icon }) => {
                    const active = workerType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setWorkerType(type)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          active
                            ? 'bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FCE8A8] border-[#E2BF71] shadow-sm'
                            : 'bg-[#FAF8F5] text-[#4A0D3F] border-[#E8DCC8] hover:border-[#E2BF71]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-bold truncate">{label}</p>
                          <p
                            className={`text-[10px] truncate ${
                              active ? 'text-[#FCE8A8]/80' : 'text-[#8A6020]'
                            }`}
                          >
                            {sub}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date, Worker Name, Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">Entry Date *</label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">
                    {workerType === 'Aari Designer'
                      ? 'Aari Designer Name *'
                      : workerType === 'Saree Pre-Pleating'
                        ? 'Pre-Pleating Artist / Drapist Name *'
                        : workerType === 'Own Tailor'
                          ? 'Tailor / Staff Name *'
                          : 'Tailor Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    list="known-workers-list"
                    value={workerName}
                    onChange={(e) => setWorkerName(e.target.value)}
                    placeholder={
                      workerType === 'Aari Designer'
                        ? 'e.g. Meena Aari Works'
                        : workerType === 'Saree Pre-Pleating'
                          ? 'e.g. Lakshmi Saree Draping'
                          : 'e.g. Master Murugan'
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] font-medium"
                  />
                  <datalist id="known-workers-list">
                    {knownWorkerNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">Phone (Optional)</label>
                  <input
                    type="text"
                    value={workerPhone}
                    onChange={(e) => setWorkerPhone(e.target.value)}
                    placeholder="+91 98421 XXXXX"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8]"
                  />
                </div>
              </div>

              {/* Optional Link from Stitching Job */}
              {workerType !== 'Own Tailor' && (
                <div className="p-3.5 rounded-2xl bg-[#FAF3E6]/65 border border-[#E2BF71]/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#720156]">
                      {workerType === 'Saree Pre-Pleating'
                        ? 'For Which Saree / Customer? (Optional Quick Link)'
                        : 'For Which Blouse / Customer? (Optional Quick Link)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={stitchingOrderNumber}
                      onChange={(e) => handleLinkStitchingJob(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/70 text-xs font-medium"
                    >
                      <option value="">-- Link Stitching Job (Opt.) --</option>
                      {dispatchOrders.map((o) => (
                        <option key={o._id} value={o.stitchingOrderNumber}>
                          {o.stitchingOrderNumber} — {o.customerName} ({o.categoryName})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer name (e.g. Kavitha)"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/70 text-xs"
                    />
                    <input
                      type="text"
                      value={stitchingOrderNumber}
                      onChange={(e) => setStitchingOrderNumber(e.target.value)}
                      placeholder="Job # (e.g. STITCH-2004)"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/70 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Itemized Rows */}
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#E2BF71]/80 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#4A0D3F]">{itemLabels.heading}</span>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="px-3 py-1.5 rounded-xl bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draftItems.map((row, idx) => {
                    const qty = Math.max(1, Math.floor(Number(row.quantity) || 1));
                    const rate = Math.max(0, Number(row.rate) || 0);
                    const rowTotal = Math.round(qty * rate * 100) / 100;
                    return (
                      <div
                        key={`tc-row-${idx}`}
                        className="bg-white rounded-xl border border-[#E8DCC8] p-3 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-5">
                            <label className="text-[10px] font-bold text-[#8A6020] block mb-0.5">
                              {itemLabels.itemLabel}
                            </label>
                            <input
                              type="text"
                              required
                              value={row.itemName}
                              onChange={(e) => handleUpdateRow(idx, 'itemName', e.target.value)}
                              placeholder={itemLabels.itemPlaceholder}
                              className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="text-[10px] font-bold text-[#8A6020] block mb-0.5">
                              Qty
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={row.quantity}
                              onChange={(e) => handleUpdateRow(idx, 'quantity', e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-center font-bold"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="text-[10px] font-bold text-[#8A6020] block mb-0.5">
                              {itemLabels.rateLabel}
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              required
                              value={row.rate}
                              onChange={(e) => handleUpdateRow(idx, 'rate', e.target.value)}
                              placeholder="0"
                              className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#720156]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={row.workDescription}
                            onChange={(e) => handleUpdateRow(idx, 'workDescription', e.target.value)}
                            placeholder={itemLabels.descPlaceholder}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-[11px]"
                          />
                          <div className="flex items-center justify-between sm:justify-end gap-2">
                            <span className="font-mono font-bold text-xs text-[#4A0D3F]">
                              Line: {formatCurrency(rowTotal)}
                            </span>
                            {draftItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(idx)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Payment Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF0DD]/50 p-3.5 rounded-2xl border border-[#E2BF71]">
                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">Payment Mode</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as TailorCostPaymentMethod)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/70 font-bold"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => {
                      const next = e.target.value as TailorCostPaymentStatus;
                      setPaymentStatus(next);
                      if (next === 'Partial' && !amountPaid) {
                        setAmountPaid('0');
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/70 font-bold"
                  >
                    {PAYMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#2B1726] mb-1">
                    {paymentStatus === 'Partial' ? 'Amount Paid (₹)' : 'Total Payable'}
                  </label>
                  {paymentStatus === 'Partial' ? (
                    <input
                      type="number"
                      min="0"
                      max={draftTotalAmount}
                      step="0.01"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71] font-bold text-emerald-800"
                    />
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-white border border-[#E2BF71] font-black text-sm text-[#4A0D3F] flex items-center gap-1">
                      <IndianRupee className="w-3.5 h-3.5 text-[#C8942D]" />
                      {formatCurrency(draftTotalAmount).replace('₹', '')}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2BF71]/60 text-xs">
                  <span className="font-semibold text-[#5B4152]">
                    Total Pieces: <strong>{draftTotalPieces}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-bold text-[#4A0D3F]">
                      Total: {formatCurrency(draftTotalAmount)}
                    </span>
                    <span className="font-bold text-emerald-800">
                      Paid: {formatCurrency(computedPaidPreview)}
                    </span>
                    <span className="font-bold text-rose-700">
                      Balance: {formatCurrency(computedBalancePreview)}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#2B1726] mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any extra remarks about Aari stone cost, thread/lining material, or advance adjusted..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8]"
                />
              </div>

              <div className="pt-3 border-t border-[#E8DCC8] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#E2BF71] text-[#4A0D3F] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FFF6D6] via-[#FFE59E] to-[#E2BF71] text-[#2B1726] font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingRecord ? 'Update Cost Entry' : 'Save Cost Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewRecord && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[24px] bg-[#FFFDF9] border-[1.5px] border-[#E2BF71] shadow-2xl overflow-hidden text-xs">
            <div
              className="px-6 py-4 text-white flex items-center justify-between"
              style={{
                background: 'linear-gradient(135deg, #3D0231 0%, #580142 100%)',
              }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                  {viewRecord.workerType}
                </p>
                <h3 className="font-serif font-bold text-lg">{viewRecord.workerName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="p-1.5 rounded-full hover:bg-white/15 text-[#FCE8A8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-[#FAF8F5] p-3.5 rounded-xl border border-[#EEDDBB]">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8A6020] block">Date</span>
                  <strong>{viewRecord.entryDate}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8A6020] block">Payment</span>
                  <strong>
                    {viewRecord.paymentMethod} • {viewRecord.paymentStatus}
                  </strong>
                </div>
                {(viewRecord.customerName || viewRecord.stitchingOrderNumber) && (
                  <div className="col-span-2">
                    <span className="text-[10px] uppercase font-bold text-[#8A6020] block">
                      Customer / Job Reference
                    </span>
                    <strong>
                      {viewRecord.customerName || '—'}
                      {viewRecord.stitchingOrderNumber
                        ? ` (${viewRecord.stitchingOrderNumber})`
                        : ''}
                    </strong>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {viewRecord.items.map((it, i) => (
                  <div
                    key={`vw-${i}`}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#EEDDBB]"
                  >
                    <div>
                      <p className="font-bold text-[#2B1726]">{it.itemName}</p>
                      {it.workDescription && (
                        <p className="text-[11px] text-[#6F4B62]">{it.workDescription}</p>
                      )}
                      <p className="text-[10.5px] text-[#8A6020]">
                        {it.quantity} × {formatCurrency(it.rate)}
                      </p>
                    </div>
                    <strong className="text-[#4A0D3F] tabular-nums">
                      {formatCurrency(it.lineTotal)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[#EEDDBB] pt-3">
                <span className="font-bold text-[#4A0D3F]">Total: {formatCurrency(viewRecord.totalAmount)}</span>
                <span className="font-bold text-emerald-700">Paid: {formatCurrency(viewRecord.amountPaid)}</span>
                <span className="font-bold text-rose-700">Due: {formatCurrency(viewRecord.balanceDue)}</span>
              </div>

              {viewRecord.notes && (
                <p className="p-3 rounded-xl bg-[#FFF9EC] border border-[#E2BF71] text-[#2B1726]">
                  {viewRecord.notes}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewRecord(null)}
                  className="px-5 py-2 rounded-xl bg-[#720156] text-[#FCE8A8] font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border-[1.5px] border-[#E2BF71] p-5 space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">Delete Cost Entry?</h3>
            <p className="text-xs text-[#6F4B62]">
              Remove the <strong>{deleteTarget.workerType}</strong> entry for{' '}
              <strong>{deleteTarget.workerName}</strong> ({formatCurrency(deleteTarget.totalAmount)})?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E8DCC8] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
