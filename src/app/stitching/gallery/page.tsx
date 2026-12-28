'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Images,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Loader2,
  Sparkles,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { MultiImageUpload } from '@/components/ui/ImageUpload';
import { PremiumLoader } from '@/components/ui/PremiumLoader';
import { AdminPageBanner } from '@/components/layout/AdminPageBanner';
import { ProductImage } from '@/types';

interface StitchingServiceOption {
  slug: string;
  name: string;
  group: string;
}

const STITCHING_SERVICE_GROUPS: { group: string; services: { slug: string; name: string }[] }[] = [
  {
    group: 'Blouse Varieties',
    services: [
      { slug: 'normal-blouse', name: 'Normal Blouse' },
      { slug: 'trending-blouse', name: 'Trending Blouse' },
      { slug: 'bridal-blouse', name: 'Bridal Blouse' },
      { slug: 'embroidery-aari-work-blouse', name: 'Embroidery & Aari Work Blouse' },
    ],
  },
  {
    group: 'Traditional & Party Wear',
    services: [
      { slug: 'long-top', name: 'Long Top' },
      { slug: 'chudithar', name: 'Chudithar' },
      { slug: 'maxi', name: 'Maxi' },
      { slug: 'gown', name: 'Gown' },
      { slug: 'lehenga', name: 'Lehenga' },
      { slug: 'western-dress', name: 'Western Dress' },
      {
        slug: 'saree-converted-long-top-chudithar',
        name: 'Saree Converted Long Top & Chudithar',
      },
      { slug: 'saree-pre-pleating', name: 'Saree Pre-Pleating & Box Folding' },
    ],
  },
  {
    group: "Children's Wear",
    services: [
      { slug: 'kids-gown', name: 'Kids Gown' },
      { slug: 'pattu-pavadai', name: 'Pattu Pavadai' },
      { slug: 'kids-lehenga', name: 'Kids Lehenga' },
      { slug: 'kids-western-dress', name: 'Kids Western Dress' },
    ],
  },
];

const ALL_SERVICES: StitchingServiceOption[] = STITCHING_SERVICE_GROUPS.flatMap((g) =>
  g.services.map((s) => ({ ...s, group: g.group }))
);

interface StitchingGalleryRecord {
  _id: string;
  serviceSlug: string;
  serviceName: string;
  modelName: string;
  imageUrl: string;
  galleryImages?: string[];
  isActive: boolean;
  displayOrder: number;
  createdAt?: string;
}

