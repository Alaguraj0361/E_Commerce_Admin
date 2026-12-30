'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Search,
  Mail,
  Phone,
  Calendar,
  Shield,
  RefreshCw,
  UserCheck,
  Trash2,
  AlertCircle,
  X,
  Copy,
  Check,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { User } from '../../types';
import { toast } from 'sonner';
import { PremiumLoader } from '../../components/ui/PremiumLoader';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';
import { BulkWhatsAppModal } from '../../components/customers/BulkWhatsAppModal';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Delete States
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBulkWhatsAppOpen, setIsBulkWhatsAppOpen] = useState(false);

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/admin/customers');
      if (res.data?.success) {
        setCustomers(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load customer directory');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleDeleteCustomer = async () => {
    if (!deleteConfirmUser) return;
    const userId = (deleteConfirmUser as any)._id || deleteConfirmUser.id;
    if (!userId) {
      toast.error('Invalid customer identifier');
      return;
    }

    try {
      setIsDeleting(true);
      const res = await api.delete(`/admin/customers/${userId}`);
      if (res.data?.success) {
        toast.success(
          `Customer "${deleteConfirmUser.firstName} ${deleteConfirmUser.lastName}" account deleted successfully`
        );
        setCustomers((prev) => prev.filter((c) => ((c as any)._id || c.id) !== userId));
        setDeleteConfirmUser(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete customer account');
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success('Customer ID copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      const fullName = `${c.firstName || ''} ${c.lastName || ''}`.toLowerCase();
      const email = (c.email || '').toLowerCase();
      const phone = (c.phone || '').toLowerCase();
      const id = ((c as any)._id || c.id || '').toLowerCase();
      return fullName.includes(q) || email.includes(q) || phone.includes(q) || id.includes(q);
    });
  }, [customers, searchQuery]);

  return (
    <div className="space-y-6 pb-8">
      {/* 1. ROYAL PLUM HEADER BANNER */}
      <AdminPageBanner
        badge="Client Registry & Identity Console"
        title="Customer"
        titleHighlight="Directory"
        countBadge={`${customers.length} Profiles`}
        subtitle="Manage registered buyer profiles, view contact phone records, audit email verifications, and safely manage customer data."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsBulkWhatsAppOpen(true)}
              className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_18px_rgba(16,185,129,0.35)] hover:scale-[1.02] transition-all cursor-pointer border border-emerald-300/80"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Bulk WhatsApp ({customers.length})</span>
            </button>
            <button
              onClick={fetchCustomers}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#E2BF71]/75 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-all font-semibold text-xs backdrop-blur-sm cursor-pointer"
              title="Refresh Directory"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* 2. STATS & KPI TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="atelier-card-sheen bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] p-4 sm:p-5 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF3E6] flex items-center justify-center shrink-0 border border-[#E2BF71] text-[#720156]">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">Registered Clients</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-bold text-[#4A0D3F] font-sans tabular-nums">{customers.length}</span>
              <span className="text-[10px] font-semibold text-[#720156]">Active Accounts</span>
            </div>
          </div>
        </div>

        <div className="atelier-card-sheen bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] p-4 sm:p-5 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-200 text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">Email Status</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-bold text-emerald-700 font-sans tabular-nums">100%</span>
              <span className="text-[10px] font-semibold text-emerald-600">Verified Credentials</span>
            </div>
          </div>
        </div>

        <div className="atelier-card-sheen bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] p-4 sm:p-5 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF3E6] flex items-center justify-center shrink-0 border border-[#E2BF71] text-[#9B6D1B]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">Account Protection</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-bold text-[#4A0D3F] font-sans">Admin</span>
              <span className="text-[10px] font-semibold text-[#9B6D1B]">Protected Privileges</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. SEARCH BAR */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] p-4 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search customers by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#2B1726] text-xs rounded-xl pl-10 pr-9 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156] transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6F4B62] hover:text-[#4A0D3F]"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <span className="text-xs text-[#6F4B62] font-mono hidden sm:inline-block">
          Showing {filteredCustomers.length} of {customers.length}
        </span>
      </div>

      {/* 4. CUSTOMERS TABLE */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B1726] min-w-[750px]">
            <thead className="bg-gradient-to-r from-[#FAF3E6] via-[#FDF7EC] to-[#F6E8CC] text-[#5B2E48] font-bold border-b border-[#E2BF71]/60 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-4 px-5">Customer Profile</th>
                <th className="py-4 px-5">Contact Info</th>
                <th className="py-4 px-5">Account Type</th>
                <th className="py-4 px-5">Joined Date</th>
                <th className="py-4 px-5 text-center">Status</th>
                <th className="py-4 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEDDBB]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12">
                    <PremiumLoader
                      title="Loading Customer Accounts..."
                      subtitle="Retrieving client profiles, contact numbers, and login credentials..."
                      compact
                    />
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-[#6F4B62] font-serif">
                    No customer accounts found matching your search.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => {
                  const custId = (cust as any)._id || cust.id || '';
                  const fullName = `${cust.firstName || ''} ${cust.lastName || ''}`.trim() || 'Valued Customer';
                  const initials = (cust.firstName?.[0] || 'C').toUpperCase();

                  return (
                    <tr
                      key={custId}
                      className="hover:bg-[#FFF9EE]/80 transition-colors group"
                    >
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#720156] to-[#3D0231] text-[#FCE8A8] border border-[#E2BF71] flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                            {initials}
                          </div>
                          <div>
                            <p className="font-bold text-[#4A0D3F] text-sm font-serif group-hover:text-[#720156] transition-colors">
                              {fullName}
                            </p>
                            <button
                              onClick={(e) => handleCopyId(custId, e)}
                              className="inline-flex items-center gap-1 text-[10px] text-[#6F4B62] hover:text-[#720156] font-mono mt-0.5 transition-colors"
                              title="Click to copy full ID"
                            >
                              <span>ID: {custId.slice(-8)}</span>
                              {copiedId === custId ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-2.5 h-2.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[#2B1726]">
                          <Mail className="w-3.5 h-3.5 text-[#C8942D] shrink-0" />
                          <span className="font-medium">{cust.email}</span>
                        </div>
                        {cust.phone ? (
                          <div className="flex items-center gap-1.5 text-[#5B2E48] font-mono text-[11px]">
                            <Phone className="w-3.5 h-3.5 text-[#720156] shrink-0" />
                            <span>{cust.phone}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#6F4B62] italic">No phone attached</span>
                        )}
                      </td>

                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-semibold bg-[#FAF3E6] text-[#4A0D3F] border border-[#E2BF71]">
                          <Shield className="w-3 h-3 text-[#C8942D]" />
                          <span className="capitalize">{cust.role || 'Customer'}</span>
                        </span>
                      </td>

                      <td className="py-4 px-5 text-[#5B2E48]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#9B6D1B]" />
                          <span>{formatDate(cust.createdAt)}</span>
                        </div>
                      </td>

                      <td className="py-4 px-5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Verified
                        </span>
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setDeleteConfirmUser(cust)}
                            className="p-2 rounded-xl text-[#6F4B62] hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all shadow-2xs active:scale-95"
                            title="Delete Customer Account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. DELETE CUSTOMER CONFIRMATION DIALOG */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] p-6 sm:p-8 max-w-md w-full space-y-5 shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)] relative">
            <div className="flex items-start gap-4 text-rose-600">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0 border border-rose-200 text-rose-600">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-[#4A0D3F] text-base font-serif">
                  Delete Customer Account?
                </h3>
                <p className="text-xs text-rose-600 font-semibold uppercase tracking-wider">
                  Permanent Database Action
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF3E6] border border-[#E2BF71] space-y-1.5">
              <p className="text-xs font-bold text-[#4A0D3F]">
                {deleteConfirmUser.firstName} {deleteConfirmUser.lastName}
              </p>
              <p className="text-xs text-[#5B2E48] font-mono">{deleteConfirmUser.email}</p>
              <p className="text-[10px] text-[#6F4B62] font-mono">
                ID: {((deleteConfirmUser as any)._id || deleteConfirmUser.id)}
              </p>
            </div>

            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to delete this customer account? This will permanently delete their login credentials, shipping address profile, and account history from MongoDB Atlas.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EEDDBB]/70">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCustomer}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-md active:scale-95 disabled:opacity-50 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Deleting Account...' : 'Delete Customer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 6. BULK WHATSAPP MODAL */}
      <BulkWhatsAppModal
        isOpen={isBulkWhatsAppOpen}
        onClose={() => setIsBulkWhatsAppOpen(false)}
        customers={customers}
      />
    </div>
  );
}
