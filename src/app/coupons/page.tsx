'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Tag,
  Plus,
  Search,
  Trash2,
  AlertCircle,
  X,
  RefreshCw,
  Percent,
  IndianRupee,
  Calendar,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Coupon } from '../../types';
import { toast } from 'sonner';
import { PremiumLoader } from '../../components/ui/PremiumLoader';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(15);
  const [minimumOrderAmount, setMinimumOrderAmount] = useState<number>(50);
  const [maximumDiscount, setMaximumDiscount] = useState<number>(100);
  const [expiryDate, setExpiryDate] = useState<string>(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [usageLimit, setUsageLimit] = useState<number>(100);
  const [perUserLimit, setPerUserLimit] = useState<number>(1);
  const [isActive, setIsActive] = useState(true);

  const fetchCoupons = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/coupons');
      if (res.data?.success) {
        setCoupons(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load promotional coupons');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const openCreateModal = () => {
    setCode('');
    setDiscountType('percentage');
    setDiscountValue(15);
    setMinimumOrderAmount(50);
    setMaximumDiscount(100);
    setExpiryDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setUsageLimit(100);
    setPerUserLimit(1);
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error('Promo code is required');
      return;
    }
    if (discountValue <= 0) {
      toast.error('Discount value must be greater than 0');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue,
        minimumOrderAmount: minimumOrderAmount || 0,
        maximumDiscount: discountType === 'percentage' ? maximumDiscount : undefined,
        expiryDate: new Date(expiryDate).toISOString(),
        usageLimit: usageLimit || undefined,
        perUserLimit: perUserLimit || 1,
        isActive,
      };

      const res = await api.post('/coupons', payload);
      if (res.data?.success) {
        toast.success(`Coupon ${payload.code} created successfully`);
        setIsModalOpen(false);
        fetchCoupons();
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to create coupon');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.delete(`/coupons/${id}`);
      if (res.data?.success) {
        toast.success('Coupon removed successfully');
        setCoupons((prev) => prev.filter((c) => c._id !== id));
        setDeleteConfirmId(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete coupon');
    }
  };

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => (c.code || '').toLowerCase().includes(searchQuery.toLowerCase()));
  }, [coupons, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <AdminPageBanner
        badge="Boutique Offers & Discounts"
        title="Promotions &"
        titleHighlight="Coupons"
        countBadge={`${coupons.length} Codes`}
        subtitle="Create discount vouchers, configure spend thresholds, and enforce redemption limits."
        actions={
          <>
            <button
              onClick={fetchCoupons}
              className="p-2.5 rounded-xl border border-[#E2BF71]/65 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-colors backdrop-blur-sm"
              title="Refresh List"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={openCreateModal}
              className="royal-btn-shine flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] font-extrabold text-xs uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] active:scale-95"
            >
              <Plus className="w-4 h-4" /> Create Voucher
            </button>
          </>
        }
      />

      {/* Filter */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] p-4 rounded-[22px] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search coupon codes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#2B1726] text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[#720156] focus:ring-2 focus:ring-[#720156]/15 transition-all"
          />
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B1726] min-w-[700px]">
            <thead className="bg-gradient-to-r from-[#FAF3E6] via-[#FDF7EC] to-[#F6E8CC] text-[#5B2E48] font-bold border-b border-[#E2BF71]/60 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Coupon Code</th>
                <th className="py-3.5 px-4">Discount Value</th>
                <th className="py-3.5 px-4">Thresholds</th>
                <th className="py-3.5 px-4">Expiration</th>
                <th className="py-3.5 px-4">Usage & Caps</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEDDBB]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8">
                    <PremiumLoader
                      title="Loading Promotional Vouchers..."
                      subtitle="Fetching discount codes, usage limits, and redemption criteria..."
                      compact
                    />
                  </td>
                </tr>
              ) : filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#6F4B62] font-serif">
                    No promotional coupons found.
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((coupon) => {
                  const isExpired = new Date(coupon.expiryDate) < new Date();

                  return (
                    <tr
                      key={coupon._id}
                      className="hover:bg-[#FFF9EE]/80 transition-colors group"
                    >
                      {/* Code */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-[#4A0D3F] bg-[#FAF3E6] border border-[#E2BF71] px-2.5 py-1 rounded-lg text-xs tracking-wider">
                            {coupon.code}
                          </span>
                        </div>
                      </td>

                      {/* Value */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#4A0D3F] text-xs flex items-center gap-1">
                          {coupon.discountType === 'percentage' ? (
                            <>
                              <Percent className="w-3.5 h-3.5 text-[#720156]" />
                              {coupon.discountValue}% OFF
                            </>
                          ) : (
                            <>
                              <IndianRupee className="w-3.5 h-3.5 text-emerald-700" />
                              {formatCurrency(coupon.discountValue)} OFF
                            </>
                          )}
                        </span>
                      </td>

                      {/* Thresholds */}
                      <td className="py-3.5 px-4 space-y-0.5 text-[11px]">
                        {coupon.minimumOrderAmount ? (
                          <p className="text-[#4A0D3F]">
                            Min. Spend: {formatCurrency(coupon.minimumOrderAmount)}
                          </p>
                        ) : (
                          <p className="text-[#6F4B62]">No minimum</p>
                        )}
                        {coupon.maximumDiscount && (
                          <p className="text-[#6F4B62]">
                            Max Cap: {formatCurrency(coupon.maximumDiscount)}
                          </p>
                        )}
                      </td>

                      {/* Expiration */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <Clock
                            className={`w-3.5 h-3.5 ${
                              isExpired ? 'text-rose-500' : 'text-[#6F4B62]'
                            }`}
                          />
                          <span
                            className={`text-xs ${
                              isExpired ? 'text-rose-600 font-semibold' : 'text-[#2B1726]'
                            }`}
                          >
                            {formatDate(coupon.expiryDate)}
                          </span>
                        </div>
                        {isExpired && (
                          <span className="text-[9px] text-rose-600 font-mono">Expired</span>
                        )}
                      </td>

                      {/* Usage */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[#4A0D3F] text-xs font-semibold">
                            {coupon.usedCount || 0}
                          </span>
                          <span className="text-[#6F4B62]">/</span>
                          <span className="font-mono text-[#6F4B62] text-xs">
                            {coupon.usageLimit ? `${coupon.usageLimit} max` : 'Unlimited'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            coupon.isActive && !isExpired
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                              : 'bg-[#FAF3E6] text-[#6F4B62] border border-[#DFBE76]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              coupon.isActive && !isExpired ? 'bg-emerald-500' : 'bg-[#C8942D]'
                            }`}
                          />
                          {coupon.isActive && !isExpired ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setDeleteConfirmId(coupon._id)}
                          className="p-1.5 rounded-lg text-[#6F4B62] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Revoke Coupon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] p-6 max-w-sm w-full space-y-4 shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)]">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <h3 className="font-serif font-bold text-[#4A0D3F] text-base">Revoke Voucher?</h3>
            </div>
            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to delete this promotional coupon code? Customers will no longer be
              able to apply it at checkout.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-md"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Coupon Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] max-w-md w-full overflow-hidden shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)]">
            <div className="bg-gradient-to-r from-[#3D0231] via-[#580142] to-[#3D0231] px-6 py-4 flex items-center justify-between border-b border-[#E2BF71]/70 text-white">
              <h2 className="text-lg font-serif font-bold text-white">Create Promotional Voucher</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#FCE8A8] hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                  Coupon Code *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SUMMER25, VIP50"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-[#720156] uppercase tracking-wider focus:outline-none focus:border-[#720156] focus:ring-2 focus:ring-[#720156]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Discount Type
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Discount Value *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Min. Order Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minimumOrderAmount}
                    onChange={(e) => setMinimumOrderAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                {discountType === 'percentage' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={maximumDiscount}
                      onChange={(e) => setMaximumDiscount(parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Expiration Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Total Usage Cap
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(parseInt(e.target.value, 10) || 100)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3 py-2 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 bg-[#FAF3E6] border border-[#DFBE76] p-3 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded accent-[#720156] w-4 h-4"
                />
                <span className="text-xs font-semibold text-[#4A0D3F]">Enable Voucher Immediately</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EEDDBB]/70">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#580344] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71] font-bold text-xs tracking-wide transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Issue Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