export default function AdminStitchingGalleryPage() {
  const [items, setItems] = useState<StitchingGalleryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedServiceFilter, setSelectedServiceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StitchingGalleryRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [formData, setFormData] = useState<{
    serviceSlug: string;
    modelName: string;
    images: ProductImage[];
    isActive: boolean;
    displayOrder: number;
  }>({
    serviceSlug: ALL_SERVICES[0].slug,
    modelName: '',
    images: [],
    isActive: true,
    displayOrder: 0,
  });

  const fetchGallery = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/stitching/gallery?all=true');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load stitching gallery');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGallery();
  }, []);

  const countByService = useMemo(() => {
    const counts: Record<string, number> = {};
    items.forEach((item) => {
      counts[item.serviceSlug] = (counts[item.serviceSlug] || 0) + 1;
    });
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesService =
        selectedServiceFilter === 'all' || item.serviceSlug === selectedServiceFilter;
      const matchesSearch =
        !q ||
        item.modelName.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q);
      return matchesService && matchesSearch;
    });
  }, [items, selectedServiceFilter, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormData({
      serviceSlug:
        selectedServiceFilter !== 'all' ? selectedServiceFilter : ALL_SERVICES[0].slug,
      modelName: '',
      images: [],
      isActive: true,
      displayOrder: 0,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: StitchingGalleryRecord) => {
    setEditingItem(item);
    const urls =
      Array.isArray(item.galleryImages) && item.galleryImages.length > 0
        ? item.galleryImages
        : item.imageUrl
          ? [item.imageUrl]
          : [];
    setFormData({
      serviceSlug: item.serviceSlug,
      modelName: item.modelName,
      images: urls.map((url, idx) => ({
        url,
        alt: `${item.modelName} view ${idx + 1}`,
        isMain: idx === 0,
      })),
      isActive: item.isActive !== false,
      displayOrder: item.displayOrder || 0,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedService = ALL_SERVICES.find((s) => s.slug === formData.serviceSlug);
    if (!matchedService) {
      toast.error('Please select a stitching service');
      return;
    }
    if (!formData.modelName.trim()) {
      toast.error('Please enter a model name');
      return;
    }
    if (formData.images.length === 0) {
      toast.error('Please upload at least one gallery photo');
      return;
    }

    // Place the Main/Cover image first so it always shows as the first image on the Stitching page
    const mainImg = formData.images.find((img) => img.isMain) || formData.images[0];
    const orderedUrls = [
      mainImg.url.trim(),
      ...formData.images
        .filter((img) => img !== mainImg)
        .map((img) => img.url.trim())
        .filter(Boolean),
    ].filter(Boolean);

    setIsSaving(true);
    const payload = {
      serviceSlug: matchedService.slug,
      serviceName: matchedService.name,
      modelName: formData.modelName.trim(),
      imageUrl: orderedUrls[0],
      galleryImages: orderedUrls,
      isActive: formData.isActive,
      displayOrder: Number(formData.displayOrder) || 0,
    };

    try {
      if (editingItem) {
        const res = await api.put(`/stitching/gallery/${editingItem._id}`, payload);
        if (res.data?.success) {
          toast.success('Gallery model updated successfully');
          setIsModalOpen(false);
          fetchGallery();
        }
      } else {
        const res = await api.post('/stitching/gallery', payload);
        if (res.data?.success) {
          toast.success('Gallery image added to service page');
          setIsModalOpen(false);
          fetchGallery();
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to save gallery image');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: StitchingGalleryRecord) => {
    setTogglingId(item._id);
    try {
      const nextActive = item.isActive === false;
      const res = await api.put(`/stitching/gallery/${item._id}`, {
        isActive: nextActive,
      });
      if (res.data?.success) {
        setItems((prev) =>
          prev.map((x) => (x._id === item._id ? { ...x, isActive: nextActive } : x))
        );
        toast.success(nextActive ? 'Model visible on website' : 'Model hidden from website');
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to update visibility');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.delete(`/stitching/gallery/${id}`);
      if (res.data?.success) {
        setItems((prev) => prev.filter((x) => x._id !== id));
        toast.success('Gallery item deleted');
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to delete gallery item');
    } finally {
      setDeleteConfirmId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <PremiumLoader
          title="Loading Stitching Design Gallery..."
          subtitle="Synchronizing bespoke model images across all 16 stitching services..."
        />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-16">
      <AdminPageBanner
        badge="Bespoke Atelier • Design Showcase"
        title="Stitching Service"
        titleHighlight="Gallery"
        countBadge={`${items.length} Models`}
        subtitle="Select any tailoring service, upload a showcase photo, and assign a model name to display on the website."
        actions={
          <button
            onClick={handleOpenAddModal}
            className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-[0_6px_18px_rgba(226,191,113,0.35)] inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Gallery Image</span>
          </button>
        }
      />

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] p-4 sm:p-5 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="flex-1 max-w-sm">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#720156] mb-1">
              Filter by Stitching Service
            </label>
            <select
              value={selectedServiceFilter}
              onChange={(e) => setSelectedServiceFilter(e.target.value)}
              className="w-full bg-[#FFFDF8] border border-[#E2BF71] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
            >
              <option value="all">All Stitching Services ({items.length})</option>
              {STITCHING_SERVICE_GROUPS.map((group) => (
                <optgroup key={group.group} label={group.group}>
                  {group.services.map((svc) => (
                    <option key={svc.slug} value={svc.slug}>
                      {svc.name} ({countByService[svc.slug] || 0})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex-1 max-w-sm">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#720156] mb-1">
              Search Model Name
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#9B6D1B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by model or service name..."
                className="w-full bg-[#FFFDF8] border border-[#E2BF71] rounded-xl py-2.5 pl-10 pr-4 text-xs text-[#2B1726] placeholder:text-[#8A7582] focus:outline-none focus:border-[#720156]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#5B4152] self-end lg:self-center">
          <Sparkles className="w-4 h-4 text-[#C8942D]" />
          <span>
            Showing <strong className="text-[#4A0D3F]">{filteredItems.length}</strong> gallery models
          </span>
        </div>
      </div>

      {/* Gallery Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-[24px] border-[1.5px] border-dashed border-[#E2BF71] p-12 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
            <Images className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-serif text-xl font-bold text-[#4A0D3F]">
              No Gallery Models Found
            </h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Upload your first boutique design image and enter a model name for the selected stitching service.
            </p>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="royal-btn-shine inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#7B0A60] via-[#5B0446] to-[#3A012C] border border-[#E7C065] text-white text-xs font-bold uppercase tracking-wider shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload First Gallery Image</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredItems.map((item) => {
            const isActive = item.isActive !== false;
            const photoCount =
              Array.isArray(item.galleryImages) && item.galleryImages.length > 0
                ? item.galleryImages.length
                : 1;
            const coverUrl =
              (Array.isArray(item.galleryImages) && item.galleryImages[0]) || item.imageUrl;
            return (
              <div
                key={item._id}
                className="atelier-card-sheen bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] hover:border-[#C8942D] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
              >
                <div className="relative h-60 bg-[#FAF3E6] overflow-hidden border-b border-[#E2BF71]/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverUrl}
                    alt={item.modelName}
                    className="w-full h-full object-cover object-top"
                  />

                  <span className="absolute top-3 left-3 max-w-[70%] truncate px-3 py-1 rounded-full bg-[#3D0231]/90 border border-[#E7C065]/80 text-[10px] font-bold tracking-wide text-[#FCE8A8] shadow-sm">
                    {item.serviceName}
                  </span>

                  {photoCount > 1 && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#24011A]/85 border border-[#E7C065]/75 text-[10px] font-bold text-[#FCE8A8] shadow-sm">
                      <Images className="w-3 h-3" />
                      <span>{photoCount} Photos</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    disabled={togglingId === item._id}
                    className={`absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border backdrop-blur-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-950/85 text-emerald-200 border-emerald-400/60'
                        : 'bg-[#3D0231]/85 text-[#FCE8A8] border-[#E2BF71]/60'
                    }`}
                    title={isActive ? 'Visible on website (click to hide)' : 'Hidden from website (click to show)'}
                  >
                    {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{isActive ? 'Live' : 'Hidden'}</span>
                  </button>
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9B6D1B] block">
                      Model Name
                    </span>
                    <h3 className="font-serif font-bold text-base text-[#4A0D3F] leading-snug mt-0.5 line-clamp-2">
                      {item.modelName}
                    </h3>
                  </div>

                  <div className="pt-2.5 border-t border-[#EEDDBB]/70 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#6F4B62]">
                      Order: {item.displayOrder ?? 0}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF3E6] hover:bg-[#720156] border border-[#E2BF71] text-[#4A0D3F] hover:text-[#FCE8A8] text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(item._id)}
                        className="p-1.5 rounded-full bg-rose-50 hover:bg-rose-600 border border-rose-200 text-rose-700 hover:text-white transition-colors cursor-pointer"
                        aria-label="Delete gallery item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Gallery Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-[#2B0021]/65 backdrop-blur-sm"
            onClick={() => setIsModalOpen(false)}
          />

          <div className="relative bg-[#FFFDF8] rounded-[28px] border-[1.5px] border-[#E2BF71] max-w-xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] z-10">
            <div
              className="px-6 py-5 text-white flex items-center justify-between border-b border-[#E2BF71]/60"
              style={{
                background: 'linear-gradient(135deg, #3D0231 0%, #580142 52%, #2B0021 100%)',
              }}
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#FCE8A8]">
                  Bespoke Atelier Showcase
                </span>
                <h2 className="text-lg font-serif font-bold text-white">
                  {editingItem ? 'Edit Stitching Gallery Model' : 'Add Stitching Gallery Image'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto text-xs">
              {/* 1. Service Select Option */}
              <div>
                <label className="block font-bold uppercase tracking-wider text-[#720156] mb-1.5">
                  Select Stitching Service *
                </label>
                <select
                  required
                  value={formData.serviceSlug}
                  onChange={(e) => setFormData({ ...formData, serviceSlug: e.target.value })}
                  className="w-full bg-white border-[1.5px] border-[#E2BF71] rounded-xl px-3.5 py-3 text-sm font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                >
                  {STITCHING_SERVICE_GROUPS.map((group) => (
                    <optgroup key={group.group} label={group.group}>
                      {group.services.map((svc) => (
                        <option key={svc.slug} value={svc.slug}>
                          {svc.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* 2. Model Name Field */}
              <div>
                <label className="block font-bold uppercase tracking-wider text-[#720156] mb-1.5">
                  Model Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formData.modelName}
                  onChange={(e) => setFormData({ ...formData, modelName: e.target.value })}
                  placeholder="e.g. Royal Bridal Aari Maggam Blouse"
                  className="w-full bg-white border-[1.5px] border-[#E2BF71] rounded-xl px-3.5 py-3 text-sm text-[#2B1726] placeholder:text-[#8A7582] focus:outline-none focus:border-[#720156]"
                />
              </div>

              {/* 3. Multi-Angle Gallery Photos Upload (Front, Back, Side, Close-up) */}
              <div className="space-y-1">
                <MultiImageUpload
                  label="Dress / Blouse Photos (Upload Multiple Positions / Angles) *"
                  productName={formData.modelName || 'Stitching Model'}
                  maxImages={10}
                  images={formData.images}
                  onChange={(imgs) => setFormData({ ...formData, images: imgs })}
                />
                <p className="text-[11px] text-[#6F4B62]">
                  The <strong>Main (★)</strong> photo displays first on the Stitching page. Clicking it opens a slider with all uploaded angles.
                </p>
              </div>

              {/* Display Order & Active Toggle */}
              <div className="grid grid-cols-2 gap-4 items-center pt-1">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-[#720156] mb-1">
                    Display Priority Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.displayOrder}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        displayOrder: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full bg-white border border-[#E2BF71] rounded-xl px-3.5 py-2.5 text-sm text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                <label className="flex items-center gap-2.5 pt-5 cursor-pointer select-none">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors ${
                      formData.isActive
                        ? 'bg-[#720156] border-[#E7C065] text-[#FCE8A8]'
                        : 'bg-white border-[#E2BF71] text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                  <span className="font-semibold text-[#4A0D3F] text-xs">
                    Show on Service Page
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EEDDBB]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-[#E2BF71] text-[#5B4152] hover:bg-[#FAF3E6] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="royal-btn-shine bg-gradient-to-b from-[#7B0A60] via-[#5B0446] to-[#3A012C] border border-[#E7C065] text-white px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider hover:brightness-110 disabled:opacity-50 flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Update Model' : 'Save to Gallery'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#2B0021]/65 backdrop-blur-sm"
            onClick={() => setDeleteConfirmId(null)}
          />
          <div className="relative bg-[#FFFDF8] rounded-[26px] border-[1.5px] border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl z-10">
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
              Remove Gallery Model?
            </h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              This design photo and model name will be removed from the customer-facing stitching service gallery.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-full border border-[#E2BF71] text-xs font-semibold text-[#5B4152] hover:bg-[#FAF3E6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-5 py-2 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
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
