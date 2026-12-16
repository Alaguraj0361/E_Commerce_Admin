'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Image from 'next/image';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  ExternalLink,
  Layers,
  Check,
  X,
  AlertCircle,
  Sparkles,
  Image as ImageIcon,
  Tag,
  IndianRupee,
  Package,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/utils';
import { Product, Category, ProductVariant, ProductImage } from '../../types';
import { toast } from 'sonner';
import { MultiImageUpload } from '@/components/ui/ImageUpload';
import { PremiumLoader } from '@/components/ui/PremiumLoader';
import { AdminPageBanner } from '@/components/layout/AdminPageBanner';

const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form State
  const initialFormState = {
    name: '',
    slug: '',
    description: '',
    shortDescription: '',
    category: '',
    price: 0,
    compareAtPrice: 0,
    costPrice: 0,
    sku: '',
    stock: 10,
    lowStockThreshold: 3,
    images: [] as ProductImage[],
    variants: [] as ProductVariant[],
    tags: [] as string[],
    featured: false,
    bestSeller: false,
    newArrival: false,
    hasBespokeTailoring: false,
    isActive: true,
  };

  const [formData, setFormData] = useState(initialFormState);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Variant Builder Temporary State
  const [variantSize, setVariantSize] = useState('');
  const [variantColor, setVariantColor] = useState('');
  const [variantColorHex, setVariantColorHex] = useState('#18181b');
  const [variantSku, setVariantSku] = useState('');
  const [variantPrice, setVariantPrice] = useState(0);
  const [variantStock, setVariantStock] = useState(10);
  const [editingVariantIndex, setEditingVariantIndex] = useState<number | null>(null);

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories?all=true');
      if (res.data?.success) {
        setCategories(res.data.data);
      }
    } catch (error) {
      console.error('Failed to load categories', error);
    }
  };

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/products?limit=100&isActive=all');
      if (res.data?.success) {
        setProducts(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load products');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, []);

  const resetVariantInputs = () => {
    setVariantSize('');
    setVariantColor('');
    setVariantColorHex('#18181b');
    setVariantSku('');
    setVariantPrice(0);
    setVariantStock(10);
    setEditingVariantIndex(null);
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setIsSlugManuallyEdited(false);
    resetVariantInputs();
    setFormData({
      ...initialFormState,
      category: categories[0]?._id || '',
      images: [],
    });
    setTagsInput('luxury, modern, bestseller');
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setIsSlugManuallyEdited(true);
    resetVariantInputs();
    const catId =
      product.category && typeof product.category === 'object'
        ? product.category._id
        : product.category;
    setFormData({
      name: product.name || '',
      slug: product.slug || slugify(product.name || ''),
      description: product.description || '',
      shortDescription: product.shortDescription || '',
      category: catId || categories[0]?._id || '',
      price: product.price,
      compareAtPrice: product.compareAtPrice || 0,
      costPrice: product.costPrice || 0,
      sku: product.sku,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold || 3,
      images: product.images || [],
      variants: product.variants || [],
      tags: product.tags || [],
      featured: product.featured || false,
      bestSeller: product.bestSeller || false,
      newArrival: product.newArrival || false,
      hasBespokeTailoring: product.hasBespokeTailoring || false,
      isActive: product.isActive,
    });
    setTagsInput((product.tags || []).join(', '));
    setIsModalOpen(true);
  };

  // Image helpers
  const handleAddImage = () => {
    if (!newImageUrl.trim()) return;
    const isFirst = formData.images.length === 0;
    setFormData((prev) => ({
      ...prev,
      images: [...prev.images, { url: newImageUrl.trim(), alt: prev.name, isMain: isFirst }],
    }));
    setNewImageUrl('');
  };

  const handleRemoveImage = (index: number) => {
    setFormData((prev) => {
      const updated = prev.images.filter((_, i) => i !== index);
      if (updated.length > 0 && !updated.some((img) => img.isMain)) {
        updated[0].isMain = true;
      }
      return { ...prev, images: updated };
    });
  };

  const handleSetPrimaryImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({
        ...img,
        isMain: i === index,
      })),
    }));
  };

  // Variant Helpers
  const handleStartEditVariant = (index: number) => {
    const v = formData.variants[index];
    if (!v) return;
    setEditingVariantIndex(index);
    setVariantSize(v.attributes?.size || '');
    setVariantColor(v.attributes?.color || '');
    setVariantColorHex(v.attributes?.colorHex || '#18181b');
    setVariantSku(v.sku || '');
    setVariantPrice(v.price || formData.price || 0);
    setVariantStock(v.stock ?? 10);

    // Smooth scroll to variant builder
    const section = document.getElementById('variant-builder-section');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleCancelVariantEdit = () => {
    resetVariantInputs();
  };

  const handleSaveVariantEdit = () => {
    if (editingVariantIndex === null) return;
    const existing = formData.variants[editingVariantIndex];
    if (!existing) return;

    if (!variantColor.trim() && !variantSize.trim()) {
      toast.error('Please enter a color name or size for this variant');
      return;
    }

    const defaultSku = `${formData.sku || 'SKU'}-${variantSize.trim() || 'STD'}-${(variantColor.trim() || 'COL').slice(0, 3).toUpperCase()}`;
    const sku = variantSku.trim() || existing.sku || defaultSku;

    const updatedVariant: ProductVariant = {
      ...existing,
      sku,
      price: variantPrice > 0 ? variantPrice : formData.price,
      stock: variantStock >= 0 ? variantStock : 0,
      attributes: {
        ...existing.attributes,
        size: variantSize.trim(),
        color: variantColor.trim(),
        colorHex: variantColorHex,
      },
    };

    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === editingVariantIndex ? updatedVariant : v)),
    }));

    const label = [variantSize.trim(), variantColor.trim()].filter(Boolean).join(' / ');
    toast.success(`Variant ${label || `#${editingVariantIndex + 1}`} updated successfully`);
    resetVariantInputs();
  };

  const handleAddVariant = () => {
    if (!variantColor.trim() && !variantSize.trim()) {
      toast.error('Please enter a color name or size');
      return;
    }

    const sku =
      variantSku.trim() ||
      `${formData.sku || 'SKU'}-${variantSize.trim() || 'STD'}-${(variantColor.trim() || 'COL').slice(0, 3).toUpperCase()}`;

    const newVariant: ProductVariant = {
      sku,
      price: variantPrice > 0 ? variantPrice : formData.price,
      stock: variantStock >= 0 ? variantStock : 0,
      attributes: {
        size: variantSize.trim(),
        color: variantColor.trim(),
        colorHex: variantColorHex,
      },
    };

    setFormData((prev) => ({
      ...prev,
      variants: [...prev.variants, newVariant],
    }));

    resetVariantInputs();
    const label = [variantSize.trim(), variantColor.trim()].filter(Boolean).join(' / ');
    toast.success(`Variant ${label} added`);
  };

  const handleRemoveVariant = (index: number) => {
    if (editingVariantIndex === index) {
      resetVariantInputs();
    } else if (editingVariantIndex !== null && index < editingVariantIndex) {
      setEditingVariantIndex(editingVariantIndex - 1);
    }

    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
    toast.info('Variant removed');
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Product name is required');
      return;
    }
    if (!formData.category) {
      toast.error('Please assign a category');
      return;
    }
    if (formData.price <= 0) {
      toast.error('Price must be greater than 0');
      return;
    }

    const cleanSlug = (formData.slug.trim() || slugify(formData.name) || `prod-${Date.now().toString().slice(-6)}`).toLowerCase();

    setIsSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        ...formData,
        slug: cleanSlug,
        tags: parsedTags,
        sku: formData.sku.trim() || `EFF-${Date.now().toString().slice(-6)}`,
      };

      if (editingProduct) {
        const res = await api.put(`/products/${editingProduct._id}`, payload);
        if (res.data?.success) {
          toast.success('Product updated successfully');
          setIsModalOpen(false);
          fetchProducts();
        }
      } else {
        const res = await api.post('/products', payload);
        if (res.data?.success) {
          toast.success('Product created successfully');
          setIsModalOpen(false);
          fetchProducts();
        }
      }
    } catch (error: any) {
      console.error('Failed to save product:', error);
      const errorData = error.response?.data;
      let detailedMsg = '';
      if (errorData?.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
        detailedMsg = errorData.errors
          .map((errItem: any) => errItem.message || (errItem.field ? `${errItem.field}: ${errItem.message || 'invalid'}` : ''))
          .filter(Boolean)
          .join('\n');
      }
      const msg = detailedMsg || errorData?.message || error.customMessage || error.message || 'Error saving product';
      toast.error(msg, { duration: 6000 });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await api.delete(`/products/${id}`);
      if (res.data?.success) {
        toast.success('Product deleted successfully');
        setProducts((prev) => prev.filter((p) => p._id !== id));
        setDeleteConfirmId(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete product');
    }
  };

  // Filtered list
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.sku || '').toLowerCase().includes(searchQuery.toLowerCase());

      const catId = p.category && typeof p.category === 'object' ? p.category._id : p.category;
      const matchesCat = selectedCategory === 'all' || catId === selectedCategory;

      return matchesSearch && matchesCat;
    });
  }, [products, searchQuery, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <AdminPageBanner
        badge="Curated Storefront Inventory"
        title="Products"
        titleHighlight="Catalog"
        countBadge={`${products.length} Items`}
        subtitle="Create, edit, manage product inventory, visual galleries, and multi-SKU variants."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchProducts}
              className="p-2.5 rounded-xl border border-[#E2BF71]/65 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-colors backdrop-blur-sm"
              title="Refresh List"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={openCreateModal}
              className="royal-btn-shine flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] font-extrabold text-xs uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] active:scale-95"
            >
              <Plus className="w-4 h-4" /> Add New Product
            </button>
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] p-4 rounded-[22px] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, SKU, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#2B1726] text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[#720156] focus:ring-2 focus:ring-[#720156]/15 transition-all"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#4A0D3F] font-semibold text-xs rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#720156] transition-colors"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B1726] min-w-[760px]">
            <thead className="bg-gradient-to-r from-[#FAF3E6] via-[#FDF7EC] to-[#F6E8CC] text-[#5B2E48] font-bold border-b border-[#E2BF71]/60 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Item</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Pricing</th>
                <th className="py-3.5 px-4">Inventory</th>
                <th className="py-3.5 px-4">Variants</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEDDBB]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8">
                    <PremiumLoader
                      title="Loading Products Catalog..."
                      subtitle="Retrieving inventory items, pure silk sarees, sizes, pricing and gallery images..."
                      compact
                    />
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#6F4B62] font-serif">
                    No products found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const mainImg =
                    product.images?.find((img) => img.isMain)?.url ||
                    product.images?.[0]?.url ||
                    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400';
                  const catName =
                    product.category && typeof product.category === 'object'
                      ? product.category.name || 'Unassigned'
                      : categories.find((c) => c._id === product.category)?.name || 'Unassigned';

                  return (
                    <tr
                      key={product._id}
                      className="hover:bg-[#FFF9EE]/80 transition-colors group"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-[#FFFDF8] border border-[#DFBE76] relative overflow-hidden flex-shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={mainImg}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-bold text-[#4A0D3F] text-xs hover:text-[#720156] transition-colors line-clamp-1">
                              {product.name}
                            </p>
                            <span className="text-[10px] font-mono text-[#6F4B62]">
                              SKU: {product.sku}
                            </span>
                            <div className="flex gap-1.5 mt-0.5">
                              {product.featured && (
                                <span className="text-[9px] bg-[#FAF3E6] text-[#9B6D1B] border border-[#DFBE76] px-1.5 py-0.5 rounded-full font-semibold">
                                  Featured
                                </span>
                              )}
                              {product.bestSeller && (
                                <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-full font-semibold">
                                  Best Seller
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="bg-[#FAF3E6] border border-[#DFBE76] text-[#4A0D3F] px-2.5 py-1 rounded-full text-[11px] font-semibold">
                          {catName}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono font-semibold">
                        <div className="text-[#4A0D3F] text-xs font-bold">{formatCurrency(product.price)}</div>
                        {product.compareAtPrice != null && product.compareAtPrice > product.price ? (
                          <div className="text-[10px] text-[#6F4B62] line-through">
                            {formatCurrency(product.compareAtPrice)}
                          </div>
                        ) : null}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-2 h-2 rounded-full ${
                              product.stock === 0
                                ? 'bg-rose-500'
                                : product.stock <= 5
                                ? 'bg-amber-400 animate-pulse'
                                : 'bg-emerald-500'
                            }`}
                          />
                          <span
                            className={`font-mono text-xs font-semibold ${
                              product.stock === 0
                                ? 'text-rose-600'
                                : product.stock <= 5
                                ? 'text-amber-700'
                                : 'text-[#2B1726]'
                            }`}
                          >
                            {product.stock} units
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {product.variants && product.variants.length > 0 ? (
                          <span className="flex items-center gap-1.5 text-[#5B2E48] text-[11px]">
                            <Layers className="w-3.5 h-3.5 text-[#720156]" />
                            {product.variants.length} SKUs
                          </span>
                        ) : (
                          <span className="text-[#6F4B62] text-[11px]">Single SKU</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            product.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-[#FAF3E6] text-[#6F4B62] border border-[#DFBE76]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              product.isActive ? 'bg-emerald-500' : 'bg-[#C8942D]'
                            }`}
                          />
                          {product.isActive ? 'Active' : 'Draft'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={`${process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000'}/product/${product.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
                            title="Preview on Store"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={() => openEditModal(product)}
                            className="p-1.5 rounded-lg text-[#5B2E48] hover:text-[#720156] hover:bg-[#FAF3E6] transition-colors"
                            title="Edit Product"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(product._id)}
                            className="p-1.5 rounded-lg text-[#5B2E48] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] p-6 max-w-sm w-full space-y-4 shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)]">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <h3 className="font-serif font-bold text-[#4A0D3F] text-base">Delete Product?</h3>
            </div>
            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to permanently remove this product and all associated variants from
              the database? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteProduct(deleteConfirmId)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-md"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] max-w-4xl w-full overflow-hidden shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)] my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#3D0231] via-[#580142] to-[#3D0231] px-6 py-4 flex items-center justify-between border-b border-[#E2BF71]/70 text-white shrink-0">
              <div>
                <h2 className="text-lg font-bold text-white font-serif">
                  {editingProduct ? 'Edit Product Specifications' : 'Create New Product'}
                </h2>
                <p className="text-xs text-[#EFE1BD]">
                  Fill in product details, variants, inventory, and visual assets.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-[#FCE8A8] hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto">
              {/* Section 1: Core Details */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-[#720156] uppercase tracking-wider flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5" /> 1. Core Identification
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Kanchipuram Silk Zari Saree"
                      value={formData.name}
                      onChange={(e) => {
                        const newName = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          name: newName,
                          slug: isSlugManuallyEdited ? prev.slug : slugify(newName),
                        }));
                      }}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5 flex items-center justify-between">
                      <span>URL Slug *</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSlugManuallyEdited(false);
                          setFormData((prev) => ({ ...prev, slug: slugify(prev.name) }));
                        }}
                        className="text-[10px] text-[#720156] hover:underline flex items-center gap-1 font-normal cursor-pointer"
                        title="Sync slug with product name"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        Sync with name
                      </button>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. kanchipuram-silk-zari-saree"
                      value={formData.slug}
                      onChange={(e) => {
                        setIsSlugManuallyEdited(true);
                        setFormData((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                      }}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#720156] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Category *
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      required
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    >
                      <option value="">Select Category...</option>
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Base SKU
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NLM-SAREE-001"
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Short Tagline / Overview
                    </label>
                    <input
                      type="text"
                      placeholder="Brief one-liner summary"
                      value={formData.shortDescription}
                      onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Full Description
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Full product editorial story, materials, craft, care instructions..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl p-3 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156] leading-relaxed"
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Stock */}
              <div className="space-y-4 pt-4 border-t border-[#EEDDBB]/70">
                <h3 className="text-xs font-bold text-[#720156] uppercase tracking-wider flex items-center gap-2">
                  <IndianRupee className="w-3.5 h-3.5" /> 2. Pricing &amp; Base Inventory
                </h3>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Purchase Cost (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={formData.costPrice}
                      onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Selling Price (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Compare at Price (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.compareAtPrice}
                      onChange={(e) => setFormData({ ...formData, compareAtPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Base Stock (Units) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                      Low Stock Alert
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={formData.lowStockThreshold}
                      onChange={(e) => setFormData({ ...formData, lowStockThreshold: parseInt(e.target.value, 10) || 3 })}
                      className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Gallery Management */}
              <div className="pt-4 border-t border-[#EEDDBB]/70">
                <MultiImageUpload
                  images={formData.images}
                  onChange={(images) => setFormData((prev) => ({ ...prev, images }))}
                  productName={formData.name || 'Product'}
                  label="3. Visual Gallery & Product Media"
                  maxImages={12}
                />
              </div>

              {/* Section 4: Variant Builder */}
              <div id="variant-builder-section" className="space-y-4 pt-4 border-t border-[#EEDDBB]/70">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#720156] uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5" /> 4. Multi-SKU Variant Builder
                  </h3>
                  {editingVariantIndex !== null && (
                    <span className="text-[11px] font-semibold text-[#720156] bg-[#FAF3E6] border border-[#E2BF71] px-2.5 py-0.5 rounded-full flex items-center gap-1.5 animate-pulse">
                      <Edit2 className="w-2.5 h-2.5" /> Editing Variant #{editingVariantIndex + 1}
                    </span>
                  )}
                </div>

                {/* Inline adder & editor */}
                <div
                  className={`p-4 rounded-xl space-y-3 transition-all ${
                    editingVariantIndex !== null
                      ? 'bg-[#FAF3E6] border-2 border-[#720156] shadow-sm'
                      : 'bg-[#FAF3E6]/65 border border-[#DFBE76]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-[#4A0D3F] font-semibold flex items-center gap-2">
                      {editingVariantIndex !== null ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-[#720156]" />
                          <span>
                            Editing Variant #{editingVariantIndex + 1}:{' '}
                            <span className="text-[#4A0D3F] font-bold">
                              {formData.variants[editingVariantIndex]?.attributes?.color ||
                                formData.variants[editingVariantIndex]?.attributes?.size ||
                                'Variant'}
                            </span>
                          </span>
                        </>
                      ) : (
                        <span>Add Size, Color &amp; Stock Variant:</span>
                      )}
                    </p>

                    {editingVariantIndex !== null && (
                      <button
                        type="button"
                        onClick={handleCancelVariantEdit}
                        className="text-[11px] text-[#6F4B62] hover:text-[#4A0D3F] font-medium flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Cancel Editing
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <div>
                      <label className="text-[10px] text-[#5B2E48] block mb-1">Size (optional)</label>
                      <input
                        type="text"
                        placeholder="S, M, L, Free Size..."
                        value={variantSize}
                        onChange={(e) => setVariantSize(e.target.value)}
                        className="w-full bg-white border border-[#DFBE76] text-xs text-[#2B1726] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#5B2E48] block mb-1">Color Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Peacock Green"
                        value={variantColor}
                        onChange={(e) => setVariantColor(e.target.value)}
                        className="w-full bg-white border border-[#DFBE76] text-xs text-[#2B1726] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#5B2E48] block mb-1">Color Swatch</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={variantColorHex}
                          onChange={(e) => setVariantColorHex(e.target.value)}
                          className="w-8 h-8 bg-white border border-[#DFBE76] rounded-lg cursor-pointer p-0.5 flex-shrink-0"
                          title="Pick Color"
                        />
                        <span className="text-[10px] font-mono text-[#5B2E48] uppercase truncate">
                          {variantColorHex}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-[#5B2E48] block mb-1">Price (₹)</label>
                      <input
                        type="number"
                        placeholder={`0 = ₹${formData.price || 0}`}
                        value={variantPrice || ''}
                        onChange={(e) => setVariantPrice(parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-[#DFBE76] text-xs font-mono text-[#2B1726] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#5B2E48] block mb-1">Stock (Units)</label>
                      <input
                        type="number"
                        min="0"
                        value={variantStock}
                        onChange={(e) => setVariantStock(parseInt(e.target.value, 10) || 0)}
                        className="w-full bg-white border border-[#DFBE76] text-xs font-mono text-[#2B1726] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div className="flex items-end gap-1.5">
                      {editingVariantIndex !== null ? (
                        <>
                          <button
                            type="button"
                            onClick={handleSaveVariantEdit}
                            className="flex-1 bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] font-bold text-xs py-2 rounded-lg transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                            title="Save changes to this variant"
                          >
                            <Check className="w-3.5 h-3.5" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelVariantEdit}
                            className="px-2.5 py-2 bg-white border border-[#DFBE76] hover:bg-[#FAF3E6] text-[#5B2E48] text-xs rounded-lg transition-colors cursor-pointer"
                            title="Cancel editing"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleAddVariant}
                          className="w-full bg-gradient-to-r from-[#580142] to-[#3D0231] text-[#FCE8A8] border border-[#E2BF71] hover:brightness-110 font-bold text-xs py-2 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Variant
                        </button>
                      )}
                    </div>
                  </div>

                  {(editingVariantIndex !== null || variantSku) && (
                    <div className="pt-2 border-t border-[#DFBE76]/60 flex items-center gap-3">
                      <label className="text-[10px] font-semibold text-[#5B2E48] whitespace-nowrap">
                        Variant SKU:
                      </label>
                      <input
                        type="text"
                        placeholder="Leave blank to auto-generate SKU"
                        value={variantSku}
                        onChange={(e) => setVariantSku(e.target.value)}
                        className="bg-white border border-[#DFBE76] text-xs font-mono text-[#2B1726] rounded-lg px-2.5 py-1 w-full max-w-sm focus:outline-none focus:border-[#720156]"
                      />
                      <span className="text-[10px] text-[#6F4B62]">
                        (Auto-generated if blank)
                      </span>
                    </div>
                  )}
                </div>

                {formData.variants.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-[#4A0D3F]">
                        Active Variants ({formData.variants.length}):
                      </p>
                      <span className="text-[10px] text-[#6F4B62]">
                        Click the edit icon on any variant to modify its attributes
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {formData.variants.map((v, i) => {
                        const isEditing = editingVariantIndex === i;
                        const size = v.attributes?.size?.trim();
                        const color = v.attributes?.color?.trim();
                        const label = size && color ? `${size} / ${color}` : color || size || `Variant #${i + 1}`;

                        return (
                          <div
                            key={i}
                            className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                              isEditing
                                ? 'bg-[#FAF3E6] border-[#720156] shadow-md ring-2 ring-[#E2BF71]/40'
                                : 'bg-white border-[#DFBE76] hover:border-[#720156]/60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-5 h-5 rounded-full border border-black/15 shadow-sm flex-shrink-0"
                                style={{ backgroundColor: v.attributes?.colorHex || '#888' }}
                                title={v.attributes?.colorHex || color || 'Color'}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-xs text-[#4A0D3F] truncate">
                                    {label}
                                  </span>
                                  {isEditing && (
                                    <span className="text-[9px] font-bold bg-[#720156] text-[#FCE8A8] px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                                      Editing
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-[#6F4B62] mt-0.5">
                                  <span className="font-mono text-[#720156] font-semibold">
                                    {formatCurrency(v.price || formData.price)}
                                  </span>
                                  <span>•</span>
                                  <span className={v.stock <= 3 ? 'text-amber-700 font-semibold' : ''}>
                                    {v.stock} in stock
                                  </span>
                                </div>
                                {v.sku && (
                                  <p className="text-[9px] font-mono text-[#6F4B62] truncate max-w-[150px] mt-0.5">
                                    {v.sku}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditVariant(i)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  isEditing
                                    ? 'bg-[#720156] text-[#FCE8A8] shadow-sm'
                                    : 'text-[#5B2E48] hover:text-[#720156] hover:bg-[#FAF3E6]'
                                }`}
                                title="Edit Variant"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveVariant(i)}
                                className="p-1.5 rounded-lg text-[#5B2E48] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete Variant"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 5: Flags & Tags */}
              <div className="space-y-4 pt-4 border-t border-[#EEDDBB]/70">
                <h3 className="text-xs font-bold text-[#720156] uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" /> 5. Discovery Badges &amp; Tags
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <label className="flex items-center gap-2.5 bg-white border border-[#DFBE76] p-3 rounded-xl cursor-pointer hover:border-[#720156] transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded accent-[#720156] w-4 h-4"
                    />
                    <span className="text-xs font-semibold text-[#4A0D3F]">Live in Catalog</span>
                  </label>

                  <label className="flex items-center gap-2.5 bg-white border border-[#DFBE76] p-3 rounded-xl cursor-pointer hover:border-[#720156] transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.featured}
                      onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                      className="rounded accent-[#720156] w-4 h-4"
                    />
                    <span className="text-xs font-semibold text-[#4A0D3F]">Featured Home</span>
                  </label>

                  <label className="flex items-center gap-2.5 bg-white border border-[#DFBE76] p-3 rounded-xl cursor-pointer hover:border-[#720156] transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.bestSeller}
                      onChange={(e) => setFormData({ ...formData, bestSeller: e.target.checked })}
                      className="rounded accent-[#720156] w-4 h-4"
                    />
                    <span className="text-xs font-semibold text-[#4A0D3F]">Best Seller</span>
                  </label>

                  <label className="flex items-center gap-2.5 bg-white border border-[#DFBE76] p-3 rounded-xl cursor-pointer hover:border-[#720156] transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.newArrival}
                      onChange={(e) => setFormData({ ...formData, newArrival: e.target.checked })}
                      className="rounded accent-[#720156] w-4 h-4"
                    />
                    <span className="text-xs font-semibold text-[#4A0D3F]">New Arrival</span>
                  </label>

                  <label className="flex items-center gap-2.5 bg-white border border-[#DFBE76] p-3 rounded-xl cursor-pointer hover:border-[#720156] transition-colors col-span-2 sm:col-span-1">
                    <input
                      type="checkbox"
                      checked={formData.hasBespokeTailoring}
                      onChange={(e) => setFormData({ ...formData, hasBespokeTailoring: e.target.checked })}
                      className="rounded accent-[#720156] w-4 h-4"
                    />
                    <div>
                      <span className="text-xs font-semibold text-[#4A0D3F] block">Bespoke Tailoring</span>
                      <span className="text-[10px] text-[#6F4B62] block">Enable custom stitching</span>
                    </div>
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4A0D3F] mb-1.5">
                    Search Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="kanchipuram, silk, gold, bridal, luxury"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full bg-white border border-[#DFBE76]/85 rounded-xl px-3.5 py-2.5 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#EEDDBB]/70">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="royal-btn-shine px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#580344] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71] font-bold text-xs tracking-wide transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving to Database...' : editingProduct ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
