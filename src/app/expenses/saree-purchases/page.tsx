'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PackagePlus,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Calendar,
  IndianRupee,
  Download,
  Loader2,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShoppingBag,
  Layers,
  Minus,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../lib/api';
import { formatCurrency } from '../../../lib/utils';
import { useAdminAuthStore } from '../../../store/adminAuthStore';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';
import {
  SareePurchaseItem,
  SareePurchaseType,
  SareePurchasePaymentMethod,
  SareePurchasePaymentStatus,
  SareePurchaseRecord,
  SareePurchaseSummary,
} from '../../../types';

const PURCHASE_TYPES: SareePurchaseType[] = ['Wholesale', 'Reseller'];

const PAYMENT_METHODS: SareePurchasePaymentMethod[] = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Credit',
];

const PAYMENT_STATUSES: SareePurchasePaymentStatus[] = ['Paid', 'Partial', 'Pending'];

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

interface DraftItemRow {
  sareeName: string;
  unitPrice: string;
  quantity: string;
}

const createEmptyRow = (): DraftItemRow => ({
  sareeName: '',
  unitPrice: '',
  quantity: '1',
});

export default function SareePurchasesPage() {
  const { user } = useAdminAuthStore();
  const canEditOrDelete = user?.role === 'admin' || user?.role === 'manager';

  const [purchases, setPurchases] = useState<SareePurchaseRecord[]>([]);
  const [summary, setSummary] = useState<SareePurchaseSummary>({
    thisMonthTotal: 0,
    allTimeTotal: 0,
    totalSareesCount: 0,
    totalBalanceDue: 0,
    totalBillsCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | SareePurchaseType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SareePurchasePaymentStatus>('all');
  const [monthFilter, setMonthFilter] = useState('');

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<SareePurchaseRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form Fields
  const [purchaseDate, setPurchaseDate] = useState<string>(getTodayLocalDate());
  const [purchaseType, setPurchaseType] = useState<SareePurchaseType>('Wholesale');
  const [dealerName, setDealerName] = useState('');
  const [dealerPhone, setDealerPhone] = useState('');
  const [dealerLocation, setDealerLocation] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [draftItems, setDraftItems] = useState<DraftItemRow[]>([createEmptyRow()]);
  const [transportCharge, setTransportCharge] = useState<string>('0');
  const [gstAmount, setGstAmount] = useState<string>('0');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<SareePurchasePaymentMethod>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<SareePurchasePaymentStatus>('Paid');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [notes, setNotes] = useState('');

  // View Details Modal, Stock Modal & Delete Modal
  const [viewPurchase, setViewPurchase] = useState<SareePurchaseRecord | null>(null);
  const [stockTarget, setStockTarget] = useState<SareePurchaseRecord | null>(null);
  const [stockDraft, setStockDraft] = useState<
    Array<{
      index: number;
      sareeName: string;
      unitPrice: number;
      quantity: number;
      remainingStock: number;
    }>
  >([]);
  const [isSavingStock, setIsSavingStock] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SareePurchaseRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openStockModal = (rec: SareePurchaseRecord) => {
    setStockTarget(rec);
    setStockDraft(
      (rec.items || []).map((it, idx) => {
        const qty = Math.max(1, Number(it.quantity) || 1);
        const sold = Math.max(0, Number(it.soldQuantity) || 0);
        return {
          index: idx,
          sareeName: it.sareeName,
          unitPrice: it.unitPrice,
          quantity: qty,
          remainingStock: Math.max(0, qty - sold),
        };
      })
    );
  };

  const handleUpdateStockDraft = (idx: number, nextRemaining: number) => {
    setStockDraft((prev) =>
      prev.map((row) => {
        if (row.index !== idx) return row;
        const safeRemaining = Math.max(0, Math.floor(nextRemaining));
        const nextQty = Math.max(row.quantity, safeRemaining);
        return { ...row, quantity: nextQty, remainingStock: safeRemaining };
      })
    );
  };

  const handleSaveStock = async () => {
    if (!stockTarget) return;
    setIsSavingStock(true);
    try {
      const res = await api.patch(`/expenses/saree-purchases/${stockTarget._id}/stock`, {
        items: stockDraft.map((row) => ({
          index: row.index,
          quantity: row.quantity,
          remainingStock: row.remainingStock,
        })),
      });
      if (res.data?.success) {
        toast.success(`Updated stock for "${stockTarget.dealerName}"`);
        setStockTarget(null);
        await fetchPurchases();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not update reseller stock');
    } finally {
      setIsSavingStock(false);
    }
  };

  const fetchPurchases = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (monthFilter) params.set('month', monthFilter);
      const qs = params.toString();
      const res = await api.get(`/expenses/saree-purchases${qs ? `?${qs}` : ''}`);
      if (res.data?.success && res.data.data) {
        setPurchases(res.data.data.purchases || []);
        if (res.data.data.summary) {
          setSummary(res.data.data.summary);
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load dress purchases');
    } finally {
      setIsLoading(false);
    }
  }, [monthFilter]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const filteredPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchases.filter((p) => {
      if (typeFilter !== 'all' && (p.purchaseType || 'Wholesale') !== typeFilter) return false;
      if (statusFilter !== 'all' && p.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        p.dealerName.toLowerCase().includes(q) ||
        (p.purchaseType || 'Wholesale').toLowerCase().includes(q) ||
        (p.dealerPhone && p.dealerPhone.toLowerCase().includes(q)) ||
        (p.dealerLocation && p.dealerLocation.toLowerCase().includes(q)) ||
        (p.billNumber && p.billNumber.toLowerCase().includes(q)) ||
        p.items.some((it) => it.sareeName.toLowerCase().includes(q)) ||
        (p.notes && p.notes.toLowerCase().includes(q))
      );
    });
  }, [purchases, typeFilter, statusFilter, searchQuery]);

  // Live Item & Total Computations
  const computedItems = useMemo<SareePurchaseItem[]>(() => {
    return draftItems.map((row) => {
      const price = Math.max(0, Number(row.unitPrice) || 0);
      const qty = Math.max(0, Math.floor(Number(row.quantity) || 0));
      return {
        sareeName: row.sareeName,
        unitPrice: price,
        quantity: qty,
        lineTotal: Math.round(price * qty * 100) / 100,
      };
    });
  }, [draftItems]);

  const draftSubtotal = useMemo(
    () => Math.round(computedItems.reduce((acc, it) => acc + it.lineTotal, 0) * 100) / 100,
    [computedItems]
  );

  const draftTotalQty = useMemo(
    () => computedItems.reduce((acc, it) => acc + it.quantity, 0),
    [computedItems]
  );

  const draftTotalAmount = useMemo(() => {
    const transport = Math.max(0, Number(transportCharge) || 0);
    const gst = Math.max(0, Number(gstAmount) || 0);
    const discount = Math.max(0, Number(discountAmount) || 0);
    return Math.round(Math.max(0, draftSubtotal + transport + gst - discount) * 100) / 100;
  }, [draftSubtotal, transportCharge, gstAmount, discountAmount]);

  const draftBalanceDue = useMemo(() => {
    if (paymentStatus === 'Paid') return 0;
    if (paymentStatus === 'Pending') return draftTotalAmount;
    const paid = Math.min(draftTotalAmount, Math.max(0, Number(amountPaid) || 0));
    return Math.round(Math.max(0, draftTotalAmount - paid) * 100) / 100;
  }, [paymentStatus, draftTotalAmount, amountPaid]);

  const openCreateModal = () => {
    setEditingPurchase(null);
    setPurchaseDate(getTodayLocalDate());
    setPurchaseType('Wholesale');
    setDealerName('');
    setDealerPhone('');
    setDealerLocation('');
    setBillNumber('');
    setDraftItems([createEmptyRow()]);
    setTransportCharge('0');
    setGstAmount('0');
    setDiscountAmount('0');
    setPaymentMethod('Cash');
    setPaymentStatus('Paid');
    setAmountPaid('');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: SareePurchaseRecord) => {
    setEditingPurchase(rec);
    setPurchaseDate(rec.purchaseDate || getTodayLocalDate());
    setPurchaseType(rec.purchaseType || 'Wholesale');
    setDealerName(rec.dealerName);
    setDealerPhone(rec.dealerPhone || '');
    setDealerLocation(rec.dealerLocation || '');
    setBillNumber(rec.billNumber || '');
    setDraftItems(
      rec.items.length > 0
        ? rec.items.map((it) => ({
            sareeName: it.sareeName,
            unitPrice: String(it.unitPrice),
            quantity: String(it.quantity),
          }))
        : [createEmptyRow()]
    );
    setTransportCharge(String(rec.transportCharge || 0));
    setGstAmount(String(rec.gstAmount || 0));
    setDiscountAmount(String(rec.discountAmount || 0));
    setPaymentMethod(rec.paymentMethod);
    setPaymentStatus(rec.paymentStatus);
    setAmountPaid(String(rec.amountPaid ?? 0));
    setNotes(rec.notes || '');
    setIsModalOpen(true);
  };

  const handleAddItemRow = () => {
    setDraftItems((prev) => [...prev, createEmptyRow()]);
  };

  const handleUpdateItemRow = (idx: number, field: keyof DraftItemRow, val: string) => {
    setDraftItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const handleRemoveItemRow = (idx: number) => {
    if (draftItems.length <= 1) {
      setDraftItems([createEmptyRow()]);
      return;
    }
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealerName.trim()) {
      toast.error('Please enter the dealer name.');
      return;
    }

    const validItems = draftItems
      .map((r) => ({
        sareeName: r.sareeName.trim(),
        unitPrice: Number(r.unitPrice),
        quantity: Math.floor(Number(r.quantity)),
      }))
      .filter((r) => r.sareeName.length > 0);

    if (validItems.length === 0) {
      toast.error('Please add at least one dress or saree item.');
      return;
    }

    for (const item of validItems) {
      if (Number.isNaN(item.unitPrice) || item.unitPrice < 0 || Number.isNaN(item.quantity) || item.quantity < 1) {
        toast.error(`Check price and quantity for "${item.sareeName}".`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        purchaseDate: purchaseDate || getTodayLocalDate(),
        purchaseType,
        dealerName: dealerName.trim(),
        dealerPhone: dealerPhone.trim(),
        dealerLocation: dealerLocation.trim(),
        billNumber: billNumber.trim(),
        items: validItems,
        transportCharge: Math.max(0, Number(transportCharge) || 0),
        gstAmount: Math.max(0, Number(gstAmount) || 0),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        paymentMethod,
        paymentStatus,
        amountPaid:
          paymentStatus === 'Paid'
            ? draftTotalAmount
            : paymentStatus === 'Pending'
              ? 0
              : Math.max(0, Number(amountPaid) || 0),
        notes: notes.trim(),
      };

      if (editingPurchase) {
        const res = await api.put(
          `/expenses/saree-purchases/${editingPurchase._id}`,
          payload
        );
        if (res.data?.success) {
          toast.success('Dress purchase updated successfully');
        }
      } else {
        const res = await api.post('/expenses/saree-purchases', payload);
        if (res.data?.success) {
          toast.success(`Saved dress purchase from "${dealerName.trim()}"`);
        }
      }

      setIsModalOpen(false);
      await fetchPurchases();
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not save dress purchase');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/expenses/saree-purchases/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success(`Removed purchase from "${deleteTarget.dealerName}"`);
        if (viewPurchase?._id === deleteTarget._id) {
          setViewPurchase(null);
        }
        setDeleteTarget(null);
        await fetchPurchases();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete purchase record');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredPurchases.length === 0) {
      toast.error('No dress purchases available to export.');
      return;
    }

    const headers = [
      'Purchase Date',
      'Purchase Type',
      'Dealer Name',
      'Dealer Phone',
      'Dealer City',
      'Bill Number',
      'Purchased Items',
      'Total Quantity',
      'Subtotal',
      'Transport',
      'GST',
      'Discount',
      'Total Amount',
      'Payment Mode',
      'Status',
      'Paid Amount',
      'Balance Due',
      'Notes',
    ];

    const rows = filteredPurchases.map((p) =>
      [
        escapeCsvCell(p.purchaseDate),
        escapeCsvCell(p.purchaseType || 'Wholesale'),
        escapeCsvCell(p.dealerName),
        escapeCsvCell(p.dealerPhone || ''),
        escapeCsvCell(p.dealerLocation || ''),
        escapeCsvCell(p.billNumber || ''),
        escapeCsvCell(
          p.items
            .map((it) => `${it.sareeName} (${it.quantity} x ${it.unitPrice})`)
            .join(' | ')
        ),
        escapeCsvCell(p.totalQuantity),
        escapeCsvCell(p.subtotal),
        escapeCsvCell(p.transportCharge),
        escapeCsvCell(p.gstAmount),
        escapeCsvCell(p.discountAmount),
        escapeCsvCell(p.totalAmount),
        escapeCsvCell(p.paymentMethod),
        escapeCsvCell(p.paymentStatus),
        escapeCsvCell(p.amountPaid),
        escapeCsvCell(p.balanceDue),
        escapeCsvCell(p.notes || ''),
      ].join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nalmara-dress-purchases-${monthFilter || getTodayLocalDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredPurchases.length} purchase records`);
  };

  return (
    <div className="space-y-6 text-[#2B1726]">
      <AdminPageBanner
        badge="Wholesale Stock & Dealer Ledger"
        title="Dress Purchase"
        titleHighlight="Expenses"
        countBadge={`${summary.totalBillsCount} Dealer Bills`}
        subtitle="Record wholesale dress, saree, blouse & ethnic stock purchases by date, dealer name, itemized price & quantity rows, transport/GST charges, and dealer balance dues."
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
              <span>Add Dress Purchase</span>
            </button>
          </div>
        }
      />

      {/* 4-Card Wholesale Purchase Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
              {monthFilter ? `Month (${monthFilter})` : 'This Month Purchase'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#720156]">
            {formatCurrency(summary.thisMonthTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">
            Wholesale dealer stock spend
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Total Pieces Purchased
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#4A0D3F]">
            {summary.totalSareesCount} <span className="text-sm font-sans font-medium">pcs</span>
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">
            Across {summary.totalBillsCount} dealer invoices
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-700">
              Dealer Balance Due
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-rose-700">
            {formatCurrency(summary.totalBalanceDue)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#6F4B62] font-medium">
            Pending / credit payable to dealers
          </p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              All-Time Stock Purchase
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-sans font-bold tabular-nums tracking-tight text-[#4A0D3F]">
            {formatCurrency(summary.allTimeTotal)}
          </p>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">
            Cumulative stock inventory investment
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dealer name, dress / saree name, bill #, phone or city..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | SareePurchaseType)}
              aria-label="Filter by purchase type"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
            >
              <option value="all">All Types</option>
              {PURCHASE_TYPES.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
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
              title="Filter by purchase month"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="p-2 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] text-[#720156] hover:bg-[#F3E4C8] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
            {(['all', ...PAYMENT_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer border ${
                  statusFilter === st
                    ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                    : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Saree Purchases Table */}
      <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            <p className="text-xs font-medium text-[#5B4152]">Loading dress purchase ledger...</p>
          </div>
        ) : filteredPurchases.length === 0 ? (
          <div className="py-16 text-center space-y-3 px-6">
            <div className="w-14 h-14 rounded-full bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center mx-auto text-[#720156]">
              <PackagePlus className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
              No purchase bills found
            </h3>
            <p className="text-xs text-[#5B4152] max-w-sm mx-auto">
              Log your dealer dress &amp; saree purchases with itemized names, prices, quantities, and payment balances.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={openCreateModal}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider cursor-pointer"
              >
                + Add Dress Purchase
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.16em]">
                  <th className="py-3.5 px-5">Date / Bill #</th>
                  <th className="py-3.5 px-4">Dealer Details</th>
                  <th className="py-3.5 px-4">Dress / Saree Items &amp; Qty</th>
                  <th className="py-3.5 px-4">Payment &amp; Status</th>
                  <th className="py-3.5 px-4 text-right">Total Amount</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                {filteredPurchases.map((rec) => (
                  <tr key={rec._id} className="hover:bg-[#FFFDF8] transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <p className="font-mono font-bold text-[#4A0D3F]">{rec.purchaseDate}</p>
                      {rec.billNumber && (
                        <span className="inline-block mt-0.5 font-mono text-[10.5px] text-[#8A6020]">
                          Bill: {rec.billNumber}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-sans font-bold text-sm text-[#2B1726]">
                          {rec.dealerName}
                        </p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider border ${
                            (rec.purchaseType || 'Wholesale') === 'Reseller'
                              ? 'bg-[#F5EAFB] text-[#720156] border-[#D8B4E2]'
                              : 'bg-[#FAF3E6] text-[#8A6020] border-[#E2BF71]'
                          }`}
                        >
                          {rec.purchaseType || 'Wholesale'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5B4152] space-x-2">
                        {rec.dealerPhone && <span>{rec.dealerPhone}</span>}
                        {rec.dealerLocation && (
                          <span className="text-[#9A7228]">• {rec.dealerLocation}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1 max-w-xs">
                        {rec.items.slice(0, 2).map((it, idx) => {
                          const sold = Math.max(0, Number(it.soldQuantity) || 0);
                          const rem = Math.max(0, it.quantity - sold);
                          return (
                            <p key={idx} className="text-[11.5px] text-[#2B1726] flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold truncate max-w-[160px]">{it.sareeName}</span>
                              <span className="text-[#6F4B62]">
                                ({it.quantity} × {formatCurrency(it.unitPrice)})
                              </span>
                              {rec.purchaseType === 'Reseller' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold border ${
                                    rem > 0
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {rem > 0 ? `Stock: ${rem}/${it.quantity}` : 'Sold Out'}
                                </span>
                              )}
                            </p>
                          );
                        })}
                        {rec.items.length > 2 && (
                          <span className="text-[10.5px] font-bold text-[#720156]">
                            +{rec.items.length - 2} more items
                          </span>
                        )}
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/60 text-[10px] font-bold text-[#4A0D3F]">
                          Total Qty: {rec.totalQuantity} pcs
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              rec.paymentStatus === 'Paid'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : rec.paymentStatus === 'Partial'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-purple-100 text-purple-800 border border-purple-300'
                            }`}
                          >
                            {rec.paymentStatus === 'Paid' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            <span>{rec.paymentStatus}</span>
                          </span>
                          <span className="text-[10.5px] font-semibold text-[#6F4B62]">
                            • {rec.paymentMethod}
                          </span>
                        </div>
                        {rec.balanceDue > 0 && (
                          <p className="text-[10.5px] font-bold text-rose-700">
                            Due: {formatCurrency(rec.balanceDue)}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <p className="font-sans font-bold text-sm text-[#720156] tabular-nums">
                        {formatCurrency(rec.totalAmount)}
                      </p>
                      {(rec.transportCharge > 0 || rec.gstAmount > 0) && (
                        <p className="text-[10px] text-[#6F4B62]">
                          Incl. charges
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec.purchaseType === 'Reseller' && (
                          <button
                            type="button"
                            onClick={() => openStockModal(rec)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#F5EAFB] hover:bg-[#EBD4F7] text-[#720156] border border-[#D8B4E2] text-[10.5px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            title="Update reseller product stock"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>Stock</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewPurchase(rec)}
                          className="p-2 rounded-xl text-[#4A0D3F] hover:bg-[#FAF0DD] transition-colors cursor-pointer"
                          title="View itemized bill"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEditOrDelete && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              className="p-2 rounded-xl text-[#8A6020] hover:text-[#4A0D3F] hover:bg-[#FAF0DD] transition-colors cursor-pointer"
                              title="Edit purchase"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              className="p-2 rounded-xl text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete purchase"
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
        )}
      </div>

      {/* ================================================================= */}
      {/* ADD / EDIT SAREE PURCHASE MODAL                                   */}
      {/* ================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-3xl w-full my-6 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-[#FCE8A8] flex items-center gap-1.5">
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Wholesale Dress &amp; Saree Purchase</span>
                </span>
                <h2 className="text-xl font-serif font-bold text-white mt-0.5">
                  {editingPurchase
                    ? `Edit Purchase: ${editingPurchase.dealerName}`
                    : 'Add Dress Purchase Expense'}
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

            <form
              onSubmit={handleSavePurchase}
              className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 text-xs"
            >
              {/* Section 1: Date & Dealer Details */}
              <div className="rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/70 p-4 space-y-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#9A7228]">
                  Dealer &amp; Invoice Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Purchase Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Purchase Type *
                    </label>
                    <select
                      value={purchaseType}
                      onChange={(e) => setPurchaseType(e.target.value as SareePurchaseType)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                    >
                      {PURCHASE_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Dealer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={dealerName}
                      onChange={(e) => setDealerName(e.target.value)}
                      placeholder="e.g. Sri Lakshmi Silk Weavers / Surat Wholesale Hub"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Supplier Bill No.
                    </label>
                    <input
                      type="text"
                      value={billNumber}
                      onChange={(e) => setBillNumber(e.target.value)}
                      placeholder="e.g. INV-2026-884"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Dealer Phone
                    </label>
                    <input
                      type="tel"
                      value={dealerPhone}
                      onChange={(e) => setDealerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Dealer City / Market
                    </label>
                    <input
                      type="text"
                      value={dealerLocation}
                      onChange={(e) => setDealerLocation(e.target.value)}
                      placeholder="e.g. Kanchipuram / Surat"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Saree Items Repeater (+ Add Item) */}
              <div className="rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-serif font-bold text-sm text-[#4A0D3F]">
                      Purchased Items List ({draftItems.length} rows • {draftTotalQty} pcs)
                    </p>
                    <p className="text-[11px] text-[#5B4152]">
                      Enter dress or saree name, wholesale unit price, and quantity. Click Add Item for more varieties.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold flex items-center gap-1 cursor-pointer hover:brightness-110 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draftItems.map((row, idx) => {
                    const rowTotal =
                      Math.round(
                        Math.max(0, Number(row.unitPrice) || 0) *
                          Math.max(0, Math.floor(Number(row.quantity) || 0)) *
                          100
                      ) / 100;
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-white p-3 rounded-2xl border border-[#EEDDBB]"
                      >
                        <div className="sm:col-span-5">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#720156] mb-1">
                            Dress / Saree Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={row.sareeName}
                            onChange={(e) =>
                              handleUpdateItemRow(idx, 'sareeName', e.target.value)
                            }
                            placeholder="e.g. Soft Silk Saree / Designer Gown / Chudithar Set"
                            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/75 font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#720156] mb-1">
                            Unit Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={row.unitPrice}
                            onChange={(e) =>
                              handleUpdateItemRow(idx, 'unitPrice', e.target.value)
                            }
                            placeholder="1200"
                            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/75 font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#720156] mb-1">
                            Qty *
                          </label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={row.quantity}
                            onChange={(e) =>
                              handleUpdateItemRow(idx, 'quantity', e.target.value)
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/75 font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                          />
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 pb-1">
                          <span className="font-sans font-bold text-xs text-[#4A0D3F] tabular-nums">
                            {formatCurrency(rowTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Charges, Auto Total & Payment */}
              <div className="rounded-2xl bg-[#FAF3E6]/70 border border-[#E2BF71] p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Transport / Coolie (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={transportCharge}
                      onChange={(e) => setTransportCharge(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      GST / Tax (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={gstAmount}
                      onChange={(e) => setGstAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Dealer Discount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-bold text-emerald-700 focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                {/* Live Total Amount Bar */}
                <div className="rounded-2xl bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] border border-[#E2BF71] px-4 py-3 text-[#FCE8A8] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#EFE1BD]">
                      Items Subtotal: {formatCurrency(draftSubtotal)} ({draftTotalQty} pcs)
                    </span>
                    <span className="font-sans font-bold text-sm uppercase tracking-wider">
                      Total Purchase Amount
                    </span>
                  </div>
                  <span className="font-sans font-bold text-xl text-white tabular-nums">
                    {formatCurrency(draftTotalAmount)}
                  </span>
                </div>

                {/* Payment Method & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as SareePurchasePaymentMethod)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Payment Status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) =>
                        setPaymentStatus(e.target.value as SareePurchasePaymentStatus)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                    >
                      {PAYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      {paymentStatus === 'Partial'
                        ? 'Amount Paid Now (₹)'
                        : 'Balance Due (₹)'}
                    </label>
                    {paymentStatus === 'Partial' ? (
                      <input
                        type="number"
                        min="0"
                        max={draftTotalAmount}
                        step="any"
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(e.target.value)}
                        placeholder="Enter amount paid"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71]/80 font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                      />
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-white/80 border border-[#E2BF71]/60 font-bold text-rose-700 tabular-nums">
                        {formatCurrency(draftBalanceDue)}
                      </div>
                    )}
                  </div>
                </div>

                {paymentStatus === 'Partial' && (
                  <p className="text-[11px] font-bold text-rose-700 text-right">
                    Remaining Dealer Balance Due: {formatCurrency(draftBalanceDue)}
                  </p>
                )}

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Notes / Bundle Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Lot colors, dress/saree bundle notes, transport LR number..."
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E2BF71]/80 text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-2 flex items-center justify-end gap-3">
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
                  <span>
                    {editingPurchase ? 'Update Dress Purchase' : 'Save Dress Purchase'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW PURCHASE DETAILS MODAL                                       */}
      {/* ================================================================= */}
      {viewPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-xl w-full shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex items-center justify-between border-b border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FCE8A8]">
                  Dealer Purchase Bill • {viewPurchase.purchaseDate} • {viewPurchase.purchaseType || 'Wholesale'}
                </span>
                <h3 className="font-serif text-lg font-bold text-white mt-0.5">
                  {viewPurchase.dealerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewPurchase(null)}
                className="p-1.5 rounded-full bg-white/10 text-[#FCE8A8] hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#FAF3E6]/70 border border-[#E2BF71]/60 p-3.5">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#9A7228]">
                    Dealer Contact
                  </span>
                  <p className="font-semibold text-[#2B1726]">
                    {viewPurchase.dealerPhone || '—'}
                  </p>
                  <p className="text-[#5B4152]">{viewPurchase.dealerLocation || '—'}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-[#9A7228]">
                    Bill &amp; Payment
                  </span>
                  <p className="font-mono font-bold text-[#4A0D3F]">
                    {viewPurchase.billNumber || 'No Bill #'}
                  </p>
                  <p className="font-semibold text-[#720156]">
                    {viewPurchase.paymentStatus} • {viewPurchase.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2BF71]/70 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF3E6] border-b border-[#E2BF71] text-[10px] font-bold uppercase text-[#4A0D3F]">
                      <th className="py-2.5 px-3">Dress / Saree Name</th>
                      <th className="py-2.5 px-2 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Price</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEDDBB]/60">
                    {viewPurchase.items.map((it, i) => {
                      const sold = Math.max(0, Number(it.soldQuantity) || 0);
                      const rem = Math.max(0, it.quantity - sold);
                      return (
                        <tr key={i}>
                          <td className="py-2.5 px-3 font-medium text-[#2B1726]">
                            <span>{it.sareeName}</span>
                            {viewPurchase.purchaseType === 'Reseller' && (
                              <span
                                className={`ml-2 inline-block px-1.5 py-0.5 rounded-full text-[9.5px] font-bold border ${
                                  rem > 0
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {rem > 0 ? `Stock: ${rem}/${it.quantity}` : 'Sold Out'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold">{it.quantity}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatCurrency(it.unitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#4A0D3F] tabular-nums">
                            {formatCurrency(it.lineTotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl bg-[#FAF3E6]/70 border border-[#E2BF71] p-3.5 space-y-1">
                <div className="flex justify-between text-[#5B4152]">
                  <span>Items Subtotal ({viewPurchase.totalQuantity} pcs)</span>
                  <span className="font-semibold">{formatCurrency(viewPurchase.subtotal)}</span>
                </div>
                {viewPurchase.transportCharge > 0 && (
                  <div className="flex justify-between text-[#5B4152]">
                    <span>Transport / Coolie</span>
                    <span>+ {formatCurrency(viewPurchase.transportCharge)}</span>
                  </div>
                )}
                {viewPurchase.gstAmount > 0 && (
                  <div className="flex justify-between text-[#5B4152]">
                    <span>GST</span>
                    <span>+ {formatCurrency(viewPurchase.gstAmount)}</span>
                  </div>
                )}
                {viewPurchase.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>- {formatCurrency(viewPurchase.discountAmount)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E2BF71]/60 flex justify-between font-sans font-bold tabular-nums text-base text-[#4A0D3F]">
                  <span>Total Amount</span>
                  <span>{formatCurrency(viewPurchase.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#5B4152]">
                  <span>Paid: {formatCurrency(viewPurchase.amountPaid)}</span>
                  <span className="font-bold text-rose-700">
                    Balance Due: {formatCurrency(viewPurchase.balanceDue)}
                  </span>
                </div>
              </div>

              {viewPurchase.notes && (
                <p className="text-[11px] text-[#5B4152] bg-white border border-[#EEDDBB] rounded-xl p-3">
                  <strong>Notes:</strong> {viewPurchase.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* UPDATE RESELLER STOCK MODAL                                       */}
      {/* ================================================================= */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-xl w-full shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex items-center justify-between border-b border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FCE8A8] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Reseller Stock Manager • {stockTarget.purchaseDate}</span>
                </span>
                <h3 className="font-serif text-lg font-bold text-white mt-0.5">
                  {stockTarget.dealerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="p-1.5 rounded-full bg-white/10 text-[#FCE8A8] hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-[#5B4152]">
                Adjust available stock for each reseller item. Items with <strong>0</strong> available stock are automatically hidden from the Billing Reseller dropdown.
              </p>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {stockDraft.map((row) => {
                  const soldQty = Math.max(0, row.quantity - row.remainingStock);
                  return (
                    <div
                      key={row.index}
                      className="rounded-2xl bg-white border border-[#E2BF71]/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="font-sans font-bold text-sm text-[#2B1726] truncate">
                          {row.sareeName}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5B4152]">
                          <span>Cost: {formatCurrency(row.unitPrice)}</span>
                          <span>• Bought: {row.quantity}</span>
                          <span>• Sold: {soldQty}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.remainingStock > 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {row.remainingStock > 0 ? 'In Stock' : 'Sold Out'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStockDraft(row.index, row.remainingStock - 1)
                          }
                          disabled={row.remainingStock <= 0}
                          className="w-8 h-8 rounded-xl bg-[#FAF3E6] hover:bg-[#F3E4C8] border border-[#E2BF71] flex items-center justify-center text-[#720156] disabled:opacity-40 cursor-pointer"
                          aria-label="Decrease stock"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={row.remainingStock}
                          onChange={(e) =>
                            handleUpdateStockDraft(row.index, Number(e.target.value) || 0)
                          }
                          className="w-16 text-center py-1.5 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                          aria-label="Available stock"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStockDraft(row.index, row.remainingStock + 1)
                          }
                          className="w-8 h-8 rounded-xl bg-[#FAF3E6] hover:bg-[#F3E4C8] border border-[#E2BF71] flex items-center justify-center text-[#720156] cursor-pointer"
                          aria-label="Increase stock"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {row.remainingStock > 0 && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStockDraft(row.index, 0)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer"
                          >
                            Sold Out
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#EEDDBB]">
                <button
                  type="button"
                  onClick={() => setStockTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingStock}
                  onClick={handleSaveStock}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  {isSavingStock && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Stock</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                         */}
      {/* ================================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">
              Delete Dress Purchase?
            </h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Are you sure you want to delete the wholesale purchase from{' '}
              <strong>{deleteTarget.dealerName}</strong> (
              {formatCurrency(deleteTarget.totalAmount)})?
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
