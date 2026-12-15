'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/utils';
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
} from '../../types';

const STITCHING_POS_PRESETS = [
  { id: 'preset-prepleating', name: 'Saree Pre-Pleating & Box Folding', price: 350 },
  { id: 'preset-normal-blouse', name: 'Normal Blouse Stitching', price: 450 },
  { id: 'preset-trending-blouse', name: 'Trending Princess Cut Blouse', price: 750 },
  { id: 'preset-aari-blouse', name: 'Bridal Aari Work Blouse', price: 1800 },
  { id: 'preset-fall-pico', name: 'Saree Fall & Pico Finishing', price: 250 },
  { id: 'preset-alteration', name: 'Custom Fit / Saree Alteration', price: 200 },
];

export default function BillingPOSPage() {
  const { user } = useAdminAuthStore();
  const { categories: stitchingCategories, fetchCategories: fetchStitchingCategories } =
    useStitchingStore();

  const canVoidInvoices = user?.role === 'admin' || user?.role === 'manager';

  // Active Page View Tab
  const [activeTab, setActiveTab] = useState<'pos' | 'history'>('pos');
  const [pickerTab, setPickerTab] = useState<'products' | 'stitching' | 'custom'>('products');

  // Data States
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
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
  const [customItemName, setCustomItemName] = useState('');
  const [customItemQty, setCustomItemQty] = useState(1);
  const [customItemPrice, setCustomItemPrice] = useState<number>(0);

  // Active Bill State
  const [cartItems, setCartItems] = useState<BillItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [billNotes, setBillNotes] = useState('');
  const [discountType, setDiscountType] = useState<BillDiscountType>('flat');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [taxRate, setTaxRate] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<BillPaymentMethod>('Cash');
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [isSubmittingBill, setIsSubmittingBill] = useState(false);

  // Invoice History Filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState<'all' | BillPaymentMethod>('all');

  // Printable Invoice Modal State
  const [activeInvoice, setActiveInvoice] = useState<BillInvoice | null>(null);
  const [printFormat, setPrintFormat] = useState<'a4' | 'thermal'>('a4');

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

  useEffect(() => {
    fetchProducts();
    fetchInvoices();
    fetchStitchingCategories();
  }, [fetchProducts, fetchInvoices, fetchStitchingCategories]);

  // Filtered Product Picker
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q))
    );
  }, [products, productSearch]);

  // Combined Stitching POS Choices (categories + quick presets)
  const stitchingChoices = useMemo(() => {
    const fromStore = stitchingCategories
      .filter((c) => c.isActive)
      .map((c) => ({
        id: `cat-${c.slug}`,
        name: c.name,
        price: c.basePrice > 0 ? c.basePrice : 450,
      }));
    const existingNames = new Set(fromStore.map((s) => s.name.toLowerCase()));
    const extraPresets = STITCHING_POS_PRESETS.filter(
      (p) => !existingNames.has(p.name.toLowerCase())
    );
    return [...fromStore, ...extraPresets];
  }, [stitchingCategories]);

  // Add Product to Active Bill
  const addProductToBill = (prod: Product) => {
    if (prod.stock <= 0) {
      toast.error(`${prod.name} is currently out of stock.`);
      return;
    }

    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) => it.itemType === 'product' && it.productId === prod._id
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        const curr = next[existingIdx];
        if (curr.quantity + 1 > prod.stock) {
          toast.error(`Only ${prod.stock} units left in stock for ${prod.name}`);
          return prev;
        }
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
          itemType: 'product',
          productId: prod._id,
          sku: prod.sku,
          name: prod.name,
          quantity: 1,
          unitPrice: prod.price,
          lineTotal: prod.price,
        },
      ];
    });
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

  // Add Custom Walk-in Item
  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customItemName.trim()) {
      toast.error('Please enter item description');
      return;
    }
    const qty = Math.max(1, Number(customItemQty) || 1);
    const price = Math.max(0, Number(customItemPrice) || 0);
    setCartItems((prev) => [
      ...prev,
      {
        itemType: 'custom',
        name: customItemName.trim(),
        quantity: qty,
        unitPrice: price,
        lineTotal: Math.round(qty * price * 100) / 100,
      },
    ]);
    setCustomItemName('');
    setCustomItemQty(1);
    setCustomItemPrice(0);
    toast.success('Custom item added to bill');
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
        if (prod && newQty > prod.stock) {
          toast.error(`Only ${prod.stock} units available in stock.`);
          return prev;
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

  const clearCart = () => {
    setCartItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerGstin('');
    setBillNotes('');
    setDiscountValue(0);
    setTaxRate(0);
    setPaymentMethod('Cash');
    setAmountReceived('');
  };

  // Totals Calculation
  const subtotal = useMemo(
    () => Math.round(cartItems.reduce((acc, it) => acc + it.lineTotal, 0) * 100) / 100,
    [cartItems]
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
  const grandTotal = Math.round((taxableAmount + taxAmount) * 100) / 100;

  const parsedTendered = parseFloat(amountReceived);
  const cashChangeDue =
    paymentMethod === 'Cash' && !Number.isNaN(parsedTendered) && parsedTendered > 0
      ? Math.round(Math.max(0, parsedTendered - grandTotal) * 100) / 100
      : 0;

  const handleGenerateBill = async () => {
    if (cartItems.length === 0) {
      toast.error('Add at least one product, stitching service, or custom item first.');
      return;
    }

    setIsSubmittingBill(true);
    try {
      const payload = {
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim(),
        items: cartItems,
        discountType,
        discountValue,
        taxRate,
        paymentMethod,
        amountReceived:
          paymentMethod === 'Cash' && !Number.isNaN(parsedTendered) && parsedTendered > 0
            ? parsedTendered
            : grandTotal,
        paymentStatus: 'Paid',
        notes: billNotes.trim(),
      };

      const res = await api.post('/billing/invoices', payload);
      if (res.data?.success && res.data.data?.invoice) {
        const created: BillInvoice = res.data.data.invoice;
        toast.success(`Invoice ${created.invoiceNumber} generated!`);
        setActiveInvoice(created);
        clearCart();
        await Promise.all([fetchInvoices(), fetchProducts()]);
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
        await Promise.all([fetchInvoices(), fetchProducts()]);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not void invoice');
    }
  };

  // Filtered Invoice History
  const filteredInvoices = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (historyPaymentFilter !== 'all' && inv.paymentMethod !== historyPaymentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone && inv.customerPhone.toLowerCase().includes(q)) ||
        inv.cashierName.toLowerCase().includes(q)
      );
    });
  }, [invoices, historySearch, historyPaymentFilter]);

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
            <div className="flex items-center gap-2">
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
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                  activeTab === 'history'
                    ? 'bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border-[#FFFDF9] shadow-md'
                    : 'bg-white/10 hover:bg-white/20 text-[#FCE8A8] border-[#E2BF71]/70'
                }`}
              >
                <History className="w-4 h-4" />
                <span>Invoice History ({invoices.length})</span>
              </button>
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
            <p className="mt-2 text-2xl sm:text-3xl font-serif font-bold text-[#4A0D3F]">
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
            <p className="mt-2 text-2xl sm:text-3xl font-serif font-bold text-[#4A0D3F]">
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
            <p className="mt-2 text-2xl sm:text-3xl font-serif font-bold text-emerald-700">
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
            <p className="mt-2 text-2xl sm:text-3xl font-serif font-bold text-[#720156]">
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-serif font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-serif font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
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
                    onClick={() => setPickerTab('custom')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-serif font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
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
                        const outOfStock = prod.stock <= 0;
                        const mainImg = prod.images?.[0]?.url;
                        return (
                          <button
                            key={prod._id}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => addProductToBill(prod)}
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
                                <p className="font-serif font-bold text-xs text-[#2B1726] group-hover:text-[#720156] line-clamp-2 leading-snug">
                                  {prod.name}
                                </p>
                                {prod.sku && (
                                  <span className="inline-block font-mono text-[10px] text-[#8A6020] mt-0.5">
                                    {prod.sku}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-[#EEDDBB]/50">
                              <span className="font-serif font-bold text-sm text-[#4A0D3F]">
                                {formatCurrency(prod.price)}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  outOfStock
                                    ? 'bg-rose-100 text-rose-700'
                                    : prod.stock <= 5
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {outOfStock ? 'Out' : `Stock: ${prod.stock}`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Picker Tab 2: Stitching Services */}
              {pickerTab === 'stitching' && (
                <div className="p-4 sm:p-5 space-y-3">
                  <p className="text-xs text-[#5B4152]">
                    Tap any tailoring service to add it to the bill. You can adjust the exact agreed tailoring fee directly inside the bill cart.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
                    {stitchingChoices.map((srv) => (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => addStitchingToBill(srv.name, srv.price)}
                        className="text-left rounded-2xl bg-[#FFFDF8] border border-[#E2BF71]/80 hover:border-[#720156] hover:shadow-md p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#720156] to-[#3D0231] text-[#FCE8A8] flex items-center justify-center shrink-0">
                            <Scissors className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif font-bold text-xs text-[#2B1726] group-hover:text-[#720156] truncate">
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
                    ))}
                  </div>
                </div>
              )}

              {/* Picker Tab 3: Custom Walk-in Item */}
              {pickerTab === 'custom' && (
                <form onSubmit={handleAddCustomItem} className="p-5 sm:p-6 space-y-4">
                  <p className="text-xs text-[#5B4152]">
                    Add any manual item, fabric cut, dupatta, embroidery add-on, or bespoke tailoring charge directly to the invoice.
                  </p>
                  <div>
                    <label className="block font-serif font-bold text-xs text-[#4A0D3F] mb-1.5">
                      Item / Service Description *
                    </label>
                    <input
                      type="text"
                      required
                      value={customItemName}
                      onChange={(e) => setCustomItemName(e.target.value)}
                      placeholder="e.g. Custom Kundan Stone Tassels & Finishing"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-medium text-[#2B1726] focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-serif font-bold text-xs text-[#4A0D3F] mb-1.5">
                        Quantity *
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={customItemQty}
                        onChange={(e) => setCustomItemQty(Number(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                    <div>
                      <label className="block font-serif font-bold text-xs text-[#4A0D3F] mb-1.5">
                        Unit Price (₹) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={customItemPrice}
                        onChange={(e) => setCustomItemPrice(Number(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2BF71] text-xs font-bold text-[#2B1726] focus:outline-none focus:border-[#720156]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="royal-btn-shine px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-serif font-bold uppercase tracking-wider shadow-md cursor-pointer inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Item to Bill</span>
                  </button>
                </form>
              )}
            </div>

            {/* RIGHT 5 COLS: Active Bill & Checkout */}
            <div className="xl:col-span-5 bg-white rounded-[26px] border-[1.5px] border-[#E2BF71] shadow-[0_18px_45px_-10px_rgba(74,13,63,0.18)] overflow-hidden">
              <div className="p-4 sm:p-5 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] border-b border-[#E2BF71] flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#FCE8A8]" />
                  <h2 className="font-serif font-bold text-base">Current Counter Bill</h2>
                </div>
                {cartItems.length > 0 && (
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
                    cartItems.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="rounded-xl bg-white border border-[#EEDDBB] p-2.5 flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-serif font-bold text-xs text-[#2B1726] leading-snug">
                              {item.name}
                            </p>
                            <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-[#9A7228]">
                              {item.itemType}
                            </span>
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

                          <span className="font-serif font-bold text-xs text-[#2B1726] min-w-[64px] text-right">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    ))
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

                {/* Optional GSTIN & Bill Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={customerGstin}
                    onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                    placeholder="Customer GSTIN (Optional)"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/70 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                  <input
                    type="text"
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                    placeholder="Bill note / alteration ref..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#E2BF71]/70 text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                  />
                </div>

                {/* Payment Method Pills */}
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
                        <span className="font-serif font-bold text-sm text-emerald-800">
                          {formatCurrency(cashChangeDue)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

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
                  <div className="pt-2 border-t border-[#E2BF71]/60 flex justify-between items-baseline">
                    <span className="font-serif font-bold text-sm text-[#4A0D3F]">Grand Total</span>
                    <span className="font-serif font-bold text-xl text-[#720156]">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmittingBill || cartItems.length === 0}
                  onClick={handleGenerateBill}
                  className="royal-btn-shine w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] hover:brightness-110 text-[#FCE8A8] border-[1.5px] border-[#E7C065] font-serif font-bold text-xs sm:text-sm uppercase tracking-[0.16em] shadow-[0_12px_28px_rgba(92,8,72,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmittingBill ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating Invoice...</span>
                    </>
                  ) : (
                    <>
                      <Printer className="w-4 h-4" />
                      <span>Generate Bill &amp; Print</span>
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-serif font-bold cursor-pointer border transition-all ${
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
                    No invoices found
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
                              <p className="font-serif font-bold text-[#2B1726]">
                                {inv.customerName}
                              </p>
                              {inv.customerPhone && (
                                <p className="text-[10.5px] text-[#9A7228]">{inv.customerPhone}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#5B4152]">
                              {inv.items.length} line(s)
                            </td>
                            <td className="py-3.5 px-4 font-serif font-bold text-sm text-[#4A0D3F]">
                              {formatCurrency(inv.grandTotal)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#FAF0DD] text-[#720156] border border-[#E2BF71]/60 text-[10px] font-bold">
                                {inv.paymentMethod}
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
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {isVoided ? (
                                  <Ban className="w-3 h-3" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                <span>{inv.paymentStatus}</span>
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
                                {canVoidInvoices && !isVoided && (
                                  <button
                                    type="button"
                                    onClick={() => handleVoidInvoice(inv)}
                                    className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Void Invoice"
                                  >
                                    <Ban className="w-4 h-4" />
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
      {/* PRINTABLE INVOICE MODAL (A4 / 80MM THERMAL)                       */}
      {/* ================================================================= */}
      {activeInvoice && (
        <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0">
          <div className="bg-white rounded-3xl border-2 border-[#E2BF71] shadow-2xl max-w-2xl w-full overflow-hidden print:border-0 print:shadow-none print:max-w-full print:rounded-none">
            {/* Modal Controls Bar (Hidden in Print) */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-white flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrintFormat('a4')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    printFormat === 'a4'
                      ? 'bg-[#FCE8A8] text-[#3D0231]'
                      : 'bg-white/10 text-[#FCE8A8]'
                  }`}
                >
                  A4 Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setPrintFormat('thermal')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    printFormat === 'thermal'
                      ? 'bg-[#FCE8A8] text-[#3D0231]'
                      : 'bg-white/10 text-[#FCE8A8]'
                  }`}
                >
                  80mm Thermal
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveInvoice(null)}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FCE8A8] cursor-pointer"
                  aria-label="Close invoice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Paper Area */}
            <div className="p-5 sm:p-7 bg-[#FAF3E6]/40 max-h-[78vh] overflow-y-auto print:p-0 print:bg-white print:max-h-none print:overflow-visible">
              <div
                className={`printable-invoice-area mx-auto bg-white border border-[#E2BF71] rounded-2xl p-6 text-[#2B1726] ${
                  printFormat === 'thermal' ? 'max-w-[320px] text-[11px] font-mono' : 'w-full text-xs'
                }`}
              >
                {/* Boutique Header */}
                <div className="text-center border-b-2 border-dashed border-[#E2BF71] pb-4 mb-4">
                  <h3 className="font-serif font-bold text-xl text-[#4A0D3F] tracking-wide">
                    NALMARA FASHION
                  </h3>
                  <p className="text-[11px] text-[#5B4152] mt-0.5">
                    Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi, 628008
                  </p>
                  <p className="text-[11px] text-[#5B4152]">
                    Boutique: +91 78712 07631 • Stitching: +91 63831 63609
                  </p>
                  {activeInvoice.paymentStatus === 'Voided' && (
                    <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px] uppercase">
                      VOIDED INVOICE
                    </span>
                  )}
                </div>

                {/* Invoice Metadata */}
                <div className="grid grid-cols-2 gap-2 pb-3 mb-3 border-b border-[#EEDDBB]">
                  <div>
                    <p>
                      <span className="font-bold">Invoice #:</span> {activeInvoice.invoiceNumber}
                    </p>
                    <p>
                      <span className="font-bold">Customer:</span> {activeInvoice.customerName}
                    </p>
                    {activeInvoice.customerPhone && (
                      <p>
                        <span className="font-bold">Phone:</span> {activeInvoice.customerPhone}
                      </p>
                    )}
                    {activeInvoice.customerGstin && (
                      <p>
                        <span className="font-bold">GSTIN:</span> {activeInvoice.customerGstin}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p>
                      <span className="font-bold">Date:</span>{' '}
                      {new Date(activeInvoice.createdAt).toLocaleDateString('en-IN')}
                    </p>
                    <p>
                      <span className="font-bold">Time:</span>{' '}
                      {new Date(activeInvoice.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    <p>
                      <span className="font-bold">Cashier:</span> {activeInvoice.cashierName}
                    </p>
                    <p>
                      <span className="font-bold">Mode:</span> {activeInvoice.paymentMethod}
                    </p>
                  </div>
                </div>

                {/* Itemized Table */}
                <table className="w-full text-left border-collapse mb-4">
                  <thead>
                    <tr className="border-b border-[#E2BF71] text-[#4A0D3F]">
                      <th className="py-1.5">Item</th>
                      <th className="py-1.5 text-center">Qty</th>
                      <th className="py-1.5 text-right">Rate</th>
                      <th className="py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEDDBB]/60">
                    {activeInvoice.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-2 font-medium">{it.name}</td>
                        <td className="py-2 text-center">{it.quantity}</td>
                        <td className="py-2 text-right">{formatCurrency(it.unitPrice)}</td>
                        <td className="py-2 text-right font-bold">
                          {formatCurrency(it.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totals */}
                <div className="border-t-2 border-dashed border-[#E2BF71] pt-3 space-y-1">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCurrency(activeInvoice.subtotal)}</span>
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
                      <span>- {formatCurrency(activeInvoice.discountAmount)}</span>
                    </div>
                  )}
                  {activeInvoice.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>GST ({activeInvoice.taxRate}%)</span>
                      <span>{formatCurrency(activeInvoice.taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-serif font-bold text-[#4A0D3F] pt-1.5 border-t border-[#EEDDBB]">
                    <span>Grand Total</span>
                    <span>{formatCurrency(activeInvoice.grandTotal)}</span>
                  </div>
                  {activeInvoice.paymentMethod === 'Cash' && (
                    <>
                      <div className="flex justify-between text-[11px] text-[#5B4152]">
                        <span>Cash Received</span>
                        <span>{formatCurrency(activeInvoice.amountReceived)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] text-[#5B4152]">
                        <span>Change Returned</span>
                        <span>{formatCurrency(activeInvoice.changeDue)}</span>
                      </div>
                    </>
                  )}
                </div>

                {activeInvoice.notes && (
                  <p className="mt-3 pt-2 border-t border-[#EEDDBB] text-[11px] text-[#5B4152]">
                    <span className="font-bold">Notes:</span> {activeInvoice.notes}
                  </p>
                )}

                <div className="text-center mt-5 pt-3 border-t border-dashed border-[#E2BF71] text-[11px] text-[#5B4152]">
                  <p className="font-serif font-bold text-[#4A0D3F]">
                    Thank you for shopping at NALMARA FASHION!
                  </p>
                  <p>Open Daily: Monday – Sunday • 9:30 AM – 10:00 PM</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
