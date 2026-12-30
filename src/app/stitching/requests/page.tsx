'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Inbox,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Search,
  RefreshCw,
  Clock,
  Phone,
  MapPin,
  Scissors,
  MessageCircle,
  ArrowRight,
  RotateCcw,
  X,
  Loader2,
  Ruler,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../lib/api';
import { formatCurrency } from '../../../lib/utils';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';
import { useStitchingStore } from '../../../store/stitchingStore';

type ApprovalFilter = 'Pending' | 'Accepted' | 'Rejected' | 'all';

interface WebsiteStitchingRequest {
  _id: string;
  stitchingOrderNumber: string;
  date: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  categorySlug: string;
  categoryName: string;
  measurementCode?: string;
  measurementSummary?: string;
  estimatedDispatchDate: string;
  additionalInformation?: string;
  liningType?: string;
  fabricProvidedBy?: string;
  assignedTailor?: string;
  priority: 'Normal' | 'Express (48h)' | 'Urgent Wedding VIP';
  status: string;
  stitchingCharge: number;
  advancePaid: number;
  balanceDue: number;
  notes?: string;
  source?: 'boutique' | 'website';
  approvalStatus?: 'Pending' | 'Accepted' | 'Rejected';
  rejectionReason?: string;
  approvedAt?: string;
  rejectedAt?: string;
  createdAt: string;
}

function normalizeWhatsAppPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export default function WebsiteStitchingRequestsPage() {
  const { fetchDispatchOrders, categories, fetchCategories } = useStitchingStore();

  const [requests, setRequests] = useState<WebsiteStitchingRequest[]>([]);
  const [counts, setCounts] = useState({ total: 0, Pending: 0, Accepted: 0, Rejected: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<ApprovalFilter>('Pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);

  // Edit Modal State
  const [editTarget, setEditTarget] = useState<WebsiteStitchingRequest | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    categorySlug: '',
    categoryName: '',
    estimatedDispatchDate: '',
    liningType: '',
    fabricProvidedBy: '',
    assignedTailor: 'Murugalakshmi',
    priority: 'Normal' as 'Normal' | 'Express (48h)' | 'Urgent Wedding VIP',
    stitchingCharge: 0,
    advancePaid: 0,
    additionalInformation: '',
    notes: '',
  });

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<WebsiteStitchingRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<WebsiteStitchingRequest | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/stitching/website-requests');
      if (res.data?.success && res.data.data) {
        setRequests(res.data.data.requests || []);
        if (res.data.data.counts) {
          setCounts(res.data.data.counts);
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load website stitching requests');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    if (categories.length === 0) {
      fetchCategories();
    }
  }, [fetchRequests, categories.length, fetchCategories]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      const st = req.approvalStatus || 'Accepted';
      if (filterTab !== 'all' && st !== filterTab) return false;
      if (!q) return true;
      return (
        req.customerName.toLowerCase().includes(q) ||
        (req.customerPhone || '').toLowerCase().includes(q) ||
        req.stitchingOrderNumber.toLowerCase().includes(q) ||
        req.categoryName.toLowerCase().includes(q) ||
        (req.additionalInformation || '').toLowerCase().includes(q)
      );
    });
  }, [requests, filterTab, searchQuery]);

  const handleDecision = async (
    req: WebsiteStitchingRequest,
    decision: 'Accepted' | 'Rejected' | 'Pending',
    reason = ''
  ) => {
    try {
      setActionId(req._id);
      const res = await api.patch(`/stitching/website-requests/${req._id}/decision`, {
        decision,
        rejectionReason: reason,
      });
      if (res.data?.success) {
        toast.success(
          decision === 'Accepted'
            ? `Accepted ${req.stitchingOrderNumber} — moved to Stitching & Dispatch!`
            : decision === 'Rejected'
            ? `Rejected ${req.stitchingOrderNumber}`
            : `Restored ${req.stitchingOrderNumber} to Pending`
        );
        setRejectTarget(null);
        setRejectionReason('');
        await Promise.all([fetchRequests(), fetchDispatchOrders()]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to update request status');
    } finally {
      setActionId(null);
    }
  };

  const openEditModal = (req: WebsiteStitchingRequest) => {
    setEditTarget(req);
    setEditForm({
      customerName: req.customerName || '',
      customerPhone: req.customerPhone || '',
      customerAddress: req.customerAddress || '',
      categorySlug: req.categorySlug || '',
      categoryName: req.categoryName || '',
      estimatedDispatchDate: req.estimatedDispatchDate || '',
      liningType: req.liningType || 'Pure Mulmul Cotton (Pre-Washed)',
      fabricProvidedBy: req.fabricProvidedBy || 'Customer Provided',
      assignedTailor: req.assignedTailor || 'Murugalakshmi',
      priority: req.priority || 'Normal',
      stitchingCharge: Number(req.stitchingCharge) || 0,
      advancePaid: Number(req.advancePaid) || 0,
      additionalInformation: req.additionalInformation || '',
      notes: req.notes || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setIsSavingEdit(true);
    try {
      const res = await api.put(`/stitching/dispatch-orders/${editTarget._id}`, {
        customerName: editForm.customerName.trim(),
        customerPhone: editForm.customerPhone.trim(),
        customerAddress: editForm.customerAddress.trim(),
        categorySlug: editForm.categorySlug,
        categoryName: editForm.categoryName.trim(),
        estimatedDispatchDate: editForm.estimatedDispatchDate,
        liningType: editForm.liningType.trim(),
        fabricProvidedBy: editForm.fabricProvidedBy.trim(),
        assignedTailor: editForm.assignedTailor.trim(),
        priority: editForm.priority,
        stitchingCharge: Number(editForm.stitchingCharge) || 0,
        advancePaid: Number(editForm.advancePaid) || 0,
        additionalInformation: editForm.additionalInformation.trim(),
        notes: editForm.notes.trim(),
      });
      if (res.data?.success) {
        toast.success(`Updated ${editTarget.stitchingOrderNumber}`);
        setEditTarget(null);
        await Promise.all([fetchRequests(), fetchDispatchOrders()]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to save changes');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setActionId(deleteTarget._id);
      const res = await api.delete(`/stitching/dispatch-orders/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success(`Deleted ${deleteTarget.stitchingOrderNumber}`);
        setDeleteTarget(null);
        await Promise.all([fetchRequests(), fetchDispatchOrders()]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to delete request');
    } finally {
      setActionId(null);
    }
  };

  const openWhatsApp = (req: WebsiteStitchingRequest) => {
    const waPhone = normalizeWhatsAppPhone(req.customerPhone);
    if (!waPhone) {
      toast.error('No valid mobile number found for this customer');
      return;
    }
    const text = `Vanakkam ${req.customerName}, this is Nalmara Fashion Atelier regarding your website stitching booking for ${req.categoryName} (${req.stitchingOrderNumber}).`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 pb-10 text-[#2B1726]">
      <AdminPageBanner
        badge="Website Stitching Intake"
        title="Website"
        titleHighlight="Stitching Requests"
        countBadge={`${counts.Pending} Pending`}
        subtitle="Review incoming stitching form submissions from the website. Edit details, Reject spam/cancelled entries, or Accept to move directly into Stitching & Dispatch."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/stitching/dispatch"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/70 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Stitching &amp; Dispatch</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={fetchRequests}
              className="px-4 py-2.5 rounded-full border border-[#E2BF71]/75 bg-white/10 hover:bg-white/20 text-[#FCE8A8] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setFilterTab('Pending')}
          className={`atelier-card-sheen text-left bg-white rounded-[20px] p-4 border-[1.5px] transition-all cursor-pointer ${
            filterTab === 'Pending'
              ? 'border-[#720156] ring-2 ring-[#E2BF71]/70 shadow-md'
              : 'border-[#E2BF71] hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-purple-700">
              Pending Approval
            </span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#4A0D3F] tabular-nums">{counts.Pending}</p>
          <p className="text-[10.5px] text-[#6F4B62] mt-0.5">Awaiting accept / reject</p>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('Accepted')}
          className={`atelier-card-sheen text-left bg-white rounded-[20px] p-4 border-[1.5px] transition-all cursor-pointer ${
            filterTab === 'Accepted'
              ? 'border-emerald-600 ring-2 ring-emerald-200 shadow-md'
              : 'border-[#E2BF71] hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
              Accepted
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">{counts.Accepted}</p>
          <p className="text-[10.5px] text-[#6F4B62] mt-0.5">Moved to Stitching &amp; Dispatch</p>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('Rejected')}
          className={`atelier-card-sheen text-left bg-white rounded-[20px] p-4 border-[1.5px] transition-all cursor-pointer ${
            filterTab === 'Rejected'
              ? 'border-rose-600 ring-2 ring-rose-200 shadow-md'
              : 'border-[#E2BF71] hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-700">
              Rejected
            </span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">{counts.Rejected}</p>
          <p className="text-[10.5px] text-[#6F4B62] mt-0.5">Not moved to workshop</p>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`atelier-card-sheen text-left bg-white rounded-[20px] p-4 border-[1.5px] transition-all cursor-pointer ${
            filterTab === 'all'
              ? 'border-[#720156] ring-2 ring-[#E2BF71]/70 shadow-md'
              : 'border-[#E2BF71] hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Total Web Entries
            </span>
            <Inbox className="w-4 h-4 text-[#720156]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#4A0D3F] tabular-nums">{counts.total}</p>
          <p className="text-[10.5px] text-[#6F4B62] mt-0.5">All website bookings</p>
        </button>
      </div>

      {/* Filter Pills + Search */}
      <div className="bg-white rounded-[22px] p-4 border-[1.5px] border-[#E2BF71] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'Pending', label: `Pending (${counts.Pending})` },
              { key: 'Accepted', label: `Accepted (${counts.Accepted})` },
              { key: 'Rejected', label: `Rejected (${counts.Rejected})` },
              { key: 'all', label: `All (${counts.total})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                filterTab === tab.key
                  ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                  : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by job #, customer, phone, style..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
          />
        </div>
      </div>

      {/* Requests List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            <p className="text-xs font-medium text-[#5B4152]">Loading website stitching requests...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] py-16 text-center space-y-2 px-6">
            <Inbox className="w-10 h-10 text-[#C8942D] mx-auto" />
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
              No {filterTab === 'all' ? '' : filterTab} Website Stitching Requests
            </h3>
            <p className="text-xs text-[#5B4152] max-w-md mx-auto">
              New bookings submitted from the website&apos;s Stitching Services form will appear here first for your review before entering Stitching &amp; Dispatch.
            </p>
          </div>
        ) : (
          filteredRequests.map((req) => {
            const approval = req.approvalStatus || 'Accepted';
            const isBusy = actionId === req._id;

            return (
              <div
                key={req._id}
                className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-10px_rgba(128,88,32,0.14)] p-5 sm:p-6 space-y-4"
              >
                {/* Top Row: Job # + Customer + Status Badge + Action Buttons */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#EEDDBB]/70 pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71] font-mono font-bold text-xs text-[#4A0D3F]">
                        {req.stitchingOrderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider border ${
                          approval === 'Pending'
                            ? 'bg-purple-50 text-purple-800 border-purple-300'
                            : approval === 'Accepted'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-rose-50 text-rose-700 border-rose-300'
                        }`}
                      >
                        {approval === 'Pending' && <Clock className="w-3 h-3" />}
                        {approval === 'Accepted' && <CheckCircle2 className="w-3 h-3" />}
                        {approval === 'Rejected' && <XCircle className="w-3 h-3" />}
                        <span>{approval}</span>
                      </span>
                      <span className="text-[11px] text-[#6F4B62] font-medium">
                        Submitted: {req.date}
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
                      {req.customerName}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B4152]">
                      {req.customerPhone && (
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#4A0D3F]">
                          <Phone className="w-3.5 h-3.5 text-[#C8942D]" />
                          {req.customerPhone}
                        </span>
                      )}
                      {req.customerAddress && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#C8942D]" />
                          {req.customerAddress}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {approval === 'Pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(req, 'Accepted')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Accept → Dispatch</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectTarget(req);
                            setRejectionReason('');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {approval === 'Rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(req, 'Pending')}
                        className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore to Pending</span>
                      </button>
                    )}

                    {approval === 'Accepted' && (
                      <Link
                        href="/stitching/dispatch"
                        className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        <span>View in Dispatch</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(req)}
                      className="px-3.5 py-2 rounded-xl bg-[#FAF3E6] hover:bg-[#F4E6C8] text-[#4A0D3F] border border-[#E2BF71] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {req.customerPhone && (
                      <button
                        type="button"
                        onClick={() => openWhatsApp(req)}
                        className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                        title="Contact via WhatsApp"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(req)}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer"
                      title="Delete request"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#EEDDBB] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A7228] flex items-center gap-1">
                      <Scissors className="w-3 h-3" /> Garment &amp; Craft
                    </span>
                    <p className="font-bold text-sm text-[#4A0D3F]">{req.categoryName}</p>
                    <p className="text-[11px] text-[#5B4152]">
                      Lining: <strong>{req.liningType || 'Standard'}</strong>
                    </p>
                    <p className="text-[11px] text-[#5B4152]">
                      Fabric: <strong>{req.fabricProvidedBy || 'Customer Provided'}</strong>
                    </p>
                    <p className="text-[11px] text-[#5B4152]">
                      Tailor: <strong>{req.assignedTailor || 'Murugalakshmi'}</strong>
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#EEDDBB] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A7228] flex items-center gap-1">
                      <Ruler className="w-3 h-3" /> Measurements &amp; Style Info
                    </span>
                    {req.measurementCode && (
                      <p className="font-mono font-bold text-[#720156] text-[11px]">
                        {req.measurementCode}
                      </p>
                    )}
                    <p className="text-[11px] text-[#2B1726] leading-relaxed">
                      {req.measurementSummary || 'Online Custom Form'}
                    </p>
                    {req.additionalInformation && (
                      <p className="text-[11px] text-[#5B4152] pt-1 border-t border-[#EEDDBB]/60">
                        {req.additionalInformation}
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#EEDDBB] space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A7228] flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Pricing &amp; Schedule
                    </span>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5B4152]">Stitching Charge:</span>
                      <strong className="text-sm text-[#4A0D3F]">
                        {formatCurrency(req.stitchingCharge || 0)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5B4152]">Advance Paid:</span>
                      <strong className="text-emerald-700">
                        {formatCurrency(req.advancePaid || 0)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5B4152]">Est. Dispatch:</span>
                      <strong className="text-[#4A0D3F]">{req.estimatedDispatchDate}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5B4152]">Priority:</span>
                      <span className="font-bold text-[#720156]">{req.priority || 'Normal'}</span>
                    </div>
                  </div>
                </div>

                {(req.notes || req.rejectionReason) && (
                  <div className="flex flex-col sm:flex-row gap-3 text-xs">
                    {req.notes && (
                      <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF3E6]/70 border border-[#E2BF71]/60 text-[#4A0D3F]">
                        <strong>Customer / Admin Notes:</strong> {req.notes}
                      </div>
                    )}
                    {req.rejectionReason && (
                      <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                        <strong>Rejection Reason:</strong> {req.rejectionReason}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Edit Request Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-2xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FCE8A8]">
                  Edit Website Request
                </span>
                <h2 className="text-lg font-serif font-bold mt-0.5">
                  {editTarget.stitchingOrderNumber} — {editTarget.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.customerName}
                    onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={editForm.customerPhone}
                    onChange={(e) => setEditForm({ ...editForm, customerPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Garment Category</label>
                  <input
                    type="text"
                    required
                    value={editForm.categoryName}
                    onChange={(e) => setEditForm({ ...editForm, categoryName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Address / City</label>
                  <input
                    type="text"
                    value={editForm.customerAddress}
                    onChange={(e) => setEditForm({ ...editForm, customerAddress: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Stitching Charge (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.stitchingCharge}
                    onChange={(e) =>
                      setEditForm({ ...editForm, stitchingCharge: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Advance Paid (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.advancePaid}
                    onChange={(e) =>
                      setEditForm({ ...editForm, advancePaid: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Est. Dispatch Date</label>
                  <input
                    type="date"
                    required
                    value={editForm.estimatedDispatchDate}
                    onChange={(e) =>
                      setEditForm({ ...editForm, estimatedDispatchDate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Assigned Tailor</label>
                  <input
                    type="text"
                    value={editForm.assignedTailor}
                    onChange={(e) => setEditForm({ ...editForm, assignedTailor: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Priority</label>
                  <select
                    value={editForm.priority}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        priority: e.target.value as 'Normal' | 'Express (48h)' | 'Urgent Wedding VIP',
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Express (48h)">Express (48h)</option>
                    <option value="Urgent Wedding VIP">Urgent Wedding VIP</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1">Lining Type</label>
                  <input
                    type="text"
                    value={editForm.liningType}
                    onChange={(e) => setEditForm({ ...editForm, liningType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4A0D3F] mb-1">Style &amp; Customizations</label>
                <textarea
                  rows={2}
                  value={editForm.additionalInformation}
                  onChange={(e) =>
                    setEditForm({ ...editForm, additionalInformation: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4A0D3F] mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                />
              </div>

              <div className="pt-3 border-t border-[#E8DCC8] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2BF71] font-bold text-[#4A0D3F] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7B0A60] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSavingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
              Reject Stitching Request?
            </h3>
            <p className="text-xs text-[#5B4152]">
              Rejecting <strong>{rejectTarget.stitchingOrderNumber}</strong> ({rejectTarget.customerName}) keeps it out of Stitching &amp; Dispatch. You can restore it later if needed.
            </p>
            <div>
              <label className="block text-xs font-bold text-[#4A0D3F] mb-1.5">
                Rejection Reason (Optional)
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Customer cancelled on call, duplicate submission, invalid phone..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionId === rejectTarget._id}
                onClick={() => handleDecision(rejectTarget, 'Rejected', rejectionReason)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#4A0D3F]">
              Delete Stitching Request?
            </h3>
            <p className="text-xs text-[#5B4152]">
              Permanently delete <strong>{deleteTarget.stitchingOrderNumber}</strong> ({deleteTarget.customerName})? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionId === deleteTarget._id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
