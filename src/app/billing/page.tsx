'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Receipt,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  ShoppingBag,
  Scissors,
  Sparkles,
  IndianRupee,
  CreditCard,
  Smartphone,
  Banknote,
  Split,
  CheckCircle2,
  X,
  History,
  User,
  Phone,
  Ban,
  Eye,
  Loader2,
  FileText,
  Layers,
  Truck,
  PencilLine,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatCurrency, sanitizeFileName } from '../../lib/utils';
import { downloadThermalReceiptPng } from '../../lib/thermalReceiptPng';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { useStitchingStore } from '../../store/stitchingStore';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';
import {
  BillDiscountType,
  BillInvoice,
  BillItem,
  BillPaymentMethod,
  BillingSummary,
  Product,
  ProductVariant,
  SareePurchaseRecord,
  StitchingDispatchOrder,
} from '../../types';

const formatVariantLabel = (v: ProductVariant): string => {
  const attrs = v.attributes || {};
  const parts: string[] = [];
  if (attrs.size) parts.push(`Size: ${attrs.size}`);
  if (attrs.color) parts.push(`Color: ${attrs.color}`);
  if (attrs.material) parts.push(attrs.material);
  for (const [k, val] of Object.entries(attrs)) {
    if (!val || k === 'size' || k === 'color' || k === 'material' || k === 'colorHex') continue;
    parts.push(`${k}: ${val}`);
  }
  return parts.length > 0 ? parts.join(' • ') : v.sku;
};

const getProductAttributeOptions = (prod: Product): Array<[string, string[]]> => {
  if (!prod.attributes || typeof prod.attributes !== 'object') return [];
  return Object.entries(prod.attributes).filter(
    ([key, vals]) => key !== 'colorHex' && Array.isArray(vals) && vals.length > 0
  );
};

