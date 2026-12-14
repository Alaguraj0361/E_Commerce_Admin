'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Scissors,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  X,
  Layers,
  Sparkles,
  Ruler,
  Package,
  Calendar,
  IndianRupee,
  RotateCcw,
  Sliders,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useStitchingStore } from '../../../store/stitchingStore';
import { StitchingCategory, MeasurementFieldDef } from '../../../types';
import { formatCurrency } from '../../../lib/utils';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';

export default function StitchingCategoriesPage() {
  const { categories, addCategory, updateCategory, deleteCategory, resetToDefaults } =
    useStitchingStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<StitchingCategory | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState<number>(450);
  const [turnaround, setTurnaround] = useState<number>(3);
  const [isActive, setIsActive] = useState(true);
  const [fields, setFields] = useState<MeasurementFieldDef[]>([]);

  // Filtered categories
  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }, [categories, searchQuery]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setName('');
    setSlug('');
    setDescription('');
    setBasePrice(500);
    setTurnaround(3);
    setIsActive(true);
    setFields([
      { key: 'chest', label: 'Chest / Bust Size', placeholder: 'e.g. 36', hint: 'Around fullest chest' },
      { key: 'length', label: 'Garment Length', placeholder: 'e.g. 15', hint: 'Shoulder to bottom hem' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 14', hint: 'Across back shoulder' },
      { key: 'waist', label: 'Waist Around', placeholder: 'e.g. 30', hint: 'Natural waistline' },
    ]);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: StitchingCategory) => {
    setEditingCategory(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setBasePrice(cat.basePrice || 0);
    setTurnaround(cat.estimatedTurnaroundDays || 3);
    setIsActive(cat.isActive);
    setFields([...(cat.fields || [])]);
    setIsModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingCategory) {
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      );
    }
  };

  const handleAddField = () => {
    const key = `field_${Date.now()}`;
    setFields((prev) => [
      ...prev,
      { key, label: 'New Measurement Field', placeholder: 'e.g. 14', hint: 'Measurement description' },
    ]);
  };

  const handleUpdateField = (index: number, key: keyof MeasurementFieldDef, val: string) => {
    setFields((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: val };
      return next;
    });
  };

  const handleRemoveField = (index: number) => {
    setFields((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a category name');
      return;
    }
    const cleanSlug =
      slug.trim() ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    if (editingCategory) {
      updateCategory(editingCategory._id, {
        name: name.trim(),
        slug: cleanSlug,
        description: description.trim(),
        basePrice: Number(basePrice) || 0,
        estimatedTurnaroundDays: Number(turnaround) || 1,
        isActive,
        fields,
      });
      toast.success(`Category "${name}" updated successfully`);
    } else {
      addCategory({
        name: name.trim(),
        slug: cleanSlug,
        description: description.trim(),
        basePrice: Number(basePrice) || 0,
        estimatedTurnaroundDays: Number(turnaround) || 1,
        isActive,
        fields,
      });
      toast.success(`Category "${name}" created successfully`);
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    deleteCategory(id);
    setDeleteConfirmId(null);
    toast.success('Category removed from master list');
  };

  return (
    <div className="space-y-6 text-[#2B1726]">
      {/* Royal Plum Velvet Header Banner */}
      <AdminPageBanner
        badge="Garment Atelier Architecture"
        title="Stitching Categories"
        titleHighlight="Master"
        countBadge={`${categories.length} Templates`}
        subtitle="Configure bespoke garment categories, standard turnaround timelines, baseline atelier stitching pricing, and custom dynamic measurement field templates."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/stitching/dispatch"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all"
            >
              <Package className="w-4 h-4 text-[#FCE8A8]" />
              <span>Dispatch Details</span>
            </Link>
            <Link
              href="/stitching/measurements"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all"
            >
              <Ruler className="w-4 h-4 text-[#FCE8A8]" />
              <span>Customer Measurements</span>
            </Link>
            <button
              onClick={openCreateModal}
              className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_20px_rgba(226,191,113,0.4)] hover:scale-[1.03] transition-all cursor-pointer border border-[#FFFDF9]"
            >
              <Plus className="w-4 h-4 text-[#3D0231] stroke-[2.5]" />
              <span>New Category</span>
            </button>
          </div>
        }
      />

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Total Categories
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-serif font-bold tracking-tight text-[#4A0D3F]">
              {categories.length}
            </p>
            <span className="text-xs text-[#6F4B62]">tailoring units</span>
          </div>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">Blouses, Salwars, Lehengas, Kurtis</p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800">
              Active Booking Services
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-serif font-bold tracking-tight text-emerald-700">
              {categories.filter((c) => c.isActive).length}
            </p>
            <span className="text-xs text-[#6F4B62]">enabled services</span>
          </div>
          <p className="mt-2 text-[10.5px] text-emerald-700 font-medium">Available in dispatch dropdown</p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Avg. Turnaround Speed
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#9B6D1B]">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-serif font-bold tracking-tight text-[#4A0D3F]">
              {categories.length > 0
                ? Math.round(
                    categories.reduce((acc, c) => acc + (c.estimatedTurnaroundDays || 3), 0) /
                      categories.length
                  )
                : 3}{' '}
              Days
            </p>
            <span className="text-xs text-[#6F4B62]">workshop average</span>
          </div>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">Auto-sets dispatch target date</p>
        </div>

        <div className="atelier-card-sheen bg-white rounded-[22px] p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Configured Specs
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center text-[#720156]">
              <Ruler className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-serif font-bold tracking-tight text-[#4A0D3F]">
              {categories.reduce((acc, c) => acc + (c.fields?.length || 0), 0)}
            </p>
            <span className="text-xs text-[#6F4B62]">measurement parameters</span>
          </div>
          <p className="mt-2 text-[10.5px] text-[#9B6D1B] font-medium">Dynamic precision fitting fields</p>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search categories by name, slug or description..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156] transition-all"
          />
        </div>

        <button
          onClick={resetToDefaults}
          title="Reset to default couture categories"
          className="text-xs text-[#4A0D3F] hover:text-[#720156] flex items-center gap-1.5 font-semibold cursor-pointer px-4 py-2.5 rounded-full bg-[#FAF3E6] hover:bg-[#F3E4C8] border border-[#E2BF71] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#720156]" />
          <span>Restore Default Master Categories</span>
        </button>
      </div>

      {/* Categories Cards Grid - Ultra-Premium Haute Couture Design */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredCategories.map((cat) => (
          <div
            key={cat._id}
            className="bg-white rounded-3xl border border-[#E8DCC8] shadow-[0_10px_35px_-8px_rgba(40,6,25,0.08)] hover:shadow-[0_15px_45px_-8px_rgba(40,6,25,0.12)] hover:border-[#E2BF71] transition-all flex flex-col justify-between overflow-hidden group"
          >
            {/* Card Header */}
            <div className="p-6 border-b border-[#E8DCC8]/70 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2B1726] to-[#450A2C] text-[#FCE8A8] border-2 border-[#E2BF71]/60 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                    <Scissors className="w-5 h-5 text-[#E2BF71]" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-base text-[#2B1726] leading-snug">
                      {cat.name}
                    </h3>
                    <span className="font-mono text-[10.5px] text-[#8A6020] bg-[#FAF0DD] px-2 py-0.5 rounded-md border border-[#E2BF71]/40">
                      {cat.slug}
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-serif font-bold uppercase tracking-wider ${
                    cat.isActive
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                      : 'bg-[#FAF3E6] text-[#5B4152] border border-[#E2BF71]/75'
                  }`}
                >
                  {cat.isActive ? 'Active' : 'Disabled'}
                </span>
              </div>

              {cat.description && (
                <p className="text-xs text-[#5B4152] line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
              )}

              {/* Price & Turnaround Pill */}
              <div className="flex items-center gap-3 pt-1 text-xs">
                <div className="flex items-center gap-1 font-serif font-bold text-[#2B1726]">
                  <IndianRupee className="w-3.5 h-3.5 text-[#8A6020]" />
                  <span>Base: {formatCurrency(cat.basePrice)}</span>
                </div>
                <div className="w-1 h-1 rounded-full bg-[#E2BF71]" />
                <div className="flex items-center gap-1 text-[#8A6020] font-medium">
                  <Calendar className="w-3.5 h-3.5 text-[#E2BF71]" />
                  <span>{cat.estimatedTurnaroundDays || 3} Days Turnaround</span>
                </div>
              </div>
            </div>

            {/* Measurement Fields Preview */}
            <div className="p-6 bg-gradient-to-b from-white to-[#FAF8F5] space-y-3 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-serif font-bold text-[#8A6020] flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#E2BF71]" />
                  <span>Configured Dynamic Template Fields</span>
                </span>
                <span className="text-[11px] font-mono text-[#5B4152] font-semibold bg-[#FAF0DD] px-2 py-0.5 rounded border border-[#E2BF71]/30">
                  {cat.fields?.length || 0} fields
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(cat.fields || []).slice(0, 6).map((f) => (
                  <span
                    key={f.key}
                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-medium bg-[#FAF0DD]/80 text-[#2B1726] border border-[#E2BF71]/40 truncate max-w-[160px]"
                    title={`${f.label} (${f.hint || ''})`}
                  >
                    {f.label}
                  </span>
                ))}
                {(cat.fields?.length || 0) > 6 && (
                  <span className="px-2.5 py-1 rounded-lg text-[10.5px] font-serif font-bold bg-[#FAF0DD] text-[#8A6020] border border-[#E2BF71]/50">
                    +{cat.fields.length - 6} more
                  </span>
                )}
              </div>
            </div>

            {/* Card Actions Footer */}
            <div className="p-4 bg-[#FAF8F5] border-t border-[#E8DCC8] flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Link
                  href={`/stitching/measurements?category=${cat.slug}`}
                  className="text-xs font-serif font-bold text-[#8A6020] hover:text-[#2B1726] underline"
                >
                  Measurements
                </Link>
                <span className="text-[#E2BF71]">•</span>
                <Link
                  href={`/stitching/dispatch?category=${cat.slug}`}
                  className="text-xs font-serif font-bold text-[#8A6020] hover:text-[#2B1726] underline"
                >
                  Dispatch List
                </Link>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openEditModal(cat)}
                  className="p-2 rounded-xl text-[#8A6020] hover:text-[#2B1726] hover:bg-[#FFE59E]/50 transition-colors"
                  title="Edit category"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteConfirmId(cat._id)}
                  className="p-2 rounded-xl text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredCategories.length === 0 && (
        <div className="text-center py-20 bg-white rounded-3xl border border-[#E8DCC8] p-8 space-y-3">
          <div className="w-16 h-16 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/50 flex items-center justify-center mx-auto text-[#E2BF71]">
            <Scissors className="w-8 h-8 opacity-80" />
          </div>
          <h3 className="font-serif font-bold text-lg text-[#2B1726]">No categories found</h3>
          <p className="text-xs text-[#5B4152] max-w-sm mx-auto leading-relaxed">
            No tailoring category matched &ldquo;{searchQuery}&rdquo;. Create a new category or reset to defaults.
          </p>
          <div className="pt-2">
            <button
              onClick={openCreateModal}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#FFF6D6] via-[#FFE59E] to-[#E2BF71] text-[#2B1726] text-xs font-serif font-black uppercase tracking-wider shadow-md hover:scale-105 transition-all"
            >
              + Create Category
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">Delete Category?</h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Are you sure you want to remove this stitching category from the master list? Associated measurements and dispatch records will remain intact.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6]"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-2xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-serif font-bold uppercase tracking-widest text-[#FCE8A8]">
                  Stitching Master Database
                </span>
                <h2 className="text-xl font-serif font-bold text-white">
                  {editingCategory ? `Edit: ${editingCategory.name}` : 'New Stitching Category'}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-[#FCE8A8]/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-serif font-bold text-[#2B1726] mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Saree Blouse Stitching"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-serif font-bold text-[#2B1726] mb-1">
                    Category Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="e.g. saree-blouse-stitching"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-mono text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-serif font-bold text-[#2B1726] mb-1">
                  Description / Service Scope
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail the garment, lining materials, and tailoring finishing..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-serif font-bold text-[#2B1726] mb-1">
                    Base Stitching Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={basePrice}
                    onChange={(e) => setBasePrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-serif font-bold text-[#2B1726] mb-1">
                    Est. Turnaround (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={turnaround}
                    onChange={(e) => setTurnaround(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer font-serif font-bold text-[#2B1726]">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 rounded text-[#8A6020] focus:ring-[#E2BF71]"
                    />
                    <span>Category Active</span>
                  </label>
                </div>
              </div>

              {/* Dynamic Measurement Template Fields */}
              <div className="pt-3 border-t border-[#E8DCC8] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif font-bold text-sm text-[#2B1726]">
                      Measurement Fields Template
                    </h4>
                    <p className="text-[11px] text-[#5B4152]">
                      These specific body measurement inputs will appear when taking measurements for this category.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddField}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF0DD] border border-[#E2BF71] text-xs font-serif font-bold text-[#8A6020] hover:bg-[#FFE59E] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Field</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {fields.map((f, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-[#FAF8F5] p-2.5 rounded-2xl border border-[#E8DCC8]"
                    >
                      <input
                        type="text"
                        value={f.label}
                        onChange={(e) => handleUpdateField(idx, 'label', e.target.value)}
                        placeholder="Field Label (e.g. Bust Size)"
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#E8DCC8] text-xs font-bold text-[#2B1726]"
                      />
                      <input
                        type="text"
                        value={f.placeholder || ''}
                        onChange={(e) => handleUpdateField(idx, 'placeholder', e.target.value)}
                        placeholder="Placeholder (e.g. 36)"
                        className="w-32 px-3 py-1.5 rounded-xl bg-white border border-[#E8DCC8] text-xs text-[#5B4152]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveField(idx)}
                        className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Remove field"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-[#E8DCC8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#FFF6D6] via-[#FFE59E] to-[#E2BF71] text-[#2B1726] text-xs font-serif font-black uppercase tracking-wider shadow-md hover:scale-[1.02] cursor-pointer"
                >
                  {editingCategory ? 'Update Category' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
