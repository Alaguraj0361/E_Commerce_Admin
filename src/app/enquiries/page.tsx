'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MailQuestion,
  Search,
  RefreshCw,
  Phone,
  Mail,
  MessageCircle,
  Calendar,
  Trash2,
  Eye,
  X,
  Loader2,
  CheckCircle2,
  Clock,
  Sparkles,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';

type EnquiryStatus = 'New' | 'In Progress' | 'Contacted' | 'Converted' | 'Closed';

interface ContactEnquiryRecord {
  _id: string;
  enquiryNumber: string;
  name: string;
  email: string;
  phone: string;
  enquiryType: string;
  message: string;
  status: EnquiryStatus;
  adminNotes: string;
  followUpDate?: string;
  createdAt: string;
  updatedAt: string;
}

const ALL_STATUSES: EnquiryStatus[] = [
  'New',
  'In Progress',
  'Contacted',
  'Converted',
  'Closed',
];

const STATUS_BADGE: Record<EnquiryStatus, string> = {
  New: 'bg-purple-50 text-purple-800 border-purple-300',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-300',
  Contacted: 'bg-sky-50 text-sky-800 border-sky-300',
  Converted: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  Closed: 'bg-slate-100 text-slate-700 border-slate-300',
};

function normalizeWhatsAppPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export default function ContactEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<ContactEnquiryRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    total: 0,
    New: 0,
    'In Progress': 0,
    Contacted: 0,
    Converted: 0,
    Closed: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inspect / Update Modal
  const [activeEnquiry, setActiveEnquiry] = useState<ContactEnquiryRecord | null>(null);
  const [modalStatus, setModalStatus] = useState<EnquiryStatus>('New');
  const [modalNotes, setModalNotes] = useState('');
  const [modalFollowUpDate, setModalFollowUpDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<ContactEnquiryRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/contact/enquiries');
      if (res.data?.success && res.data.data) {
        setEnquiries(res.data.data.enquiries || []);
        if (res.data.data.counts) {
          setCounts(res.data.data.counts);
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load contact enquiries');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const filteredEnquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.enquiryNumber.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.phone || '').toLowerCase().includes(q) ||
        item.enquiryType.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [enquiries, statusFilter, searchQuery]);

  const handleQuickStatusChange = async (id: string, nextStatus: EnquiryStatus) => {
    try {
      const res = await api.patch(`/contact/enquiries/${id}`, { status: nextStatus });
      if (res.data?.success) {
        toast.success(`Enquiry status updated to ${nextStatus}`);
        await fetchEnquiries();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to update status');
    }
  };

  const openDetailsModal = (item: ContactEnquiryRecord) => {
    setActiveEnquiry(item);
    setModalStatus(item.status || 'New');
    setModalNotes(item.adminNotes || '');
    setModalFollowUpDate(item.followUpDate || '');
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEnquiry) return;
    setIsSaving(true);
    try {
      const res = await api.patch(`/contact/enquiries/${activeEnquiry._id}`, {
        status: modalStatus,
        adminNotes: modalNotes,
        followUpDate: modalFollowUpDate,
      });
      if (res.data?.success) {
        toast.success(`Saved updates for ${activeEnquiry.enquiryNumber}`);
        setActiveEnquiry(null);
        await fetchEnquiries();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to update enquiry');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/contact/enquiries/${deleteTarget._id}`);
      if (res.data?.success) {
        toast.success(`Deleted enquiry ${deleteTarget.enquiryNumber}`);
        setDeleteTarget(null);
        await fetchEnquiries();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to delete enquiry');
    } finally {
      setIsDeleting(false);
    }
  };

  const openWhatsAppReply = (item: ContactEnquiryRecord) => {
    const waPhone = normalizeWhatsAppPhone(item.phone);
    if (!waPhone) {
      toast.error('No phone number attached to this enquiry');
      return;
    }
    const text = `Vanakkam ${item.name}, thank you for contacting Nalmara Fashion Boutique regarding "${item.enquiryType}" (${item.enquiryNumber}). How may we assist you?`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 pb-10 text-[#2B1726]">
      <AdminPageBanner
        badge="Customer Support & Lead Tracker"
        title="Contact"
        titleHighlight="Enquiries"
        countBadge={`${counts.New || 0} New`}
        subtitle="View all Contact Page form submissions, track enquiry status (New → In Progress → Contacted → Converted → Closed), add follow-up dates, and reply via WhatsApp."
        actions={
          <button
            type="button"
            onClick={fetchEnquiries}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#E2BF71]/75 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-all font-semibold text-xs cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {/* KPI Status Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: 'all', label: 'Total', value: counts.total || 0, icon: MailQuestion, color: 'text-[#4A0D3F]' },
          { key: 'New', label: 'New', value: counts.New || 0, icon: Sparkles, color: 'text-purple-700' },
          { key: 'In Progress', label: 'In Progress', value: counts['In Progress'] || 0, icon: Clock, color: 'text-amber-700' },
          { key: 'Contacted', label: 'Contacted', value: counts.Contacted || 0, icon: Phone, color: 'text-sky-700' },
          { key: 'Converted', label: 'Converted', value: counts.Converted || 0, icon: CheckCircle2, color: 'text-emerald-700' },
          { key: 'Closed', label: 'Closed', value: counts.Closed || 0, icon: FileText, color: 'text-slate-600' },
        ].map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key as 'all' | EnquiryStatus)}
              className={`atelier-card-sheen text-left bg-white rounded-[18px] p-4 border-[1.5px] transition-all cursor-pointer ${
                active
                  ? 'border-[#720156] ring-2 ring-[#E2BF71]/70 shadow-md'
                  : 'border-[#E2BF71] hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6F4B62]">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className={`mt-2 text-2xl font-bold tabular-nums ${card.color}`}>
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter Pills + Search */}
      <div className="bg-white rounded-[22px] p-4 border-[1.5px] border-[#E2BF71] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer border ${
              statusFilter === 'all'
                ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
            }`}
          >
            All ({counts.total || 0})
          </button>
          {ALL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer border ${
                statusFilter === st
                  ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                  : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
              }`}
            >
              {st} ({counts[st] || 0})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search enquiry #, name, phone, topic..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
          />
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            <p className="text-xs font-medium text-[#5B4152]">Loading contact enquiries...</p>
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <MailQuestion className="w-10 h-10 text-[#C8942D] mx-auto" />
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">No Enquiries Found</h3>
            <p className="text-xs text-[#5B4152] max-w-md mx-auto">
              Submissions from the website Contact Page Quick Enquiry Form will automatically appear here with full status tracking.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.14em]">
                  <th className="py-3.5 px-5">Enquiry # &amp; Date</th>
                  <th className="py-3.5 px-4">Customer Contact</th>
                  <th className="py-3.5 px-4">Topic &amp; Message</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Follow-Up / Notes</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                {filteredEnquiries.map((item) => (
                  <tr key={item._id} className="hover:bg-[#FFFDF8] transition-colors align-top">
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#4A0D3F] block">
                        {item.enquiryNumber}
                      </span>
                      <span className="text-[10.5px] text-[#6F4B62] mt-0.5 block">
                        {formatDate(item.createdAt)}
                      </span>
                    </td>

                    <td className="py-4 px-4 space-y-1">
                      <p className="font-bold text-sm text-[#4A0D3F]">{item.name}</p>
                      <p className="text-[11px] text-[#5B4152] flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-[#C8942D] shrink-0" />
                        <span>{item.email}</span>
                      </p>
                      {item.phone && (
                        <p className="text-[11px] font-mono text-[#4A0D3F] flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-[#720156] shrink-0" />
                          <span>{item.phone}</span>
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-4 max-w-xs space-y-1.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF3E6] border border-[#E2BF71] text-[10px] font-bold text-[#720156]">
                        {item.enquiryType}
                      </span>
                      <p className="text-[#2B1726] line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleQuickStatusChange(item._id, e.target.value as EnquiryStatus)
                        }
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer focus:outline-none ${
                          STATUS_BADGE[item.status] || STATUS_BADGE.New
                        }`}
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-[#2B1726]">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-4 px-4 max-w-[200px] space-y-1">
                      {item.followUpDate ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#720156]">
                          <Calendar className="w-3 h-3" />
                          {item.followUpDate}
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-[#6F4B62]/70 italic">No follow-up set</span>
                      )}
                      {item.adminNotes && (
                        <p className="text-[11px] text-[#5B4152] line-clamp-2">{item.adminNotes}</p>
                      )}
                    </td>

                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetailsModal(item)}
                          className="px-3 py-1.5 rounded-xl bg-[#FAF3E6] hover:bg-[#F4E6C8] text-[#4A0D3F] border border-[#E2BF71] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Details</span>
                        </button>
                        {item.phone && (
                          <button
                            type="button"
                            onClick={() => openWhatsAppReply(item)}
                            className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                            title="Reply via WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete enquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect & Update Enquiry Modal */}
      {activeEnquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FCE8A8]">
                  {activeEnquiry.enquiryNumber} • {activeEnquiry.enquiryType}
                </span>
                <h2 className="text-lg font-serif font-bold mt-0.5">{activeEnquiry.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveEnquiry(null)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="p-4 rounded-2xl bg-[#FAF3E6]/75 border border-[#E2BF71] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#4A0D3F]">{activeEnquiry.email}</span>
                  {activeEnquiry.phone && (
                    <span className="font-mono font-bold text-[#720156]">{activeEnquiry.phone}</span>
                  )}
                </div>
                <p className="text-[#2B1726] whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-xl border border-[#EEDDBB]">
                  {activeEnquiry.message}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1.5">Enquiry Status</label>
                  <select
                    value={modalStatus}
                    onChange={(e) => setModalStatus(e.target.value as EnquiryStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] font-bold text-[#4A0D3F]"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#4A0D3F] mb-1.5">Follow-Up Date</label>
                  <input
                    type="date"
                    value={modalFollowUpDate}
                    onChange={(e) => setModalFollowUpDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4A0D3F] mb-1.5">
                  Admin Follow-Up Notes
                </label>
                <textarea
                  rows={3}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Record call summary, quoted price, boutique visit schedule..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]"
                />
              </div>

              <div className="pt-3 border-t border-[#E8DCC8] flex flex-wrap items-center justify-between gap-2.5">
                {activeEnquiry.phone ? (
                  <button
                    type="button"
                    onClick={() => openWhatsAppReply(activeEnquiry)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Reply</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveEnquiry(null)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2BF71] font-bold text-[#4A0D3F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7B0A60] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Status &amp; Notes</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#4A0D3F]">Delete Enquiry?</h3>
            <p className="text-xs text-[#5B4152]">
              Permanently delete <strong>{deleteTarget.enquiryNumber}</strong> from{' '}
              <strong>{deleteTarget.name}</strong>?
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
                disabled={isDeleting}
                onClick={handleDelete}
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