export default function BillingPOSPage() {
  const { user } = useAdminAuthStore();
  const {
    categories: stitchingCategories,
    dispatchOrders,
    fetchCategories: fetchStitchingCategories,
    fetchDispatchOrders,
    addCategory: addStitchingCategory,
    deleteCategory: deleteStitchingCategory,
    deleteDispatchOrder,
  } = useStitchingStore();

  const canVoidInvoices = user?.role === 'admin' || user?.role === 'manager';

  // Active Page View Tab
  const [activeTab, setActiveTab] = useState<'pos' | 'history'>('pos');
  const [pickerTab, setPickerTab] = useState<'products' | 'stitching' | 'dispatched' | 'custom'>('products');

  // Data States
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [resellerPurchases, setResellerPurchases] = useState<SareePurchaseRecord[]>([]);
  const [isLoadingResellerPurchases, setIsLoadingResellerPurchases] = useState(false);
  const [invoices, setInvoices] = useState<BillInvoice[]>([]);
  const [summary, setSummary] = useState<BillingSummary>({
    todayTotal: 0,
    todayCount: 0,
    cashTotal: 0,
    upiCardTotal: 0,
    allTimeTotal: 0,
    totalInvoices: 0,
  });
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true);

  // Picker Search & Custom Item Inputs
  const [productSearch, setProductSearch] = useState('');
  const [stitchingSearch, setStitchingSearch] = useState('');
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceRate, setNewServiceRate] = useState<string>('');
  const [isSavingService, setIsSavingService] = useState(false);
  const [customWalkInRows, setCustomWalkInRows] = useState<
    Array<{
      id: string;
      resellerKey: string;
      resellerPurchaseId?: string;
      resellerItemIndex?: number;
      resellerMaxQty?: number;
      resellerCost?: number;
      resellerMeta?: string;
      name: string;
      quantity: number;
      unitPrice: string;
    }>
  >([{ id: 'walkin-1', resellerKey: '', name: '', quantity: 1, unitPrice: '' }]);

  // Active Bill State
  const [cartItems, setCartItems] = useState<BillItem[]>([]);
  const [quickExtraItems, setQuickExtraItems] = useState<
    Array<{ id: string; name: string; price: string }>
  >([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [billNotes, setBillNotes] = useState('');
  const [discountType, setDiscountType] = useState<BillDiscountType>('flat');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [taxRate, setTaxRate] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [linkedStitchingOrder, setLinkedStitchingOrder] = useState<{
    id: string;
    orderNumber: string;
  } | null>(null);
  const [dispatchedSearch, setDispatchedSearch] = useState('');
  const [editingInvoice, setEditingInvoice] = useState<BillInvoice | null>(null);
  const [billPaymentStatus, setBillPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [paymentMethod, setPaymentMethod] = useState<BillPaymentMethod>('Cash');
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [isSubmittingBill, setIsSubmittingBill] = useState(false);

  // Invoice History Filters
  const [historyTypeTab, setHistoryTypeTab] = useState<'products' | 'stitching' | 'all'>('products');
  const [historySearch, setHistorySearch] = useState('');
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState<'all' | BillPaymentMethod>('all');

  // Printable Invoice Modal State
  const [activeInvoice, setActiveInvoice] = useState<BillInvoice | null>(null);
  const [printFormat, setPrintFormat] = useState<'a4' | 'thermal'>('a4');
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);

  const handleDownloadActiveThermalPng = async () => {
    if (!activeInvoice) return;
    setIsDownloadingPng(true);
    try {
      await downloadThermalReceiptPng(activeInvoice);
      toast.success(`Downloaded 80mm PNG (${activeInvoice.invoiceNumber})`);
    } catch {
      toast.error('Could not generate 80mm PNG receipt');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  useEffect(() => {
    if (!activeInvoice) return;
    const prevTitle = document.title;
    document.title = sanitizeFileName(
      activeInvoice.customerName,
      activeInvoice.invoiceNumber
    );
    return () => {
      document.title = prevTitle;
    };
  }, [activeInvoice]);

  // Delete Invoice Modal State
  const [deleteInvoiceTarget, setDeleteInvoiceTarget] = useState<BillInvoice | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);

  // Product Variant Picker Modal State
  const [variantModalProduct, setVariantModalProduct] = useState<Product | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);
  const [selectedAttrValues, setSelectedAttrValues] = useState<Record<string, string>>({});
  const [variantQty, setVariantQty] = useState<number>(1);

  const fetchProducts = useCallback(async () => {
    try {
      setIsLoadingProducts(true);
      const res = await api.get('/products?limit=100');
      if (res.data?.success) {
        const list = Array.isArray(res.data.data)
          ? res.data.data
          : res.data.data?.products || [];
        setProducts(list);
      }
    } catch {
      toast.error('Failed to load boutique products');
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const fetchInvoices = useCallback(async () => {
    try {
      setIsLoadingInvoices(true);
      const res = await api.get('/billing/invoices');
      if (res.data?.success && res.data.data) {
        setInvoices(res.data.data.invoices || []);
        if (res.data.data.summary) {
          setSummary(res.data.data.summary);
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load billing history');
    } finally {
      setIsLoadingInvoices(false);
    }
  }, []);

  const fetchResellerPurchases = useCallback(async () => {
    try {
      setIsLoadingResellerPurchases(true);
      const res = await api.get('/expenses/saree-purchases?purchaseType=Reseller');
      if (res.data?.success && res.data.data?.purchases) {
        const onlyReseller = (res.data.data.purchases as SareePurchaseRecord[]).filter(
          (p) => p.purchaseType === 'Reseller'
        );
        setResellerPurchases(onlyReseller);
      }
    } catch {
      // Non-blocking: manual walk-in entry remains fully usable
    } finally {
      setIsLoadingResellerPurchases(false);
    }
  }, []);

  const resellerProductOptions = useMemo(() => {
    const inCartByResellerKey = new Map<string, number>();
    for (const ci of cartItems) {
      if (ci.resellerPurchaseId && ci.resellerItemIndex !== undefined) {
        const k = `${ci.resellerPurchaseId}::${ci.resellerItemIndex}`;
        inCartByResellerKey.set(k, (inCartByResellerKey.get(k) || 0) + ci.quantity);
      }
    }

    const list: Array<{
      key: string;
      purchaseId: string;
      itemIndex: number;
      sareeName: string;
      unitPrice: number;
      quantity: number;
      soldQuantity: number;
      availableStock: number;
      dealerName: string;
      purchaseDate: string;
    }> = [];
    for (const rec of resellerPurchases) {
      (rec.items || []).forEach((it, itemIdx) => {
        if (!it.sareeName?.trim()) return;
        const key = `${rec._id}::${itemIdx}`;
        const totalQty = Math.max(0, Number(it.quantity) || 0);
        const soldQty = Math.max(0, Number(it.soldQuantity) || 0);
        const inCartQty = inCartByResellerKey.get(key) || 0;
        const availableStock = Math.max(0, totalQty - soldQty - inCartQty);
        if (availableStock <= 0) return;

        list.push({
          key,
          purchaseId: rec._id,
          itemIndex: itemIdx,
          sareeName: it.sareeName.trim(),
          unitPrice: Number(it.unitPrice) || 0,
          quantity: totalQty,
          soldQuantity: soldQty,
          availableStock,
          dealerName: rec.dealerName,
          purchaseDate: rec.purchaseDate,
        });
      });
    }
    return list;
  }, [resellerPurchases, cartItems]);

  useEffect(() => {
    fetchProducts();
    fetchInvoices();
    fetchStitchingCategories();
    fetchDispatchOrders();
    fetchResellerPurchases();
  }, [fetchProducts, fetchInvoices, fetchStitchingCategories, fetchDispatchOrders, fetchResellerPurchases]);

  // Dispatched stitching orders ready for POS billing (unbilled)
  const dispatchedStitchingOrders = useMemo(() => {
    const q = dispatchedSearch.trim().toLowerCase();
    return dispatchOrders
      .filter((o) => (o.status === 'Dispatched' || o.status === 'Delivered') && !o.posInvoiceNumber)
      .filter((o) => {
        if (!q) return true;
        return (
          o.stitchingOrderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q) ||
          o.categoryName.toLowerCase().includes(q)
        );
      });
  }, [dispatchOrders, dispatchedSearch]);

  const handleLoadDispatchedOrder = (order: StitchingDispatchOrder) => {
    const garmentBillItems: BillItem[] =
      order.garments && order.garments.length > 0
        ? order.garments.map((g) => {
            const qty = Math.max(1, Number(g.quantity) || 1);
            const unitPrice = Math.max(0, Number(g.unitPrice) || 0);
            return {
              itemType: 'stitching',
              name: `${g.categoryName} (${order.stitchingOrderNumber})`,
              quantity: qty,
              unitPrice,
              lineTotal: Math.round(qty * unitPrice * 100) / 100,
            };
          })
        : [
            {
              itemType: 'stitching',
              name: `${order.categoryName} (${order.stitchingOrderNumber})`,
              quantity: 1,
              unitPrice: Math.max(0, Number(order.stitchingCharge) || 0),
              lineTotal: Math.max(0, Number(order.stitchingCharge) || 0),
            },
          ];

    setCartItems(garmentBillItems);
    setCustomerName(order.customerName || '');
    setCustomerPhone(order.customerPhone || '');
    setLinkedStitchingOrder({
      id: order._id,
      orderNumber: order.stitchingOrderNumber,
    });
    setAdvancePaid(Math.max(0, Number(order.advancePaid) || 0));
    const partialNote = order.splitToOrderNumber
      ? `Partial delivery (Part 1). Remaining in ${order.splitToOrderNumber}.`
      : order.splitFromOrderNumber
        ? `Partial delivery (Part 2 of ${order.splitFromOrderNumber}).`
        : '';
    if (partialNote || order.additionalInformation) {
      setBillNotes(
        [partialNote, order.additionalInformation || ''].filter(Boolean).join(' ').slice(0, 160)
      );
    }
    toast.success(
      `Loaded ${order.stitchingOrderNumber} (${garmentBillItems.length} item${
        garmentBillItems.length > 1 ? 's' : ''
      }) with ₹${Number(order.advancePaid) || 0} advance deducted`
    );
  };

  // Filtered Product Picker
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        Boolean(p.variants?.some((v) => v.sku?.toLowerCase().includes(q)))
    );
  }, [products, productSearch]);

  // Dynamic Stitching POS Choices exclusively from live database categories
  const stitchingChoices = useMemo(() => {
    const q = stitchingSearch.trim().toLowerCase();
    return stitchingCategories
      .filter((c) => c.isActive)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q))
      .map((c) => ({
        id: c._id,
        name: c.name,
        price: Math.max(0, Number(c.basePrice) || 0),
      }));
  }, [stitchingCategories, stitchingSearch]);

  const handleQuickAddStitchingService = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newServiceName.trim();
    if (!cleanName) {
      toast.error('Please enter a stitching service name');
      return;
    }

    const baseSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slugExists = stitchingCategories.some((c) => c.slug === baseSlug);
    const uniqueSlug = slugExists
      ? `${baseSlug || 'service'}-${Date.now().toString().slice(-4)}`
      : baseSlug || `service-${Date.now()}`;
    const rate = Math.max(0, Number(newServiceRate) || 0);

    try {
      setIsSavingService(true);
      await addStitchingCategory({
        name: cleanName,
        slug: uniqueSlug,
        description: '',
        basePrice: rate,
        estimatedTurnaroundDays: 3,
        isActive: true,
        fields: [],
      });
      await fetchStitchingCategories();
      setNewServiceName('');
      setNewServiceRate('');
      setIsAddServiceOpen(false);
      toast.success(`"${cleanName}" added to POS Stitching Services`);
    } catch {
      toast.error('Failed to add stitching service');
    } finally {
      setIsSavingService(false);
    }
  };

  const handleRemoveDynamicService = async (id: string, name: string) => {
    try {
      await deleteStitchingCategory(id);
      toast.success(`Removed "${name}" from POS Stitching Services`);
    } catch {
      toast.error('Failed to remove stitching service');
    }
  };

  // Add Product (or Specific Variant) to Active Bill
  const addProductToBill = (
    prod: Product,
    variant?: ProductVariant,
    customVariantLabel?: string,
    qtyToAdd = 1
  ) => {
    const effectiveStock = variant ? variant.stock : prod.stock;
    const effectivePrice = variant?.price ?? prod.price;
    const effectiveSku = variant?.sku || prod.sku;
    const resolvedVariantLabel =
      customVariantLabel || (variant ? formatVariantLabel(variant) : '');
    const resolvedVariantSku = variant?.sku || '';

    if (effectiveStock <= 0) {
      toast.error(
        `${prod.name}${resolvedVariantLabel ? ` (${resolvedVariantLabel})` : ''} is currently out of stock.`
      );
      return;
    }

    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) =>
          it.itemType === 'product' &&
          it.productId === prod._id &&
          (variant?._id
            ? it.variantId === variant._id
            : (it.variantSku || '') === resolvedVariantSku &&
              (it.variantLabel || '') === resolvedVariantLabel)
      );

      if (existingIdx >= 0) {
        const next = [...prev];
        const curr = next[existingIdx];
        const targetQty = curr.quantity + qtyToAdd;
        if (targetQty > effectiveStock) {
          toast.error(
            `Only ${effectiveStock} units left in stock for ${prod.name}${
              resolvedVariantLabel ? ` (${resolvedVariantLabel})` : ''
            }`
          );
          return prev;
        }
        next[existingIdx] = {
          ...curr,
          quantity: targetQty,
          lineTotal: Math.round(targetQty * curr.unitPrice * 100) / 100,
        };
        return next;
      }

      const safeInitialQty = Math.min(qtyToAdd, effectiveStock);
      return [
        ...prev,
        {
          itemType: 'product',
          productId: prod._id,
          sku: effectiveSku,
          variantId: variant?._id,
          variantSku: resolvedVariantSku || undefined,
          variantLabel: resolvedVariantLabel || undefined,
          name: prod.name,
          quantity: safeInitialQty,
          unitPrice: effectivePrice,
          lineTotal: Math.round(safeInitialQty * effectivePrice * 100) / 100,
        },
      ];
    });
  };

  const handleProductClick = (prod: Product) => {
    if (prod.variants && prod.variants.length > 0) {
      const firstInStockIdx = prod.variants.findIndex((v) => v.stock > 0);
      setSelectedVariantIdx(firstInStockIdx >= 0 ? firstInStockIdx : 0);
      setSelectedAttrValues({});
      setVariantQty(1);
      setVariantModalProduct(prod);
      return;
    }

    const attrOptions = getProductAttributeOptions(prod);
    if (attrOptions.length > 0) {
      const initialAttrs: Record<string, string> = {};
      for (const [k, vals] of attrOptions) {
        initialAttrs[k] = vals[0];
      }
      setSelectedAttrValues(initialAttrs);
      setSelectedVariantIdx(0);
      setVariantQty(1);
      setVariantModalProduct(prod);
      return;
    }

    addProductToBill(prod);
  };

  // Add Stitching Service to Active Bill
  const addStitchingToBill = (serviceName: string, price: number) => {
    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) => it.itemType === 'stitching' && it.name === serviceName
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        const curr = next[existingIdx];
        const qty = curr.quantity + 1;
        next[existingIdx] = {
          ...curr,
          quantity: qty,
          lineTotal: Math.round(qty * curr.unitPrice * 100) / 100,
        };
        return next;
      }

      return [
        ...prev,
        {
          itemType: 'stitching',
          name: serviceName,
          quantity: 1,
          unitPrice: price,
          lineTotal: price,
        },
      ];
    });
  };

  const addCustomWalkInRow = () => {
    setCustomWalkInRows((prev) => [
      ...prev,
      {
        id: `walkin-${Date.now()}-${prev.length + 1}`,
        resellerKey: '',
        name: '',
        quantity: 1,
        unitPrice: '',
      },
    ]);
  };

  const handleSelectResellerProduct = (rowId: string, selectedKey: string) => {
    if (!selectedKey) {
      setCustomWalkInRows((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
                ...row,
                resellerKey: '',
                resellerPurchaseId: undefined,
                resellerItemIndex: undefined,
                resellerMaxQty: undefined,
                resellerCost: undefined,
                resellerMeta: undefined,
              }
            : row
        )
      );
      return;
    }

    const matched = resellerProductOptions.find((opt) => opt.key === selectedKey);
    if (!matched) return;

    setCustomWalkInRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              resellerKey: selectedKey,
              resellerPurchaseId: matched.purchaseId,
              resellerItemIndex: matched.itemIndex,
              resellerMaxQty: matched.availableStock,
              resellerCost: matched.unitPrice,
              resellerMeta: `${matched.dealerName} • ${matched.purchaseDate} • Stock Left: ${matched.availableStock}/${matched.quantity}`,
              name: matched.sareeName,
              quantity: Math.min(Math.max(1, row.quantity || 1), matched.availableStock),
            }
          : row
      )
    );
  };

  const updateCustomWalkInRow = (
    id: string,
    field: 'name' | 'quantity' | 'unitPrice',
    value: string | number
  ) => {
    setCustomWalkInRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeCustomWalkInRow = (id: string) => {
    setCustomWalkInRows((prev) =>
      prev.length > 1 ? prev.filter((row) => row.id !== id) : prev
    );
  };

  // Add Custom Walk-in Item(s)
  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const validRows = customWalkInRows.filter((row) => row.name.trim().length > 0);
    if (validRows.length === 0) {
      toast.error('Please enter at least one item description');
      return;
    }
    for (const row of validRows) {
      const qty = Math.max(1, Number(row.quantity) || 1);
      if (row.resellerMaxQty !== undefined && qty > row.resellerMaxQty) {
        toast.error(
          `Only ${row.resellerMaxQty} piece(s) available in reseller stock for "${row.name.trim()}".`
        );
        return;
      }
    }
    const newBillItems: BillItem[] = validRows.map((row) => {
      const qty = Math.max(1, Number(row.quantity) || 1);
      const price = Math.max(0, Number(row.unitPrice) || 0);
      return {
        itemType: 'custom',
        resellerPurchaseId: row.resellerPurchaseId,
        resellerItemIndex: row.resellerItemIndex,
        costPrice: row.resellerCost,
        name: row.name.trim(),
        quantity: qty,
        unitPrice: price,
        lineTotal: Math.round(qty * price * 100) / 100,
      };
    });
    setCartItems((prev) => [...prev, ...newBillItems]);
    setCustomWalkInRows([
      { id: `walkin-${Date.now()}`, resellerKey: '', name: '', quantity: 1, unitPrice: '' },
    ]);
    toast.success(
      newBillItems.length === 1
        ? 'Custom item added to bill'
        : `${newBillItems.length} custom items added to bill`
    );
  };

  const updateCartItemQty = (idx: number, delta: number) => {
    setCartItems((prev) => {
      const next = [...prev];
      const item = next[idx];
      if (!item) return prev;
      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      if (item.itemType === 'product' && item.productId) {
        const prod = products.find((p) => p._id === item.productId);
        if (prod) {
          const matchedVariant = item.variantId
            ? prod.variants?.find((v) => v._id === item.variantId)
            : item.variantSku
            ? prod.variants?.find((v) => v.sku === item.variantSku)
            : undefined;
          const maxStock = matchedVariant ? matchedVariant.stock : prod.stock;
          if (newQty > maxStock) {
            toast.error(`Only ${maxStock} units available in stock.`);
            return prev;
          }
        }
      }
      if (item.resellerPurchaseId && item.resellerItemIndex !== undefined) {
        const rec = resellerPurchases.find((p) => p._id === item.resellerPurchaseId);
        const recItem = rec?.items?.[item.resellerItemIndex];
        if (recItem) {
          const maxAvail = Math.max(
            0,
            (Number(recItem.quantity) || 0) - (Number(recItem.soldQuantity) || 0)
          );
          if (newQty > maxAvail) {
            toast.error(`Only ${maxAvail} piece(s) available in reseller stock.`);
            return prev;
          }
        }
      }
      next[idx] = {
        ...item,
        quantity: newQty,
        lineTotal: Math.round(newQty * item.unitPrice * 100) / 100,
      };
      return next;
    });
  };

  const updateCartItemPrice = (idx: number, rawPrice: number) => {
    const safePrice = Math.max(0, Number(rawPrice) || 0);
    setCartItems((prev) => {
      const next = [...prev];
      const item = next[idx];
      if (!item) return prev;
      next[idx] = {
        ...item,
        unitPrice: safePrice,
        lineTotal: Math.round(item.quantity * safePrice * 100) / 100,
      };
      return next;
    });
  };

  const removeCartItem = (idx: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddQuickExtraRow = () => {
    setQuickExtraItems((prev) => [
      ...prev,
      { id: `extra-${Date.now()}-${prev.length}`, name: '', price: '' },
    ]);
  };

  const handleUpdateQuickExtraRow = (
    id: string,
    field: 'name' | 'price',
    value: string
  ) => {
    setQuickExtraItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveQuickExtraRow = (id: string) => {
    setQuickExtraItems((prev) => prev.filter((row) => row.id !== id));
  };

  const clearCart = () => {
    setCartItems([]);
    setQuickExtraItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerGstin('');
    setBillNotes('');
    setDiscountValue(0);
    setTaxRate(0);
    setAdvancePaid(0);
    setLinkedStitchingOrder(null);
    setBillPaymentStatus('Paid');
    setPaymentMethod('Cash');
    setAmountReceived('');
    setEditingInvoice(null);
  };

  const handleReopenInvoice = (inv: BillInvoice) => {
    if (!canVoidInvoices) return;
    setCartItems(
      (inv.items || []).map((it) => ({
        itemType: it.itemType,
        productId: it.productId,
        resellerPurchaseId: it.resellerPurchaseId,
        resellerItemIndex: it.resellerItemIndex,
        sku: it.sku,
        variantId: it.variantId,
        variantSku: it.variantSku,
        variantLabel: it.variantLabel,
        name: it.name,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        costPrice: it.costPrice,
        lineTotal: it.lineTotal,
      }))
    );
    setQuickExtraItems([]);
    setCustomerName(inv.customerName === 'Walk-in Customer' ? '' : inv.customerName || '');
    setCustomerPhone(inv.customerPhone || '');
    setCustomerGstin(inv.customerGstin || '');
    setBillNotes(inv.notes || '');
    setDiscountType(inv.discountType || 'flat');
    setDiscountValue(Number(inv.discountValue) || 0);
    setTaxRate(Number(inv.taxRate) || 0);
    setAdvancePaid(Number(inv.advancePaid) || 0);
    setLinkedStitchingOrder(null);
    setBillPaymentStatus(inv.paymentStatus === 'Pending' ? 'Pending' : 'Paid');
    setPaymentMethod(inv.paymentMethod || 'Cash');
    setAmountReceived('');
    setEditingInvoice(inv);
    setActiveTab('pos');
    setPickerTab('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.info(`Editing ${inv.invoiceNumber}: add items, then click Update Invoice.`);
  };

  const handledEditParamRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !canVoidInvoices || invoices.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const editId = params.get('editInvoice');
    if (!editId || handledEditParamRef.current === editId) return;
    const target = invoices.find((inv) => inv._id === editId);
    if (target) {
      handledEditParamRef.current = editId;
      handleReopenInvoice(target);
      window.history.replaceState({}, '', '/billing');
    }
  }, [invoices, canVoidInvoices]);

  const quickExtraBillItems = useMemo<BillItem[]>(() => {
    return quickExtraItems
      .filter((row) => row.name.trim().length > 0)
      .map((row) => {
        const unitPrice = Math.max(0, Number(row.price) || 0);
        const rounded = Math.round(unitPrice * 100) / 100;
        return {
          itemType: 'custom',
          name: row.name.trim(),
          quantity: 1,
          unitPrice: rounded,
          lineTotal: rounded,
        };
      });
  }, [quickExtraItems]);

  const allBillItems = useMemo<BillItem[]>(
    () => [...cartItems, ...quickExtraBillItems],
    [cartItems, quickExtraBillItems]
  );

  // Totals Calculation
  const subtotal = useMemo(
    () => Math.round(allBillItems.reduce((acc, it) => acc + it.lineTotal, 0) * 100) / 100,
    [allBillItems]
  );

  const discountAmount = useMemo(() => {
    const val = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'percent') {
      return Math.round(((subtotal * Math.min(100, val)) / 100) * 100) / 100;
    }
    return Math.round(Math.min(subtotal, val) * 100) / 100;
  }, [subtotal, discountType, discountValue]);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(((taxableAmount * taxRate) / 100) * 100) / 100;
  const totalBeforeAdvance = Math.round((taxableAmount + taxAmount) * 100) / 100;
  const safeAdvancePaid = Math.round(
    Math.min(totalBeforeAdvance, Math.max(0, Number(advancePaid) || 0)) * 100
  ) / 100;
  const grandTotal = Math.round(Math.max(0, totalBeforeAdvance - safeAdvancePaid) * 100) / 100;

  const parsedTendered = parseFloat(amountReceived);
  const cashChangeDue =
    paymentMethod === 'Cash' && !Number.isNaN(parsedTendered) && parsedTendered > 0
      ? Math.round(Math.max(0, parsedTendered - grandTotal) * 100) / 100
      : 0;

  const handleGenerateBill = async () => {
    const missingNameRow = quickExtraItems.find(
      (row) => !row.name.trim() && (Number(row.price) || 0) > 0
    );
    if (missingNameRow) {
      toast.error('Please enter the item name for every added extra item.');
      return;
    }

    if (allBillItems.length === 0) {
      toast.error('Add at least one product, stitching service, or custom item first.');
      return;
    }

    setIsSubmittingBill(true);
    try {
      const payload = {
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim(),
        items: allBillItems,
        discountType,
        discountValue,
        taxRate,
        advancePaid: safeAdvancePaid,
        stitchingOrderId:
          linkedStitchingOrder?.id && !linkedStitchingOrder.id.startsWith('stitch-')
            ? linkedStitchingOrder.id
            : undefined,
        stitchingOrderNumber: linkedStitchingOrder?.orderNumber,
        paymentMethod,
        amountReceived:
          billPaymentStatus === 'Pending'
            ? 0
            : paymentMethod === 'Cash' && !Number.isNaN(parsedTendered) && parsedTendered > 0
              ? parsedTendered
              : grandTotal,
        paymentStatus: billPaymentStatus,
        notes: billNotes.trim(),
        replaceInvoiceId: editingInvoice?._id,
      };

      const res = await api.post('/billing/invoices', payload);
      if (res.data?.success && res.data.data?.invoice) {
        const created: BillInvoice = res.data.data.invoice;
        if (editingInvoice && created.invoiceNumber !== editingInvoice.invoiceNumber) {
          toast.warning(
            `Server created a new invoice ${created.invoiceNumber} instead of updating ${editingInvoice.invoiceNumber}. Please redeploy the backend, then void or delete the old invoice.`,
            { duration: 10000 }
          );
        }
        toast.success(
          editingInvoice
            ? `Invoice ${created.invoiceNumber} updated!`
            : `Invoice ${created.invoiceNumber} generated!`
        );
        setActiveInvoice(created);
        if (linkedStitchingOrder) {
          await deleteDispatchOrder(linkedStitchingOrder.id);
        }
        clearCart();
        await Promise.all([
          fetchInvoices(),
          fetchProducts(),
          fetchDispatchOrders(),
          fetchResellerPurchases(),
        ]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to generate invoice');
    } finally {
      setIsSubmittingBill(false);
    }
  };

  const handleVoidInvoice = async (invoice: BillInvoice) => {
    if (!canVoidInvoices) return;
    try {
      const res = await api.patch(`/billing/invoices/${invoice._id}/void`);
      if (res.data?.success) {
        toast.success(`Invoice ${invoice.invoiceNumber} voided & stock restored`);
        if (activeInvoice?._id === invoice._id && res.data.data?.invoice) {
          setActiveInvoice(res.data.data.invoice);
        }
        await Promise.all([
          fetchInvoices(),
          fetchProducts(),
          fetchDispatchOrders(),
          fetchResellerPurchases(),
        ]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not void invoice');
    }
  };

  const handleMarkInvoicePaid = async (invoice: BillInvoice) => {
    if (!canVoidInvoices) return;
    try {
      const res = await api.patch(`/billing/invoices/${invoice._id}/paid`);
      if (res.data?.success) {
        toast.success(`Invoice ${invoice.invoiceNumber} restored to Paid`);
        if (activeInvoice?._id === invoice._id && res.data.data?.invoice) {
          setActiveInvoice(res.data.data.invoice);
        }
        await Promise.all([
          fetchInvoices(),
          fetchProducts(),
          fetchDispatchOrders(),
          fetchResellerPurchases(),
        ]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not restore invoice to Paid');
    }
  };

  const handleDeleteInvoice = async () => {
    if (!canVoidInvoices || !deleteInvoiceTarget) return;
    setIsDeletingInvoice(true);
    try {
      const res = await api.delete(`/billing/invoices/${deleteInvoiceTarget._id}`);
      if (res.data?.success) {
        toast.success(`Invoice ${deleteInvoiceTarget.invoiceNumber} permanently deleted`);
        if (activeInvoice?._id === deleteInvoiceTarget._id) {
          setActiveInvoice(null);
        }
        setDeleteInvoiceTarget(null);
        await Promise.all([
          fetchInvoices(),
          fetchProducts(),
          fetchDispatchOrders(),
          fetchResellerPurchases(),
        ]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete invoice');
    } finally {
      setIsDeletingInvoice(false);
    }
  };

  const isStitchingInvoice = useCallback((inv: BillInvoice) => {
    if (inv.stitchingOrderId || inv.stitchingOrderNumber) return true;
    return Boolean(inv.items?.some((it) => it.itemType === 'stitching'));
  }, []);

  const invoiceCounts = useMemo(() => {
    let stitching = 0;
    let products = 0;
    for (const inv of invoices) {
      if (isStitchingInvoice(inv)) stitching += 1;
      else products += 1;
    }
    return { products, stitching, all: invoices.length };
  }, [invoices, isStitchingInvoice]);

  // Filtered Invoice History
  const filteredInvoices = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      const stitching = isStitchingInvoice(inv);
      if (historyTypeTab === 'stitching' && !stitching) return false;
      if (historyTypeTab === 'products' && stitching) return false;
      if (historyPaymentFilter !== 'all' && inv.paymentMethod !== historyPaymentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone && inv.customerPhone.toLowerCase().includes(q)) ||
        inv.cashierName.toLowerCase().includes(q) ||
        (inv.stitchingOrderNumber && inv.stitchingOrderNumber.toLowerCase().includes(q))
      );
    });
  }, [invoices, historyTypeTab, historySearch, historyPaymentFilter, isStitchingInvoice]);

  return (
    <>
      {/* Main POS Workspace (Hidden when printing receipt/invoice) */}
      <div className="space-y-6 text-[#2B1726] print:hidden">
        <AdminPageBanner
          badge="Boutique Counter POS"
          title="Nalmara Billing"
          titleHighlight="Software"
          countBadge={`${summary.todayCount} Bills Today`}
          subtitle={`Fast retail counter & stitching invoice generator signed in as ${user?.firstName || 'Cashier'} (${user?.role?.toUpperCase() || 'POS'}).`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                  activeTab === 'pos'
                    ? 'bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border-[#FFFDF9] shadow-md'
                    : 'bg-white/10 hover:bg-white/20 text-[#FCE8A8] border-[#E2BF71]/70'
                }`}
              >
                <Receipt className="w-4 h-4" />
                <span>POS Counter</span>
              </button>
              <Link
                href="/billing/product-invoices"
                className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border bg-white/10 hover:bg-white/20 text-[#FCE8A8] border-[#E2BF71]/70"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Product Invoices ({invoiceCounts.products})</span>
              </Link>
              <Link
                href="/billing/stitching-invoices"
                className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border bg-white/10 hover:bg-white/20 text-[#FCE8A8] border-[#E2BF71]/70"
              >
                <Scissors className="w-4 h-4" />
                <span>Stitching Invoices ({invoiceCounts.stitching})</span>
              </Link>
            </div>
          }
        />

        {/* Today's POS Sales Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
                Today&apos;s Sales
              </span>
              <IndianRupee className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#4A0D3F]">
              {formatCurrency(summary.todayTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-[#9B6D1B] font-medium">
              All-time: {formatCurrency(summary.allTimeTotal)}
            </p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62]">
                Invoices Today
              </span>
              <Receipt className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#4A0D3F]">
              {summary.todayCount}
            </p>
            <p className="mt-1 text-[10.5px] text-[#9B6D1B] font-medium">
              Total active bills: {summary.totalInvoices}
            </p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800">
                Cash Drawer Today
              </span>
              <Banknote className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-emerald-700">
              {formatCurrency(summary.cashTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-emerald-700 font-medium">Counter cash sales</p>
          </div>

          <div className="atelier-card-sheen bg-white rounded-[20px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_12px_30px_-8px_rgba(128,88,32,0.14)]">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                UPI / Card / Split
              </span>
              <Smartphone className="w-4 h-4 text-[#720156]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-sans font-bold tabular-nums text-[#720156]">
              {formatCurrency(summary.upiCardTotal)}
            </p>
            <p className="mt-1 text-[10.5px] text-[#9B6D1B] font-medium">Digital counter payments</p>
          </div>
        </div>

        {/* =============================================================== */}
        {/* POS COUNTER TAB                                                 */}
        {/* =============================================================== */}
        {activeTab === 'pos' ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT 7 COLS: Item Picker */}
            <div className="xl:col-span-7 bg-white rounded-[26px] border-[1.5px] border-[#E2BF71] shadow-[0_16px_40px_-10px_rgba(128,88,32,0.14)] overflow-hidden">
              {/* Picker Sub-Tabs */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] border-b border-[#E2BF71] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerTab('products')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      pickerTab === 'products'
                        ? 'bg-[#FCE8A8] text-[#3D0231]'
                        : 'bg-white/10 text-[#FCE8A8] hover:bg-white/20'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Boutique Products ({products.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTab('stitching')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      pickerTab === 'stitching'
                        ? 'bg-[#FCE8A8] text-[#3D0231]'
                        : 'bg-white/10 text-[#FCE8A8] hover:bg-white/20'
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Stitching Services</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTab('dispatched')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      pickerTab === 'dispatched'
                        ? 'bg-[#FCE8A8] text-[#3D0231]'
                        : 'bg-white/10 text-[#FCE8A8] hover:bg-white/20'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Dispatched &amp; Delivered ({dispatchedStitchingOrders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTab('custom')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      pickerTab === 'custom'
                        ? 'bg-[#FCE8A8] text-[#3D0231]'
                        : 'bg-white/10 text-[#FCE8A8] hover:bg-white/20'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Custom Walk-in Item</span>
                  </button>
                </div>
              </div>

              {/* Picker Tab 1: Boutique Products */}
              {pickerTab === 'products' && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Scan SKU or search saree / blouse / dress name..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                    />
                  </div>

                  {isLoadingProducts ? (
                    <div className="py-16 flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-[#720156]" />
                      <p className="text-xs text-[#5B4152]">Loading boutique inventory...</p>
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#5B4152]">
                      No products match &ldquo;{productSearch}&rdquo;. Try Custom Walk-in Item tab for ad-hoc billing.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
                      {filteredProducts.map((prod) => {
                        const hasVariants = Boolean(prod.variants && prod.variants.length > 0);
                        const attrOptionsCount = getProductAttributeOptions(prod).length;
                        const totalStock = hasVariants
                          ? prod.variants.reduce((acc, v) => acc + (v.stock || 0), 0)
                          : prod.stock;
                        const outOfStock = totalStock <= 0;
                        const mainImg = prod.images?.[0]?.url;
                        return (
                          <button
                            key={prod._id}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => handleProductClick(prod)}
                            className={`text-left rounded-2xl border p-3 transition-all flex flex-col justify-between gap-2 ${
                              outOfStock
                                ? 'bg-gray-50 border-gray-200 opacity-55 cursor-not-allowed'
                                : 'bg-[#FFFDF8] border-[#E2BF71]/75 hover:border-[#720156] hover:shadow-md cursor-pointer group'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="w-12 h-14 rounded-xl bg-[#FAF3E6] border border-[#E2BF71]/50 overflow-hidden shrink-0">
                                {mainImg ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={mainImg}
                                    alt={prod.name}
                                    className="w-full h-full object-cover object-top"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#9A7228]">
                                    <ShoppingBag className="w-4 h-4" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="font-sans font-bold text-xs text-[#2B1726] group-hover:text-[#720156] line-clamp-2 leading-snug">
                                  {prod.name}
                                </p>
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {prod.sku && (
                                    <span className="inline-block font-mono text-[10px] text-[#8A6020]">
                                      {prod.sku}
                                    </span>
                                  )}
                                  {hasVariants ? (
                                    <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/80 text-[9px] font-bold text-[#720156]">
                                      {prod.variants.length} Variants
                                    </span>
                                  ) : attrOptionsCount > 0 ? (
                                    <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/80 text-[9px] font-bold text-[#720156]">
                                      Select Options
                                    </span>
                                  ) : null}
                                </div>
                                {hasVariants && (
                                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                    {prod.variants.slice(0, 4).map((v, vIdx) => {
                                      const vOut = (v.stock || 0) <= 0;
                                      const vLabel = [v.attributes?.color, v.attributes?.size]
                                        .filter(Boolean)
                                        .join(' ');
                                      return (
                                        <span
                                          key={v._id || v.sku || vIdx}
                                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-semibold ${
                                            vOut
                                              ? 'bg-rose-50/70 border-rose-200 text-rose-600 line-through'
                                              : 'bg-white border-[#E2BF71]/70 text-[#4A0D3F]'
                                          }`}
                                        >
                                          {v.attributes?.colorHex && (
                                            <span
                                              className="w-2 h-2 rounded-full border border-black/20 shrink-0"
                                              style={{ backgroundColor: v.attributes.colorHex }}
                                            />
                                          )}
                                          <span className="truncate max-w-[78px]">
                                            {vLabel || v.sku}
                                          </span>
                                          <span className="font-mono text-[#720156] font-bold">
                                            :{v.stock}
                                          </span>
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-[#EEDDBB]/50">
                              <span className="font-sans font-bold tabular-nums text-sm text-[#4A0D3F]">
                                {formatCurrency(prod.price)}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  outOfStock
                                    ? 'bg-rose-100 text-rose-700'
                                    : totalStock <= 5
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {outOfStock ? 'Out' : `Stock: ${totalStock}`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Picker Tab 2: Dynamic Stitching Services */}
              {pickerTab === 'stitching' && (
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={stitchingSearch}
                        onChange={(e) => setStitchingSearch(e.target.value)}
                        placeholder="Search dynamic stitching services..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddServiceOpen((prev) => !prev)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm hover:brightness-110 transition-all cursor-pointer shrink-0"
                    >
                      {isAddServiceOpen ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add New Service</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Quick-Add Dynamic Stitching Service Form */}
                  {isAddServiceOpen && (
                    <form
                      onSubmit={handleQuickAddStitchingService}
                      className="rounded-2xl bg-[#FAF3E6]/75 border border-[#E2BF71] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A0D3F]">
                          New Dynamic POS Stitching Service
                        </span>
                        <span className="text-[10.5px] text-[#6F4B62]">
                          Saves directly to Stitching Categories
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          required
                          value={newServiceName}
                          onChange={(e) => setNewServiceName(e.target.value)}
                          placeholder="Service Name (e.g. Normal Blouse Stitching)"
                          className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DFBE76] text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                        />
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={newServiceRate}
                          onChange={(e) => setNewServiceRate(e.target.value)}
                          placeholder="Default Rate (₹)"
                          className="px-3 py-2 rounded-xl bg-white border border-[#DFBE76] text-xs font-bold text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsAddServiceOpen(false)}
                          className="px-3 py-1.5 rounded-xl border border-[#DFBE76] bg-white text-xs font-semibold text-[#5B4152] hover:bg-[#FAF3E6] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingService}
                          className="px-4 py-1.5 rounded-xl bg-[#720156] hover:bg-[#580142] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                        >
                          {isSavingService ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>Save Service</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {stitchingChoices.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#E2BF71] bg-[#FFFDF8] space-y-2.5">
                      <Scissors className="w-8 h-8 mx-auto text-[#C8942D]" />
                      <p className="font-serif font-bold text-sm text-[#4A0D3F]">
                        {stitchingSearch
                          ? `No stitching services match "${stitchingSearch}"`
                          : 'No dynamic stitching services added yet'}
                      </p>
                      <p className="text-xs text-[#6F4B62] max-w-sm mx-auto">
                        Add your tailoring services and rates using the button above or under Stitching Studio → Stitching Categories.
                      </p>
                      {!isAddServiceOpen && !stitchingSearch && (
                        <button
                          type="button"
                          onClick={() => setIsAddServiceOpen(true)}
                          className="mt-1 px-4 py-2 rounded-xl bg-[#720156] text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add First Stitching Service</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
                      {stitchingChoices.map((srv) => (
                        <div
                          key={srv.id}
                          className="rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/80 hover:border-[#720156] hover:shadow-md transition-all flex items-center justify-between gap-2 group p-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => addStitchingToBill(srv.name, srv.price)}
                            className="flex-1 min-w-0 text-left p-2 rounded-xl cursor-pointer flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#720156] to-[#3D0231] text-[#FCE8A8] flex items-center justify-center shrink-0">
                                <Scissors className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-sans font-bold text-xs text-[#2B1726] group-hover:text-[#720156] truncate">
                                  {srv.name}
                                </p>
                                <span className="text-[10.5px] text-[#9A7228] font-medium">
                                  Default Rate: {formatCurrency(srv.price)}
                                </span>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#FAF0DD] text-[#720156] text-[10px] font-bold shrink-0">
                              + Add
                            </span>
                          </button>
                          {canVoidInvoices && (
                            <button
                              type="button"
                              onClick={() => handleRemoveDynamicService(srv.id, srv.name)}
                              title={`Remove ${srv.name}`}
                              className="p-2 mr-1 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Picker Tab 3: Dispatched Stitching Jobs Ready for Billing */}
              {pickerTab === 'dispatched' && (
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={dispatchedSearch}
                        onChange={(e) => setDispatchedSearch(e.target.value)}
                        placeholder="Search dispatched or delivered job #, customer name, phone, or garment..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchDispatchOrders()}
                      className="px-3.5 py-2 rounded-xl bg-[#FAF0DD] hover:bg-[#FFE59E] text-[#720156] border border-[#E2BF71] text-xs font-bold cursor-pointer shrink-0"
                    >
                      Refresh List
                    </button>
                  </div>

                  {dispatchedStitchingOrders.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#E2BF71] bg-[#FFFDF8] space-y-2">
                      <Truck className="w-8 h-8 mx-auto text-[#C8942D]" />
                      <p className="font-serif font-bold text-sm text-[#4A0D3F]">
                        No dispatched or delivered stitching jobs pending billing
                      </p>
                      <p className="text-xs text-[#6F4B62] max-w-sm mx-auto">
                        When a stitching order status is changed to <strong>Dispatched</strong> or <strong>Delivered</strong> in Stitching &amp; Dispatch, it automatically appears here for final counter billing with advance deduction.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                      {dispatchedStitchingOrders.map((ord) => {
                        const isLoaded = linkedStitchingOrder?.id === ord._id;
                        return (
                          <div
                            key={ord._id}
                            className={`rounded-2xl border p-3.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              isLoaded
                                ? 'bg-[#FAF3E6] border-[#720156] ring-1 ring-[#720156]/25'
                                : 'bg-[#FFFDF8] border-[#E2BF71]/80 hover:border-[#720156]'
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-[#FAF0DD] text-[#720156] border border-[#E2BF71]/70">
                                  {ord.stitchingOrderNumber}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    ord.status === 'Delivered'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                      : 'bg-[#FAF3E6] text-[#720156] border-[#E2BF71]'
                                  }`}
                                >
                                  {ord.status}
                                </span>
                                <span className="font-sans font-bold text-xs text-[#2B1726]">
                                  {ord.customerName}
                                </span>
                                {ord.customerPhone && (
                                  <span className="text-[11px] text-[#6F4B62]">
                                    {ord.customerPhone}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {ord.garments && ord.garments.length > 0 ? (
                                  ord.garments.map((g, gIdx) => (
                                    <span
                                      key={`${ord._id}-g-${gIdx}`}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2BF71]/70 text-[10.5px] font-semibold text-[#4A0D3F]"
                                    >
                                      <span>
                                        {g.categoryName}
                                        {g.quantity > 1 ? ` ×${g.quantity}` : ''}
                                      </span>
                                      <span className="text-[#9A7228]">
                                        ({formatCurrency(g.lineTotal)})
                                      </span>
                                    </span>
                                  ))
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2BF71]/70 text-[10.5px] font-semibold text-[#4A0D3F]">
                                    {ord.categoryName} ({formatCurrency(ord.stitchingCharge)})
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                <span className="text-[#5B4152]">
                                  Total: <strong className="text-[#2B1726]">{formatCurrency(ord.stitchingCharge)}</strong>
                                </span>
                                <span className="text-emerald-700 font-semibold">
                                  Advance Paid: -{formatCurrency(ord.advancePaid)}
                                </span>
                                <span className="text-[#720156] font-bold">
                                  Net Payable: {formatCurrency(ord.balanceDue)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleLoadDispatchedOrder(ord)}
                              className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-all ${
                                isLoaded
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] hover:brightness-110'
                              }`}
                            >
                              {isLoaded ? 'Loaded in Bill ✓' : 'Load to Bill'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Picker Tab 4: Custom Walk-in Item (Multi-Item + Customer Name & Phone) */}
              {pickerTab === 'custom' && (
                <form onSubmit={handleAddCustomItem} className="p-5 sm:p-6 space-y-5">
                  <p className="text-xs text-[#5B4152]">
                    Enter walk-in customer details and add one or more manual items — each with its own separate quantity and unit price.
                  </p>

                  {/* Customer Name & Phone Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-[#FAF3E6]/70 border border-[#E2BF71]/70">
                    <div>
                      <label className="block font-sans font-bold text-xs text-[#4A0D3F] mb-1.5">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Priya Lakshmi"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div>
                      <label className="block font-sans font-bold text-xs text-[#4A0D3F] mb-1.5">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                  </div>

                  {/* Separate Item Rows (Each with its own Description, Quantity & Price) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-bold text-xs text-[#4A0D3F] uppercase tracking-wider">
                        Walk-in Items ({customWalkInRows.length})
                      </span>
                      <button
                        type="button"
                        onClick={addCustomWalkInRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF3E6] hover:bg-[#F3E4C6] text-[#720156] border border-[#E2BF71] text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Another Item</span>
                      </button>
                    </div>

                    {customWalkInRows.map((row, idx) => {
                      const rowQty = Math.max(1, Number(row.quantity) || 1);
                      const rowPrice = Math.max(0, Number(row.unitPrice) || 0);
                      const rowTotal = Math.round(rowQty * rowPrice * 100) / 100;

                      return (
                        <div
                          key={row.id}
                          className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#E2BF71] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A7228]">
                              Item #{idx + 1}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-bold text-[#720156]">
                                Subtotal: {formatCurrency(rowTotal)}
                              </span>
                              {customWalkInRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeCustomWalkInRow(row.id)}
                                  className="text-rose-600 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                  aria-label={`Remove item ${idx + 1}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Reseller Purchased Product Selector */}
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <label className="block font-sans font-bold text-[11px] text-[#720156]">
                                Select Reseller Purchased Product ({resellerProductOptions.length})
                              </label>
                              <button
                                type="button"
                                onClick={fetchResellerPurchases}
                                disabled={isLoadingResellerPurchases}
                                className="text-[10.5px] font-bold text-[#9A7228] hover:text-[#720156] cursor-pointer disabled:opacity-50"
                              >
                                {isLoadingResellerPurchases ? 'Refreshing...' : '↻ Refresh List'}
                              </button>
                            </div>
                            <select
                              value={row.resellerKey}
                              onChange={(e) =>
                                handleSelectResellerProduct(row.id, e.target.value)
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6]/60 border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] focus:outline-none focus:border-[#720156] cursor-pointer"
                            >
                              <option value="">
                                {resellerProductOptions.length > 0
                                  ? '-- Select Reseller Product (or type manually below) --'
                                  : '-- No in-stock Reseller products available --'}
                              </option>
                              {resellerProductOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.sareeName} — Cost: ₹{opt.unitPrice} (Stock:{' '}
                                  {opt.availableStock}/{opt.quantity} • {opt.dealerName} •{' '}
                                  {opt.purchaseDate})
                                </option>
                              ))}
                            </select>
                            {row.resellerCost !== undefined && (
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F5EAFB]/75 border border-[#D8B4E2] text-[10.5px]">
                                <span className="text-[#4A0D3F] font-semibold">
                                  Reseller Cost:{' '}
                                  <strong className="text-[#720156]">
                                    {formatCurrency(row.resellerCost)}
                                  </strong>
                                  {row.resellerMeta ? ` • ${row.resellerMeta}` : ''}
                                </span>
                                {rowPrice > 0 && (
                                  <span
                                    className={`font-bold ${
                                      rowPrice >= row.resellerCost
                                        ? 'text-emerald-700'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    {rowPrice >= row.resellerCost ? 'Est. Profit: +' : 'Loss: '}
                                    {formatCurrency((rowPrice - row.resellerCost) * rowQty)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block font-sans font-bold text-[11px] text-[#4A0D3F] mb-1">
                              Item / Service Description *
                            </label>
                            <input
                              type="text"
                              required={idx === 0}
                              value={row.name}
                              onChange={(e) =>
                                updateCustomWalkInRow(row.id, 'name', e.target.value)
                              }
                              placeholder="e.g. Custom Kundan Stone Tassels & Finishing"
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block font-sans font-bold text-[11px] text-[#4A0D3F] mb-1">
                                Quantity *
                              </label>
                              <input
                                type="number"
                                min="1"
                                max={row.resellerMaxQty}
                                required
                                value={row.quantity}
                                onChange={(e) => {
                                  const raw = Math.max(1, Number(e.target.value) || 1);
                                  const clamped =
                                    row.resellerMaxQty !== undefined
                                      ? Math.min(raw, row.resellerMaxQty)
                                      : raw;
                                  updateCustomWalkInRow(row.id, 'quantity', clamped);
                                }}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                              />
                            </div>
                            <div>
                              <label className="block font-sans font-bold text-[11px] text-[#4A0D3F] mb-1">
                                Unit Price (₹) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                required
                                value={row.unitPrice}
                                onChange={(e) =>
                                  updateCustomWalkInRow(row.id, 'unitPrice', e.target.value)
                                }
                                placeholder="0"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="submit"
                      className="royal-btn-shine px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider shadow-md cursor-pointer inline-flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {customWalkInRows.length > 1
                          ? `Add ${customWalkInRows.length} Items to Bill`
                          : 'Add Item to Bill'}
                      </span>
                    </button>

                    <span className="text-xs font-bold text-[#4A0D3F]">
                      Total:{' '}
                      <span className="text-sm text-[#720156]">
                        {formatCurrency(
                          customWalkInRows.reduce(
                            (sum, r) =>
                              sum +
                              Math.max(1, Number(r.quantity) || 1) *
                                Math.max(0, Number(r.unitPrice) || 0),
                            0
                          )
                        )}
                      </span>
                    </span>
                  </div>
                </form>
              )}
            </div>

            {/* RIGHT 5 COLS: Active Bill & Checkout */}
            <div className="xl:col-span-5 bg-white rounded-[26px] border-[1.5px] border-[#E2BF71] shadow-[0_18px_45px_-10px_rgba(74,13,63,0.18)] overflow-hidden">
              <div className="p-4 sm:p-5 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] border-b border-[#E2BF71] flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#FCE8A8]" />
                  <h2 className="font-serif font-bold text-base">
                    {editingInvoice ? `Editing ${editingInvoice.invoiceNumber}` : 'Current Counter Bill'}
                  </h2>
                </div>
                {editingInvoice ? (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-[11px] font-semibold text-[#FCE8A8] hover:text-white underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                ) : (cartItems.length > 0 || quickExtraItems.length > 0) && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-[11px] font-semibold text-[#FCE8A8] hover:text-white underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {editingInvoice && (
                  <div className="rounded-xl px-3.5 py-2.5 bg-amber-50 border border-amber-300 text-amber-950 text-[11.5px] flex items-start gap-2">
                    <PencilLine className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      You are editing <strong>{editingInvoice.invoiceNumber}</strong>. Add or remove items, then
                      click <strong>Update Invoice</strong>. The invoice number stays the same and stock is adjusted automatically.
                    </span>
                  </div>
                )}
                {/* Customer Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-[#9A7228] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Walk-in Customer Name"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#9A7228] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Customer Phone (Optional)"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                {/* Bill Items List */}
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/70 p-3 space-y-2.5 max-h-[260px] overflow-y-auto">
                  {cartItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#6F4B62]">
                      Tap products or stitching services on the left to build a bill.
                    </div>
                  ) : (
                    cartItems.map((item, idx) => {
                      const matchedProd = item.productId
                        ? products.find((p) => p._id === item.productId)
                        : undefined;
                      const matchedVar = matchedProd?.variants?.find(
                        (v) =>
                          (item.variantId && v._id === item.variantId) ||
                          (item.variantSku && v.sku === item.variantSku)
                      );
                      const varColorHex = matchedVar?.attributes?.colorHex;

                      return (
                      <div
                        key={`${item.name}-${item.variantId || item.variantSku || idx}`}
                        className="rounded-xl bg-white border border-[#EEDDBB] p-2.5 flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-sans font-bold text-xs text-[#2B1726] leading-snug">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-[#9A7228]">
                                {item.itemType}
                              </span>
                              {item.variantLabel && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[9.5px] font-semibold text-[#720156]">
                                  {varColorHex && (
                                    <span
                                      className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                                      style={{ backgroundColor: varColorHex }}
                                    />
                                  )}
                                  <span>{item.variantLabel}</span>
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeCartItem(idx)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1 bg-[#FAF3E6] rounded-lg border border-[#E2BF71]/60 p-0.5">
                            <button
                              type="button"
                              onClick={() => updateCartItemQty(idx, -1)}
                              className="w-6 h-6 rounded-md hover:bg-white flex items-center justify-center text-[#4A0D3F] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center font-bold text-[#2B1726]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartItemQty(idx, 1)}
                              className="w-6 h-6 rounded-md hover:bg-white flex items-center justify-center text-[#4A0D3F] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-[10.5px] text-[#6F4B62]">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) => updateCartItemPrice(idx, Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded-lg bg-[#FFFDF8] border border-[#E2BF71]/70 text-right font-bold text-xs text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                            />
                          </div>

                          <span className="font-sans font-bold tabular-nums text-xs text-[#2B1726] min-w-[64px] text-right">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                      );
                    })
                  )}
                </div>

                {/* Inline Quick Add Items (Above Discount) */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                      Extra Items {quickExtraItems.length > 0 ? `(${quickExtraItems.length})` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddQuickExtraRow}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF0DD] hover:bg-[#720156] border border-[#E2BF71] text-[#720156] hover:text-[#FCE8A8] text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Items</span>
                    </button>
                  </div>

                  {quickExtraItems.length > 0 && (
                    <div className="space-y-2">
                      {quickExtraItems.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-center gap-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/80 p-2 text-xs"
                        >
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) =>
                              handleUpdateQuickExtraRow(row.id, 'name', e.target.value)
                            }
                            placeholder="Item Name (e.g. Piping / Lining)"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                          />
                          <div className="flex items-center rounded-lg bg-white border border-[#DFBE76]/85 px-2 py-1.5 w-24 shrink-0 focus-within:border-[#720156]">
                            <span className="text-[11px] font-semibold text-[#6F4B62] mr-1">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.price}
                              onChange={(e) =>
                                handleUpdateQuickExtraRow(row.id, 'price', e.target.value)
                              }
                              placeholder="0"
                              className="w-full text-right text-xs font-bold text-[#4A0D3F] bg-transparent focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveQuickExtraRow(row.id)}
                            title="Remove extra item"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Discount & GST Controls */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156] mb-1">
                      Discount
                    </label>
                    <div className="flex rounded-xl border border-[#E2BF71] overflow-hidden bg-white">
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as BillDiscountType)}
                        className="px-2 py-2 bg-[#FAF3E6] text-[#4A0D3F] font-bold border-r border-[#E2BF71] focus:outline-none cursor-pointer"
                      >
                        <option value="flat">₹</option>
                        <option value="percent">%</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(Number(e.target.value))}
                        className="w-full px-2.5 py-2 font-bold text-[#2B1726] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156] mb-1">
                      GST (%)
                    </label>
                    <select
                      value={taxRate}
                      onChange={(e) => setTaxRate(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2BF71] font-bold text-[#4A0D3F] focus:outline-none cursor-pointer"
                    >
                      <option value={0}>0% (No GST)</option>
                      <option value={5}>5% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={18}>18% GST</option>
                    </select>
                  </div>
                </div>

                {/* Optional GSTIN, Advance Paid & Bill Notes */}
                <div className="space-y-2.5 text-xs">
                  {linkedStitchingOrder && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <span className="font-semibold">
                        Linked Dispatched Job: <strong>{linkedStitchingOrder.orderNumber}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLinkedStitchingOrder(null);
                          setAdvancePaid(0);
                        }}
                        className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                      >
                        Unlink
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
                        Advance Paid (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={advancePaid}
                        onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value) || 0))}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-xl bg-emerald-50/60 border border-emerald-300 text-xs font-bold text-emerald-900 focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div className="flex flex-col justify-end">
                      <input
                        type="text"
                        value={customerGstin}
                        onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                        placeholder="Customer GSTIN (Opt.)"
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/70 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div className="flex flex-col justify-end">
                      <input
                        type="text"
                        value={billNotes}
                        onChange={(e) => setBillNotes(e.target.value)}
                        placeholder="Bill note / ref..."
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/70 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                  </div>
                </div>

                {/* Paid / Unpaid Toggle */}
                <div className="space-y-2">
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                    Payment Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBillPaymentStatus('Paid')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        billPaymentStatus === 'Paid'
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                          : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-emerald-600'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Paid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBillPaymentStatus('Pending');
                        setAmountReceived('');
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        billPaymentStatus === 'Pending'
                          ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
                          : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-purple-600'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Unpaid</span>
                    </button>
                  </div>
                </div>

                {/* Payment Method Pills (Hidden when Unpaid) */}
                {billPaymentStatus === 'Paid' ? (
                  <div className="space-y-2">
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                      Payment Mode
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'Cash', label: 'Cash', icon: Banknote },
                          { id: 'UPI', label: 'UPI', icon: Smartphone },
                          { id: 'Card', label: 'Card', icon: CreditCard },
                          { id: 'Split', label: 'Split', icon: Split },
                        ] as const
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = paymentMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentMethod(m.id)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex flex-col items-center gap-1 border transition-all cursor-pointer ${
                              active
                                ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                                : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'Cash' && (
                      <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                        <div>
                          <label className="block text-[10px] font-semibold text-[#5B4152] mb-1">
                            Cash Tendered (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={amountReceived}
                            onChange={(e) => setAmountReceived(e.target.value)}
                            placeholder={String(grandTotal || 0)}
                            className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E2BF71] font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                          />
                        </div>
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 flex flex-col justify-center">
                          <span className="text-[10px] font-semibold text-emerald-700">
                            Change Due
                          </span>
                          <span className="font-sans font-bold tabular-nums text-sm text-emerald-800">
                            {formatCurrency(cashChangeDue)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-purple-50 border border-purple-200 px-3.5 py-2.5 text-[11px] font-medium text-purple-900">
                    Bill will be saved as <strong>Unpaid</strong>. You can mark it Paid anytime from Invoice History.
                  </div>
                )}

                {/* Summary Box */}
                <div className="rounded-2xl bg-[#FAF3E6] border border-[#E2BF71] p-3.5 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#5B4152]">
                    <span>Subtotal</span>
                    <span className="font-semibold text-[#2B1726]">{formatCurrency(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="font-semibold">- {formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  {taxAmount > 0 && (
                    <div className="flex justify-between text-[#5B4152]">
                      <span>GST ({taxRate}%)</span>
                      <span className="font-semibold text-[#2B1726]">{formatCurrency(taxAmount)}</span>
                    </div>
                  )}
                  {safeAdvancePaid > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Less: Advance Paid</span>
                      <span>- {formatCurrency(safeAdvancePaid)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#E2BF71]/60 flex justify-between items-baseline">
                    <span className="font-sans font-bold text-sm text-[#4A0D3F]">
                      {safeAdvancePaid > 0 ? 'Net Payable' : 'Grand Total'}
                    </span>
                    <span className="font-sans font-bold tabular-nums text-xl text-[#720156]">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmittingBill || allBillItems.length === 0}
                  onClick={handleGenerateBill}
                  className="royal-btn-shine w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] hover:brightness-110 text-[#FCE8A8] border-[1.5px] border-[#E7C065] font-sans font-bold text-xs sm:text-sm uppercase tracking-[0.16em] shadow-[0_12px_28px_rgba(92,8,72,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmittingBill ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating Invoice...</span>
                    </>
                  ) : (
                    <>
                      <Printer className="w-4 h-4" />
                      <span>{editingInvoice ? 'Update Invoice & Print' : 'Generate Bill & Print'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* =============================================================== */
          /* INVOICE HISTORY TAB                                             */
          /* =============================================================== */
          <div className="space-y-4">
            {/* Separate Products Invoice vs Stitching Invoice Tabs */}
            <div className="bg-white rounded-[22px] p-2.5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHistoryTypeTab('products')}
                className={`flex-1 sm:flex-none px-4 py-2.5 rounded-2xl text-xs font-sans font-bold cursor-pointer border transition-all inline-flex items-center justify-center gap-2 ${
                  historyTypeTab === 'products'
                    ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                    : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/70 hover:bg-[#FAF0DD]/70'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Products Invoices</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    historyTypeTab === 'products'
                      ? 'bg-[#FCE8A8]/20 text-[#FCE8A8]'
                      : 'bg-[#FAF0DD] text-[#720156]'
                  }`}
                >
                  {invoiceCounts.products}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryTypeTab('stitching')}
                className={`flex-1 sm:flex-none px-4 py-2.5 rounded-2xl text-xs font-sans font-bold cursor-pointer border transition-all inline-flex items-center justify-center gap-2 ${
                  historyTypeTab === 'stitching'
                    ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                    : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/70 hover:bg-[#FAF0DD]/70'
                }`}
              >
                <Scissors className="w-4 h-4" />
                <span>Stitching Invoices</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    historyTypeTab === 'stitching'
                      ? 'bg-[#FCE8A8]/20 text-[#FCE8A8]'
                      : 'bg-[#FAF0DD] text-[#720156]'
                  }`}
                >
                  {invoiceCounts.stitching}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryTypeTab('all')}
                className={`sm:ml-auto px-3.5 py-2.5 rounded-2xl text-xs font-sans font-bold cursor-pointer border transition-all inline-flex items-center justify-center gap-1.5 ${
                  historyTypeTab === 'all'
                    ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                    : 'bg-[#FFFDF8] text-[#5B4152] border-[#E2BF71]/60 hover:bg-[#FAF0DD]/70'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>All ({invoiceCounts.all})</span>
              </button>
            </div>

            <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-96">
                <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search invoice #, customer name, phone or cashier..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'Cash', 'UPI', 'Card', 'Split'] as const).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setHistoryPaymentFilter(pm)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold cursor-pointer border transition-all ${
                      historyPaymentFilter === pm
                        ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065]'
                        : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80'
                    }`}
                  >
                    {pm === 'all' ? 'All Payments' : pm}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
              {isLoadingInvoices ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
                </div>
              ) : filteredInvoices.length === 0 ? (
                <div className="py-16 text-center space-y-2 px-4">
                  <FileText className="w-10 h-10 text-[#E2BF71] mx-auto" />
                  <p className="font-serif font-bold text-base text-[#4A0D3F]">
                    {historyTypeTab === 'products'
                      ? 'No product invoices found'
                      : historyTypeTab === 'stitching'
                        ? 'No stitching invoices found'
                        : 'No invoices found'}
                  </p>
                  <p className="text-xs text-[#5B4152]">
                    Generated counter bills will appear here for reprinting and auditing.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.16em]">
                        <th className="py-3.5 px-5">Invoice #</th>
                        <th className="py-3.5 px-4">Customer</th>
                        <th className="py-3.5 px-4">Items</th>
                        <th className="py-3.5 px-4">Total</th>
                        <th className="py-3.5 px-4">Mode / Cashier</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                      {filteredInvoices.map((inv) => {
                        const isVoided = inv.paymentStatus === 'Voided';
                        const isUnpaid = inv.paymentStatus === 'Pending';
                        return (
                          <tr key={inv._id} className="hover:bg-[#FFFDF8] transition-colors">
                            <td className="py-3.5 px-5">
                              <p className="font-mono font-bold text-[#4A0D3F]">
                                {inv.invoiceNumber}
                              </p>
                              <p className="text-[10.5px] text-[#6F4B62]">
                                {new Date(inv.createdAt).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-sans font-bold text-[#2B1726]">
                                {inv.customerName}
                              </p>
                              {inv.customerPhone && (
                                <p className="text-[10.5px] text-[#9A7228]">{inv.customerPhone}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#5B4152] max-w-[240px]">
                              <p className="text-[11px] font-bold text-[#2B1726] truncate">
                                {inv.items[0]?.name || `${inv.items.length} item(s)`}
                                {inv.items.length > 1 ? ` +${inv.items.length - 1} more` : ''}
                              </p>
                              {inv.items[0]?.variantLabel && (
                                <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[9.5px] font-semibold text-[#720156]">
                                  {inv.items[0].variantLabel}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-sans font-bold tabular-nums text-sm text-[#4A0D3F]">
                              {formatCurrency(inv.grandTotal)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                  isUnpaid
                                    ? 'bg-purple-100 text-purple-800 border-purple-300'
                                    : 'bg-[#FAF0DD] text-[#720156] border-[#E2BF71]/60'
                                }`}
                              >
                                {isUnpaid ? 'Unpaid' : inv.paymentMethod}
                              </span>
                              <p className="text-[10.5px] text-[#5B4152] mt-0.5">
                                {inv.cashierName}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  isVoided
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : isUnpaid
                                      ? 'bg-purple-100 text-purple-800 border border-purple-300'
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {isVoided || isUnpaid ? (
                                  <Ban className="w-3 h-3" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                <span>{isUnpaid ? 'Unpaid' : inv.paymentStatus}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setActiveInvoice(inv)}
                                  className="px-3 py-1.5 rounded-xl bg-[#FAF0DD] hover:bg-[#E2BF71]/40 text-[#4A0D3F] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View / Print</span>
                                </button>
                                {canVoidInvoices && (
                                  <button
                                    type="button"
                                    onClick={() => handleReopenInvoice(inv)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#FAF3E6] hover:bg-[#FFE59E] text-[#720156] border border-[#E2BF71] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Reopen this invoice in POS to add or change items"
                                  >
                                    <PencilLine className="w-3.5 h-3.5" />
                                    <span>Edit Bill</span>
                                  </button>
                                )}
                                {canVoidInvoices && !isVoided && (
                                  <button
                                    type="button"
                                    onClick={() => handleVoidInvoice(inv)}
                                    className="p-1.5 rounded-xl text-amber-700 hover:bg-amber-50 cursor-pointer"
                                    title="Void Invoice"
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                )}
                                {canVoidInvoices && (isVoided || isUnpaid) && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkInvoicePaid(inv)}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                    title={isUnpaid ? 'Mark Unpaid Invoice as Paid' : 'Restore Voided Invoice to Paid'}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Mark Paid</span>
                                  </button>
                                )}
                                {canVoidInvoices && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteInvoiceTarget(inv)}
                                    className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Delete Invoice Permanently"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* PRINTABLE INVOICE MODAL (A4 COUTURE & 80MM THERMAL)               */}
      {/* ================================================================= */}
      {activeInvoice && (
        <div className="fixed inset-0 z-[90] bg-[#1E0017]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0">
          <div
            className={`bg-[#FFFDF9] rounded-[28px] border-2 border-[#E2BF71] shadow-[0_30px_80px_-14px_rgba(30,0,23,0.65)] w-full overflow-hidden transition-all print:border-0 print:shadow-none print:max-w-full print:rounded-none ${
              printFormat === 'a4' ? 'max-w-3xl' : 'max-w-lg'
            }`}
          >
            {/* Modal Controls Bar (Hidden in Print) */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#3D0231] via-[#66044E] to-[#2B0021] text-white flex flex-wrap items-center justify-between gap-3 border-b border-[#E2BF71]/70 print:hidden">
              <div className="inline-flex items-center p-1 rounded-full bg-black/25 border border-[#E2BF71]/40">
                <button
                  type="button"
                  onClick={() => setPrintFormat('a4')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer ${
                    printFormat === 'a4'
                      ? 'bg-gradient-to-r from-[#FFF6D6] to-[#E2BF71] text-[#3D0231] shadow-sm'
                      : 'text-[#FCE8A8]/85 hover:text-white'
                  }`}
                >
                  A4 Tax Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setPrintFormat('thermal')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer ${
                    printFormat === 'thermal'
                      ? 'bg-gradient-to-r from-[#FFF6D6] to-[#E2BF71] text-[#3D0231] shadow-sm'
                      : 'text-[#FCE8A8]/85 hover:text-white'
                  }`}
                >
                  80mm Thermal
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isDownloadingPng}
                  onClick={handleDownloadActiveThermalPng}
                  className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[#FCE8A8] border border-[#E2BF71]/80 text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                  title="Download 80mm thermal printer PNG image"
                >
                  {isDownloadingPng ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>80mm PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document.title = sanitizeFileName(
                      activeInvoice.customerName,
                      activeInvoice.invoiceNumber
                    );
                    window.print();
                  }}
                  className="royal-btn-shine px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border border-[#FFFDF9] text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-md hover:brightness-105 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveInvoice(null)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/40 text-[#FCE8A8] cursor-pointer transition-colors"
                  aria-label="Close invoice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Stage */}
            <div
              className="p-4 sm:p-7 max-h-[80vh] overflow-y-auto print:p-0 print:bg-white print:max-h-none print:overflow-visible"
              style={{
                background:
                  'radial-gradient(ellipse 80% 70% at 50% 40%, #FFFDF8 0%, #FAF1DC 65%, #F4E4C3 100%)',
              }}
            >
              {printFormat === 'a4' ? (
                /* --------------------------------------------------------- */
                /* A4 LATEST-TREND CLEAN LUXURY TAX INVOICE                  */
                /* --------------------------------------------------------- */
                <div className="printable-invoice-area mx-auto w-full bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_20px_50px_-14px_rgba(74,13,63,0.18)] overflow-hidden text-[#2B1726]">
                  {/* Slim Signature Royal Accent Bar */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#4A0D3F] via-[#E2BF71] to-[#720156]" />

                  {/* Neat & Clean White Header Section */}
                  <div className="px-6 sm:px-9 pt-7 pb-6 border-b border-[#EAD9B7] bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                      {/* Left: Exact Website Header Logo Lockup + Address */}
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-[1.5px] border-[#D6B676] bg-[#4D013A] shrink-0 shadow-xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/nalmara-logo.jpg"
                              alt="NALMARA FASHION"
                              className="w-full h-full object-cover scale-[1.34]"
                            />
                          </div>
                          <div className="flex flex-col leading-none">
                            <span className="font-serif text-xl sm:text-2xl font-bold tracking-[0.08em] text-[#720156] uppercase">
                              NALMARA
                            </span>
                            <span className="text-[9.5px] font-sans font-semibold tracking-[0.28em] text-[#A28142] uppercase mt-1">
                              FASHION
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-[#5B4152] space-y-0.5 leading-relaxed">
                          <p>Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi, 628008</p>
                          <p className="font-medium text-[#720156]">
                            Boutique: +91 78712 07631 • Stitching: +91 63831 63609
                          </p>
                        </div>
                      </div>

                      {/* Right: Clean Minimalist Invoice Meta */}
                      <div className="sm:text-right flex flex-col sm:items-end gap-2">
                        <h3 className="font-serif text-2xl sm:text-[28px] font-bold tracking-[0.06em] text-[#4A0D3F] uppercase leading-none">
                          INVOICE
                        </h3>

                        <div className="inline-flex items-center gap-2">
                          <span className="px-3 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71] font-mono text-xs font-bold text-[#720156] whitespace-nowrap">
                            {activeInvoice.invoiceNumber}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[9.5px] font-bold uppercase tracking-wider border ${
                              activeInvoice.paymentStatus === 'Voided'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {activeInvoice.paymentStatus}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#6F4B62] tabular-nums">
                          {new Date(activeInvoice.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          •{' '}
                          {new Date(activeInvoice.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Relative Invoice Body with Centered Reduced-Opacity Logo Watermark */}
                  <div className="relative overflow-hidden px-6 sm:px-9 py-7 space-y-6 bg-white">
                    {/* Centered Subtle Brand Logo Watermark */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                    >
                      <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-full overflow-hidden opacity-[0.075] border border-[#E2BF71]/40">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/nalmara-logo.jpg"
                          alt=""
                          className="w-full h-full object-cover scale-[1.34]"
                        />
                      </div>
                    </div>

                    {/* Foreground Content */}
                    <div className="relative z-10 space-y-6">
                      {/* Airy 2-Column Metadata Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-2xl bg-[#FFFDF8]/85 border border-[#EFE2C6] p-4 space-y-1.5 backdrop-blur-[1px]">
                          <span className="block text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#9A7228]">
                            Billed To
                          </span>
                          <p className="font-sans font-bold text-base text-[#4A0D3F]">
                            {activeInvoice.customerName}
                          </p>
                          <div className="text-xs text-[#5B4152] space-y-0.5">
                            <p>
                              <span className="font-semibold text-[#4A0D3F]">Phone:</span>{' '}
                              {activeInvoice.customerPhone || 'Counter Walk-in'}
                            </p>
                            {activeInvoice.customerGstin && (
                              <p>
                                <span className="font-semibold text-[#4A0D3F]">GSTIN:</span>{' '}
                                <span className="font-mono">{activeInvoice.customerGstin}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#FFFDF8]/85 border border-[#EFE2C6] p-4 space-y-1.5 backdrop-blur-[1px]">
                          <span className="block text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#9A7228]">
                            Payment &amp; Counter Details
                          </span>
                          <div className="text-xs text-[#5B4152] space-y-1.5 pt-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#4A0D3F]">Handled By</span>
                              <span className="font-medium truncate">
                                {activeInvoice.cashierName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#4A0D3F]">Counter Role</span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#720156]">
                                {activeInvoice.cashierRole}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#4A0D3F]">
                                {activeInvoice.paymentStatus === 'Pending'
                                  ? 'Payment Status'
                                  : 'Payment Mode'}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                                  activeInvoice.paymentStatus === 'Pending'
                                    ? 'bg-purple-100 border-purple-300 text-purple-800'
                                    : 'bg-[#FAF0DD] border-[#E2BF71] text-[#720156]'
                                }`}
                              >
                                {activeInvoice.paymentStatus === 'Pending'
                                  ? 'UNPAID'
                                  : activeInvoice.paymentMethod}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Minimalist Latest-Trend Itemized Table */}
                      <div className="rounded-2xl border border-[#EFE2C6] bg-white/75 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FAF3E6]/90 border-b border-[#E2BF71]/80 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#4A0D3F]">
                              <th className="py-3 px-4 w-12">#</th>
                              <th className="py-3 px-3">Item Description</th>
                              <th className="py-3 px-3 text-center w-16">Qty</th>
                              <th className="py-3 px-3 text-right w-28">Unit Rate</th>
                              <th className="py-3 px-4 text-right w-32">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F2E7CF] text-xs">
                            {activeInvoice.items.map((it, idx) => (
                              <tr key={idx}>
                                <td className="py-3.5 px-4 font-mono text-[11px] font-bold text-[#9A7228]">
                                  {String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="py-3.5 px-3">
                                  <p className="font-sans font-bold text-[13px] text-[#2B1726]">
                                    {it.name}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#720156] bg-[#FAF0DD] px-2 py-0.5 rounded-full">
                                      {it.itemType}
                                    </span>
                                    {it.variantLabel && (
                                      <span className="text-[10px] font-semibold text-[#4A0D3F] bg-[#FFFDF8] border border-[#E2BF71]/70 px-2 py-0.5 rounded-full">
                                        {it.variantLabel}
                                      </span>
                                    )}
                                    {(it.variantSku || it.sku) && (
                                      <span className="font-mono text-[10px] text-[#8A6020]">
                                        SKU: {it.variantSku || it.sku}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 text-center font-bold tabular-nums text-[#2B1726]">
                                  {it.quantity}
                                </td>
                                <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums text-[#5B4152]">
                                  {formatCurrency(it.unitPrice)}
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums font-sans font-bold text-sm text-[#4A0D3F]">
                                  {formatCurrency(it.lineTotal)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Split Footer: Notes + Summary Card */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                        <div className="sm:col-span-6 space-y-3">
                          {activeInvoice.notes ? (
                            <div className="rounded-2xl bg-[#FFFDF8]/85 border border-[#EFE2C6] p-3.5 text-xs">
                              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#9A7228] mb-1">
                                Boutique / Tailoring Notes
                              </span>
                              <p className="text-[#4A3243] leading-relaxed">{activeInvoice.notes}</p>
                            </div>
                          ) : null}

                          <div className="rounded-2xl bg-[#FAF3E6]/65 border border-[#EFE2C6] p-3.5 text-[11px] text-[#5B4152] space-y-1">
                            <p className="font-serif font-bold text-[#4A0D3F]">
                              Atelier Care &amp; Store Hours
                            </p>
                            <p>Open Daily: Monday – Sunday • 9:30 AM – 10:00 PM</p>
                            <p className="text-[10px] text-[#8A6020]">
                              Complimentary fitting adjustments for bespoke stitching orders.
                            </p>
                          </div>

                          <div className="pt-4">
                            <div className="w-48 border-b border-dashed border-[#C8942D] pb-1" />
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6F4B62] mt-1">
                              Authorized Signatory • NALMARA FASHION
                            </p>
                          </div>
                        </div>

                        <div className="sm:col-span-6 rounded-2xl bg-[#FFFDF8]/90 border-[1.5px] border-[#E2BF71] p-4 space-y-2 text-xs">
                          <div className="flex justify-between text-[#5B4152]">
                            <span>Subtotal</span>
                            <span className="font-semibold tabular-nums text-[#2B1726]">
                              {formatCurrency(activeInvoice.subtotal)}
                            </span>
                          </div>
                          {activeInvoice.discountAmount > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>
                                Discount (
                                {activeInvoice.discountType === 'percent'
                                  ? `${activeInvoice.discountValue}%`
                                  : 'Flat'}
                                )
                              </span>
                              <span className="font-semibold tabular-nums">
                                - {formatCurrency(activeInvoice.discountAmount)}
                              </span>
                            </div>
                          )}
                          {activeInvoice.taxAmount > 0 && (
                            <div className="flex justify-between text-[#5B4152]">
                              <span>GST ({activeInvoice.taxRate}%)</span>
                              <span className="font-semibold tabular-nums text-[#2B1726]">
                                {formatCurrency(activeInvoice.taxAmount)}
                              </span>
                            </div>
                          )}
                          {(activeInvoice.advancePaid || 0) > 0 && (
                            <div className="flex justify-between text-emerald-700 font-semibold">
                              <span>
                                Less: Advance Paid
                                {activeInvoice.stitchingOrderNumber
                                  ? ` (${activeInvoice.stitchingOrderNumber})`
                                  : ''}
                              </span>
                              <span className="tabular-nums">
                                - {formatCurrency(activeInvoice.advancePaid || 0)}
                              </span>
                            </div>
                          )}

                          {/* Royal Plum Grand Total Pill */}
                          <div className="mt-2 rounded-xl bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] border border-[#E2BF71] text-[#FCE8A8] px-4 py-3 flex items-center justify-between shadow-sm">
                            <span className="font-sans font-bold text-sm uppercase tracking-wider">
                              {(activeInvoice.advancePaid || 0) > 0 ? 'Net Payable' : 'Grand Total'}
                            </span>
                            <span className="font-sans font-bold text-lg text-white tabular-nums">
                              {formatCurrency(activeInvoice.grandTotal)}
                            </span>
                          </div>

                          {activeInvoice.paymentMethod === 'Cash' && (
                            <div className="pt-1.5 space-y-1 text-[11px] text-[#5B4152]">
                              <div className="flex justify-between">
                                <span>Cash Received</span>
                                <span className="font-semibold tabular-nums">
                                  {formatCurrency(activeInvoice.amountReceived)}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Change Returned</span>
                                <span className="font-semibold tabular-nums">
                                  {formatCurrency(activeInvoice.changeDue)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Minimalist Thank-You Footer */}
                      <div className="pt-4 border-t border-[#EAD9B7] text-center space-y-1">
                        <p className="font-serif font-bold text-sm text-[#4A0D3F]">
                          Thank you for shopping at NALMARA FASHION!
                        </p>
                        <p className="text-[10.5px] text-[#8A6020]">
                          Thoothukudi Flagship Boutique • Instagram: @nalmarafashion
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* --------------------------------------------------------- */
                /* 80MM CLEAN BOUTIQUE THERMAL RECEIPT LAYOUT                */
                /* --------------------------------------------------------- */
                <div className="printable-invoice-area mx-auto max-w-[360px] w-full bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_18px_42px_-12px_rgba(74,13,63,0.2)] overflow-hidden text-[#2B1726] text-[11.5px]">
                  {/* Slim Royal Top Accent Bar */}
                  <div className="h-1 w-full bg-gradient-to-r from-[#4A0D3F] via-[#E2BF71] to-[#720156]" />

                  {/* Neat & Clean White Receipt Header */}
                  <div className="px-5 pt-5 pb-4 text-center border-b border-[#EAD9B7] bg-white">
                    <div className="w-12 h-12 rounded-full overflow-hidden border-[1.5px] border-[#D6B676] bg-[#4D013A] mx-auto shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/nalmara-logo.jpg"
                        alt="NALMARA FASHION"
                        className="w-full h-full object-cover scale-[1.34]"
                      />
                    </div>
                    <div className="mt-2 leading-none">
                      <span className="block font-serif text-lg font-bold tracking-[0.08em] text-[#720156] uppercase">
                        NALMARA
                      </span>
                      <span className="block text-[8.5px] font-sans font-semibold tracking-[0.28em] text-[#A28142] uppercase mt-0.5">
                        FASHION
                      </span>
                    </div>
                    <p className="text-[10px] text-[#5B4152] mt-2 leading-snug">
                      Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi, 628008
                    </p>
                    <p className="text-[10px] text-[#720156] font-medium mt-0.5">
                      +91 78712 07631 • +91 63831 63609
                    </p>
                    <span
                      className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                        activeInvoice.paymentStatus === 'Voided'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {activeInvoice.paymentStatus === 'Voided'
                        ? 'VOIDED RECEIPT'
                        : 'PAID TAX RECEIPT'}
                    </span>
                  </div>

                  {/* Relative Receipt Body with Centered Reduced-Opacity Logo Watermark */}
                  <div className="relative overflow-hidden p-4 sm:p-5 bg-white">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                    >
                      <div className="w-40 h-40 rounded-full overflow-hidden opacity-[0.07]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/nalmara-logo.jpg"
                          alt=""
                          className="w-full h-full object-cover scale-[1.34]"
                        />
                      </div>
                    </div>

                    <div className="relative z-10 space-y-3.5">
                      {/* Clean Key-Value Metadata */}
                      <div className="space-y-1 pb-3 border-b border-dashed border-[#E2BF71] text-[11px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#6F4B62] font-medium">Invoice #</span>
                          <span className="font-mono font-bold text-[#4A0D3F] whitespace-nowrap">
                            {activeInvoice.invoiceNumber}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#6F4B62] font-medium">Date &amp; Time</span>
                          <span className="tabular-nums font-medium text-[#2B1726]">
                            {new Date(activeInvoice.createdAt).toLocaleDateString('en-IN')}{' '}
                            {new Date(activeInvoice.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#6F4B62] font-medium">Customer</span>
                          <span className="font-semibold text-[#2B1726] text-right truncate">
                            {activeInvoice.customerName}
                          </span>
                        </div>
                        {activeInvoice.customerPhone && (
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[#6F4B62] font-medium">Phone</span>
                            <span className="tabular-nums font-medium text-[#2B1726]">
                              {activeInvoice.customerPhone}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#6F4B62] font-medium">Cashier</span>
                          <span className="font-medium text-[#2B1726] text-right truncate">
                            {activeInvoice.cashierName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#6F4B62] font-medium">Payment</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/70 text-[10px] font-bold text-[#720156]">
                            {activeInvoice.paymentMethod}
                          </span>
                        </div>
                      </div>

                      {/* Two-Line-Per-Item Receipt List */}
                      <div className="space-y-2.5 pb-3 border-b border-dashed border-[#E2BF71]">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#9A7228]">
                          <span>Item &amp; Qty × Rate</span>
                          <span>Amount</span>
                        </div>

                        {activeInvoice.items.map((it, idx) => (
                          <div key={idx} className="space-y-0.5">
                            <p className="font-sans font-bold text-xs text-[#2B1726] leading-snug">
                              {it.name}
                            </p>
                            {it.variantLabel && (
                              <p className="text-[10px] font-semibold text-[#720156]">
                                {it.variantLabel}
                              </p>
                            )}
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#6F4B62] tabular-nums">
                                {it.quantity} × {formatCurrency(it.unitPrice)}
                              </span>
                              <span className="font-bold text-[#4A0D3F] tabular-nums">
                                {formatCurrency(it.lineTotal)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Totals Section */}
                      <div className="space-y-1.5 text-[11px]">
                        <div className="flex justify-between text-[#5B4152]">
                          <span>Subtotal</span>
                          <span className="font-semibold tabular-nums text-[#2B1726]">
                            {formatCurrency(activeInvoice.subtotal)}
                          </span>
                        </div>
                        {activeInvoice.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>
                              Discount (
                              {activeInvoice.discountType === 'percent'
                                ? `${activeInvoice.discountValue}%`
                                : 'Flat'}
                              )
                            </span>
                            <span className="font-semibold tabular-nums">
                              - {formatCurrency(activeInvoice.discountAmount)}
                            </span>
                          </div>
                        )}
                        {activeInvoice.taxAmount > 0 && (
                          <div className="flex justify-between text-[#5B4152]">
                            <span>GST ({activeInvoice.taxRate}%)</span>
                            <span className="font-semibold tabular-nums text-[#2B1726]">
                              {formatCurrency(activeInvoice.taxAmount)}
                            </span>
                          </div>
                        )}
                        {(activeInvoice.advancePaid || 0) > 0 && (
                          <div className="flex justify-between text-emerald-700 font-semibold">
                            <span>
                              Less: Advance Paid
                              {activeInvoice.stitchingOrderNumber
                                ? ` (${activeInvoice.stitchingOrderNumber})`
                                : ''}
                            </span>
                            <span className="tabular-nums">
                              - {formatCurrency(activeInvoice.advancePaid || 0)}
                            </span>
                          </div>
                        )}

                        <div className="mt-2 rounded-xl bg-gradient-to-r from-[#4A0D3F] to-[#720156] border border-[#E2BF71] text-[#FCE8A8] px-3.5 py-2.5 flex items-center justify-between">
                          <span className="font-sans font-bold text-xs uppercase tracking-wider">
                            {(activeInvoice.advancePaid || 0) > 0 ? 'Net Payable' : 'Grand Total'}
                          </span>
                          <span className="font-sans font-bold text-base text-white tabular-nums">
                            {formatCurrency(activeInvoice.grandTotal)}
                          </span>
                        </div>

                        {activeInvoice.paymentMethod === 'Cash' && (
                          <div className="pt-1 space-y-0.5 text-[10.5px] text-[#5B4152]">
                            <div className="flex justify-between">
                              <span>Cash Received</span>
                              <span className="tabular-nums font-medium">
                                {formatCurrency(activeInvoice.amountReceived)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Change Returned</span>
                              <span className="tabular-nums font-medium">
                                {formatCurrency(activeInvoice.changeDue)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {activeInvoice.notes && (
                        <p className="pt-2 border-t border-[#EEDDBB] text-[10.5px] text-[#5B4152]">
                          <span className="font-bold text-[#4A0D3F]">Notes:</span>{' '}
                          {activeInvoice.notes}
                        </p>
                      )}

                      <div className="text-center pt-3 border-t border-dashed border-[#E2BF71] space-y-0.5 text-[10.5px] text-[#5B4152]">
                        <p className="font-serif font-bold text-[#4A0D3F]">
                          Thank you for shopping at NALMARA FASHION!
                        </p>
                        <p>Open Daily: Monday – Sunday • 9:30 AM – 10:00 PM</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ================================================================= */}
      {/* SELECT PRODUCT VARIANT MODAL                                      */}
      {/* ================================================================= */}
      {variantModalProduct && (() => {
        const variants = variantModalProduct.variants || [];
        const hasVariants = variants.length > 0;
        const selectedVariant = hasVariants
          ? variants[selectedVariantIdx] || variants[0]
          : undefined;
        const attrOptions = getProductAttributeOptions(variantModalProduct);

        const maxStock = selectedVariant
          ? selectedVariant.stock
          : variantModalProduct.stock;
        const activePrice = selectedVariant?.price ?? variantModalProduct.price;
        const activeImg =
          selectedVariant?.images?.[0] ||
          variantModalProduct.images?.[selectedVariantIdx]?.url ||
          variantModalProduct.images?.[0]?.url;

        const customLabel =
          !hasVariants && attrOptions.length > 0
            ? attrOptions
                .map(([k]) => `${k}: ${selectedAttrValues[k] || ''}`)
                .filter((s) => !s.endsWith(': '))
                .join(' • ')
            : undefined;

        return (
          <div className="fixed inset-0 z-[95] bg-[#1E0017]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:hidden">
            <div className="bg-[#FFFDF9] rounded-[26px] border-2 border-[#E2BF71] shadow-2xl max-w-lg w-full overflow-hidden">
              <div className="px-6 py-4 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex items-center justify-between border-b border-[#E2BF71]">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Select Product Variant</span>
                  </span>
                  <h3 className="font-serif font-bold text-lg text-white mt-0.5 line-clamp-1">
                    {variantModalProduct.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setVariantModalProduct(null)}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] cursor-pointer"
                  aria-label="Close variant selector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-5 text-xs max-h-[78vh] overflow-y-auto">
                {/* Product Summary Header */}
                <div className="flex items-center gap-3.5 rounded-2xl bg-[#FAF3E6]/75 border border-[#E2BF71]/70 p-3.5">
                  <div className="w-16 h-20 rounded-xl bg-white border border-[#E2BF71]/60 overflow-hidden shrink-0">
                    {activeImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeImg}
                        alt={variantModalProduct.name}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#9A7228]">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-sans font-bold text-sm text-[#4A0D3F] line-clamp-2">
                      {variantModalProduct.name}
                    </p>
                    {selectedVariant && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#E2BF71] text-[10.5px] font-bold text-[#720156]">
                        {selectedVariant.attributes?.colorHex && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                            style={{ backgroundColor: selectedVariant.attributes.colorHex }}
                          />
                        )}
                        <span>{formatVariantLabel(selectedVariant)}</span>
                      </div>
                    )}
                    <p className="font-mono text-[10.5px] text-[#8A6020]">
                      SKU: {selectedVariant?.sku || variantModalProduct.sku}
                    </p>
                    <div className="flex items-center gap-2.5">
                      <span className="font-sans font-bold tabular-nums text-base text-[#720156]">
                        {formatCurrency(activePrice)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          maxStock <= 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {maxStock <= 0 ? 'Out of Stock' : `Stock: ${maxStock}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Explicit Variants List */}
                {hasVariants ? (
                  <div className="space-y-2">
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                      Choose Variant ({variants.length})
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {variants.map((v, vIdx) => {
                        const isSelected = vIdx === selectedVariantIdx;
                        const isOut = v.stock <= 0;
                        const colorHex = v.attributes?.colorHex;
                        return (
                          <button
                            key={v._id || v.sku || vIdx}
                            type="button"
                            disabled={isOut}
                            onClick={() => {
                              setSelectedVariantIdx(vIdx);
                              setVariantQty((q) => Math.min(Math.max(1, q), v.stock || 1));
                            }}
                            className={`text-left rounded-2xl p-3 border transition-all flex flex-col justify-between gap-1.5 ${
                              isOut
                                ? 'bg-gray-50 border-gray-200 opacity-50 cursor-not-allowed'
                                : isSelected
                                  ? 'bg-[#FAF0DD] border-2 border-[#720156] shadow-sm cursor-pointer'
                                  : 'bg-white border-[#E2BF71]/80 hover:border-[#720156] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {colorHex && (
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                    style={{ backgroundColor: colorHex }}
                                  />
                                )}
                                <span className="font-sans font-bold text-xs text-[#2B1726] truncate">
                                  {formatVariantLabel(v)}
                                </span>
                              </div>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-[#720156] shrink-0" />
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="font-mono text-[#8A6020]">{v.sku}</span>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#4A0D3F]">
                                  {formatCurrency(v.price)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                                    isOut
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {isOut ? 'Out' : `${v.stock}`}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Attribute Options Fallback */
                  <div className="space-y-3">
                    {attrOptions.map(([attrKey, values]) => (
                      <div key={attrKey} className="space-y-1.5">
                        <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#720156]">
                          Select {attrKey}
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {values.map((val) => {
                            const active = selectedAttrValues[attrKey] === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  setSelectedAttrValues((prev) => ({
                                    ...prev,
                                    [attrKey]: val,
                                  }))
                                }
                                className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-xs'
                                    : 'bg-white text-[#4A0D3F] border-[#E2BF71] hover:border-[#720156]'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quantity Selector */}
                <div className="flex items-center justify-between rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/80 px-4 py-3">
                  <span className="font-sans font-bold text-xs text-[#4A0D3F]">
                    Billing Quantity
                  </span>
                  <div className="flex items-center gap-2 bg-[#FAF3E6] rounded-xl border border-[#E2BF71]/70 p-1">
                    <button
                      type="button"
                      onClick={() => setVariantQty((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg hover:bg-white flex items-center justify-center text-[#4A0D3F] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-bold text-sm text-[#2B1726]">
                      {variantQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setVariantQty((q) => Math.min(Math.max(1, maxStock), q + 1))
                      }
                      className="w-7 h-7 rounded-lg hover:bg-white flex items-center justify-center text-[#4A0D3F] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setVariantModalProduct(null)}
                    className="px-5 py-2.5 rounded-full border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={maxStock <= 0}
                    onClick={() => {
                      addProductToBill(
                        variantModalProduct,
                        selectedVariant,
                        customLabel,
                        variantQty
                      );
                      setVariantModalProduct(null);
                    }}
                    className="royal-btn-shine px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Bill ({formatCurrency(activePrice * variantQty)})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {/* ================================================================= */}
      {/* DELETE INVOICE CONFIRMATION MODAL                                 */}
      {/* ================================================================= */}
      {deleteInvoiceTarget && (
        <div className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">
              Delete Invoice {deleteInvoiceTarget.invoiceNumber}?
            </h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              This will permanently remove{' '}
              <strong>{deleteInvoiceTarget.invoiceNumber}</strong> (
              {deleteInvoiceTarget.customerName} •{' '}
              {formatCurrency(deleteInvoiceTarget.grandTotal)}) from Invoice History.
              {deleteInvoiceTarget.paymentStatus !== 'Voided'
                ? ' Linked product stock will be restored automatically.'
                : ''}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteInvoiceTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingInvoice}
                onClick={handleDeleteInvoice}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isDeletingInvoice ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
