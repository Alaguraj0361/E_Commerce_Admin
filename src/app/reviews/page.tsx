'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Image from 'next/image';
import {
  MessageSquareQuote,
  Star,
  Search,
  Trash2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  ThumbsUp,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Review } from '../../types';
import { toast } from 'sonner';
import { PremiumLoader } from '../../components/ui/PremiumLoader';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const fetchReviews = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/reviews/admin/all?limit=100');
      if (res.data?.success) {
        setReviews(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load product reviews');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      const res = await api.delete(`/reviews/admin/${id}`);
      if (res.data?.success) {
        toast.success('Review removed and product rating recalculated');
        setReviews((prev) => prev.filter((r) => r._id !== id));
        setDeleteConfirmId(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to moderate review');
    }
  };

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const prodName = r.product?.name || '';
      const userName = `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim();
      const comment = r.comment || '';
      const title = r.title || '';
      const q = searchQuery.toLowerCase();

      const matchesSearch =
        prodName.toLowerCase().includes(q) ||
        userName.toLowerCase().includes(q) ||
        comment.toLowerCase().includes(q) ||
        title.toLowerCase().includes(q);

      const matchesRating = ratingFilter === 'all' || r.rating === ratingFilter;

      return matchesSearch && matchesRating;
    });
  }, [reviews, searchQuery, ratingFilter]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <AdminPageBanner
        badge="Client Trust & Feedback"
        title="Review"
        titleHighlight="Moderation"
        countBadge={`${reviews.length} Submissions`}
        subtitle="Monitor client feedback, combat spam or offensive content, and audit verified buyer ratings."
        actions={
          <button
            onClick={fetchReviews}
            className="p-2.5 rounded-xl border border-[#E2BF71]/65 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-colors backdrop-blur-sm"
            title="Refresh List"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* Filter and Rating Tabs */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] p-4 rounded-[22px] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search reviews by comment, product, or author..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#2B1726] text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[#720156] focus:ring-2 focus:ring-[#720156]/15 transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          <button
            onClick={() => setRatingFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              ratingFilter === 'all'
                ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] font-bold shadow-xs'
                : 'bg-[#FFFDF8] text-[#5B2E48] hover:text-[#4A0D3F] border border-[#DFBE76]'
            }`}
          >
            All Ratings
          </button>
          {[5, 4, 3, 2, 1].map((stars) => (
            <button
              key={stars}
              onClick={() => setRatingFilter(stars)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 transition-all ${
                ratingFilter === stars
                  ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] font-bold shadow-xs'
                  : 'bg-[#FFFDF8] text-[#5B2E48] hover:text-[#4A0D3F] border border-[#DFBE76]'
              }`}
            >
              <span>{stars}</span>
              <Star className="w-3 h-3 fill-current" />
            </button>
          ))}
        </div>
      </div>

      {/* Reviews Table */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B1726] min-w-[720px]">
            <thead className="bg-gradient-to-r from-[#FAF3E6] via-[#FDF7EC] to-[#F6E8CC] text-[#5B2E48] font-bold border-b border-[#E2BF71]/60 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Reviewer</th>
                <th className="py-3.5 px-4">Rating</th>
                <th className="py-3.5 px-4">Title & Feedback</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEDDBB]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8">
                    <PremiumLoader
                      title="Loading Client Reviews..."
                      subtitle="Fetching star ratings, verified purchase feedback, and testimonials..."
                      compact
                    />
                  </td>
                </tr>
              ) : filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-[#6F4B62] font-serif">
                    No matching reviews found.
                  </td>
                </tr>
              ) : (
                filteredReviews.map((rev) => {
                  const prodImg =
                    rev.product?.images?.[0]?.url ||
                    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100';

                  return (
                    <tr
                      key={rev._id}
                      className="hover:bg-[#FFF9EE]/80 transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-[#FFFDF8] border border-[#DFBE76] relative overflow-hidden flex-shrink-0">
                            <Image
                              src={prodImg}
                              alt={rev.product?.name || 'Product'}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-bold text-[#4A0D3F] text-xs line-clamp-1">
                              {rev.product?.name || 'Unknown Product'}
                            </p>
                            {rev.product?.slug && (
                              <a
                                href={`${process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000'}/product/${rev.product.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-[#720156] hover:text-[#4A0D3F] transition-colors"
                              >
                                View page <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#4A0D3F]">
                          {rev.user?.firstName} {rev.user?.lastName}
                        </p>
                        <p className="text-[10px] text-[#6F4B62]">{rev.user?.email}</p>
                        {rev.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[9px] text-emerald-700 font-semibold mt-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Verified Buyer
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= rev.rating
                                  ? 'text-[#C8942D] fill-[#E2BF71]'
                                  : 'text-[#DFBE76]/45'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] font-mono text-[#6F4B62] mt-0.5 block">
                          {rev.rating}.0 / 5.0
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-sm">
                        <p className="font-bold text-[#4A0D3F] text-xs">{rev.title}</p>
                        <p className="text-[#5B2E48] text-xs mt-0.5 line-clamp-2 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                        {rev.helpfulVotes > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#6F4B62] font-mono mt-1">
                            <ThumbsUp className="w-2.5 h-2.5" /> {rev.helpfulVotes} helpful votes
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-[#5B2E48] text-xs whitespace-nowrap">
                        {formatDate(rev.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setDeleteConfirmId(rev._id)}
                          className="p-1.5 rounded-lg text-[#6F4B62] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Remove Review"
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
              <h3 className="font-serif font-bold text-[#4A0D3F] text-base">Moderate &amp; Delete Review?</h3>
            </div>
            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to purge this review? The product&apos;s overall star rating and total
              review count will be automatically recalculated in the database.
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
                Purge Review
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
