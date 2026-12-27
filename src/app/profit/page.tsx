'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  ShoppingBag,
  Receipt,
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  Save,
  Check,
  AlertTriangle,
  Package,
  RefreshCw,
  Calendar,
  Tag,
  Layers,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';
import { PremiumLoader } from '../../components/ui/PremiumLoader';
import {
  ProfitReportOrder,
  ProfitReportProduct,
  ProfitReportSummary,
} from '../../types';

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const escapeCsvCell = (value: unknown): string => {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
};

const EMPTY_SUMMARY: ProfitReportSummary = {
  totalOrdersCount: 0,
  activeOrdersCount: 0,
  cancelledOrdersCount: 0,
  onlineOrdersCount: 0,
  posBillsCount: 0,
  totalSaleAmount: 0,
  totalPurchaseCost: 0,
  totalProfit: 0,
  overallMarginPercent: 0,
  profitableOrdersCount: 0,
  lossOrdersCount: 0,
  ordersMissingCostCount: 0,
  productsTotalCount: 0,
  productsWithCostCount: 0,
  productsMissingCostCount: 0,
};

export default function AdminProfitCostingPage() {
  const [activeTab, setActiveTab] = useState<'orders' | 'products'>('orders');
  const [isLoading, setIsLoading] = useState(true);
  const [summary, setSummary] = useState<ProfitReportSummary>(EMPTY_SUMMARY);
  const [saleOrders, setSaleOrders] = useState<ProfitReportOrder[]>([]);
  const [products, setProducts] = useState<ProfitReportProduct[]>([]);

  // Order Profit Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'online' | 'pos'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});

  // Product Purchase Cost Editor States
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [missingCostOnly, setMissingCostOnly] = useState(false);
  const [draftCosts, setDraftCosts] = useState<Record<string, string>>({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);

  const fetchProfitReport = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/admin/profit-report');
      if (res.data?.success && res.data.data) {
        const data = res.data.data;
        const incomingOrders: ProfitReportOrder[] = (
          Array.isArray(data.saleOrders) ? data.saleOrders : []
        )
          .map((order: ProfitReportOrder) => {
            if (order.channel !== 'pos') return order;
            const productItems = (order.items || []).filter(
              (it) => it.itemType === 'product' || it.itemType === 'custom'
            );
            if (productItems.length === 0) return null;
            if (productItems.length === (order.items || []).length) return order;

            const grossSaleAmount = round2(
              productItems.reduce((sum, it) => sum + (Number(it.lineSaleTotal) || 0), 0)
            );
            const discountAmount =
              order.grossSaleAmount > 0
                ? round2(order.discountAmount * (grossSaleAmount / order.grossSaleAmount))
                : 0;
            const netSaleAmount = round2(Math.max(0, grossSaleAmount - discountAmount));
            const totalPurchaseCost = round2(
              productItems.reduce((sum, it) => sum + (Number(it.linePurchaseCost) || 0), 0)
            );
            const profit = order.isCancelled
              ? 0
              : round2(netSaleAmount - totalPurchaseCost);
            const marginPercent =
              !order.isCancelled && netSaleAmount > 0
                ? round2((profit / netSaleAmount) * 100)
                : 0;

            return {
              ...order,
              items: productItems,
              itemsCount: productItems.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0),
              grossSaleAmount,
              discountAmount,
              netSaleAmount,
              totalPurchaseCost,
              profit,
              marginPercent,
              hasMissingCost: productItems.some((it) => it.costMissing),
            };
          })
          .filter((o: ProfitReportOrder | null): o is ProfitReportOrder => o !== null);
        const incomingProducts: ProfitReportProduct[] = Array.isArray(data.products)
          ? data.products
          : [];

        const activeProductOrders = incomingOrders.filter((o) => !o.isCancelled);
        const totalSaleAmount = round2(
          activeProductOrders.reduce((s, o) => s + o.netSaleAmount, 0)
        );
        const totalPurchaseCost = round2(
          activeProductOrders.reduce((s, o) => s + o.totalPurchaseCost, 0)
        );
        const totalProfit = round2(totalSaleAmount - totalPurchaseCost);
        const overallMarginPercent =
          totalSaleAmount > 0 ? round2((totalProfit / totalSaleAmount) * 100) : 0;
        const productsWithCostCount = incomingProducts.filter((p) => p.hasCost).length;

        setSummary({
          ...(data.summary || EMPTY_SUMMARY),
          totalOrdersCount: incomingOrders.length,
          activeOrdersCount: activeProductOrders.length,
          cancelledOrdersCount: incomingOrders.length - activeProductOrders.length,
          onlineOrdersCount: activeProductOrders.filter((o) => o.channel === 'online').length,
          posBillsCount: activeProductOrders.filter((o) => o.channel === 'pos').length,
          totalSaleAmount,
          totalPurchaseCost,
          totalProfit,
          overallMarginPercent,
          profitableOrdersCount: activeProductOrders.filter((o) => o.profit >= 0).length,
          lossOrdersCount: activeProductOrders.filter((o) => o.profit < 0).length,
          ordersMissingCostCount: activeProductOrders.filter((o) => o.hasMissingCost).length,
          productsTotalCount: incomingProducts.length,
          productsWithCostCount,
          productsMissingCostCount: incomingProducts.length - productsWithCostCount,
        });
        setSaleOrders(incomingOrders);
        setProducts(incomingProducts);

        const initialDrafts: Record<string, string> = {};
        for (const p of incomingProducts) {
          initialDrafts[p._id] = p.costPrice > 0 ? String(p.costPrice) : '';
        }
        setDraftCosts(initialDrafts);
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load profit & costing report');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfitReport();
  }, [fetchProfitReport]);

  // Order filtering & live filtered totals
  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return saleOrders.filter((order) => {
      if (!includeCancelled && order.isCancelled) return false;
      if (channelFilter !== 'all' && order.channel !== channelFilter) return false;

      if (fromDate || toDate) {
        const dStr = new Date(order.createdAt).toISOString().slice(0, 10);
        if (fromDate && dStr < fromDate) return false;
        if (toDate && dStr > toDate) return false;
      }

      if (q) {
        const matchesOrder =
          order.orderNumber.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.customerPhone.toLowerCase().includes(q);
        const matchesItem = order.items.some(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            (it.sku && it.sku.toLowerCase().includes(q))
        );
        if (!matchesOrder && !matchesItem) return false;
      }

      return true;
    });
  }, [saleOrders, orderSearch, channelFilter, fromDate, toDate, includeCancelled]);

  const filteredOrderTotals = useMemo(() => {
    const active = filteredOrders.filter((o) => !o.isCancelled);
    const totalSale = round2(active.reduce((s, o) => s + o.netSaleAmount, 0));
    const totalCost = round2(active.reduce((s, o) => s + o.totalPurchaseCost, 0));
    const totalProfit = round2(totalSale - totalCost);
    const margin = totalSale > 0 ? round2((totalProfit / totalSale) * 100) : 0;
    return { count: active.length, totalSale, totalCost, totalProfit, margin };
  }, [filteredOrders]);

  const toggleOrderExpand = (id: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allFilteredExpanded =
    filteredOrders.length > 0 && filteredOrders.every((o) => expandedOrderIds[o._id]);

  const toggleExpandAll = () => {
    if (allFilteredExpanded) {
      setExpandedOrderIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const o of filteredOrders) next[o._id] = true;
      setExpandedOrderIds(next);
    }
  };

  // Product Purchase Cost filtering & dirty detection
  const productCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.categoryName) set.add(p.categoryName);
    }
    return Array.from(set).sort();
  }, [products]);

  const isProductDirty = useCallback(
    (prod: ProfitReportProduct): boolean => {
      const raw = draftCosts[prod._id] ?? '';
      const parsed = raw.trim() === '' ? 0 : round2(Math.max(0, Number(raw) || 0));
      return Math.abs(parsed - round2(prod.costPrice)) > 0.001;
    },
    [draftCosts]
  );

  const dirtyProducts = useMemo(
    () => products.filter((p) => isProductDirty(p)),
    [products, isProductDirty]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryName !== categoryFilter) return false;
      if (missingCostOnly && p.costPrice > 0) return false;
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [products, productSearch, categoryFilter, missingCostOnly]);

  const saveProductCostsBatch = async (targets: ProfitReportProduct[], singleId?: string) => {
    if (targets.length === 0) return;

    const updates = targets.map((p) => {
      const raw = draftCosts[p._id] ?? '';
      const val = raw.trim() === '' ? 0 : round2(Math.max(0, Number(raw) || 0));
      return { productId: p._id, costPrice: val };
    });

    try {
      if (singleId) {
        setSavingProductId(singleId);
      } else {
        setIsSavingAll(true);
      }

      const res = await api.patch('/admin/products/costs', { updates });
      if (res.data?.success) {
        toast.success(
          singleId
            ? 'Purchase cost saved & order profits recalculated'
            : `Saved purchase cost for ${updates.length} products`
        );
        await fetchProfitReport();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to update purchase cost');
    } finally {
      setSavingProductId(null);
      setIsSavingAll(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      toast.error('No orders to export');
      return;
    }

    const headers = [
      'Order / Invoice #',
      'Channel',
      'Date',
      'Customer',
      'Order Status',
      'Payment Status',
      'Items Count',
      'Products',
      'Purchase Cost (INR)',
      'Gross Sale (INR)',
      'Discount (INR)',
      'Net Sale (INR)',
      'Profit / Loss (INR)',
      'Margin (%)',
    ];

    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.channel === 'online' ? 'Online Order' : 'POS Billing',
      new Date(o.createdAt).toISOString().slice(0, 10),
      o.customerName,
      o.orderStatus,
      o.paymentStatus,
      o.itemsCount,
      o.items.map((it) => `${it.name} x${it.quantity}`).join(' | '),
      o.totalPurchaseCost.toFixed(2),
      o.grossSaleAmount.toFixed(2),
      o.discountAmount.toFixed(2),
      o.netSaleAmount.toFixed(2),
      o.profit.toFixed(2),
      o.marginPercent.toFixed(1),
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nalmara-order-profit-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Profit report exported to CSV');
  };

  if (isLoading) {
    return (
      <PremiumLoader
        title="Calculating Readymade Product Profit..."
        subtitle="Comparing purchase cost vs sale price across all readymade products, online orders, and product POS bills."
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <AdminPageBanner
        badge="READYMADE PRODUCT PROFITABILITY"
        title="Readymade"
        titleHighlight="Profit"
        countBadge={`${summary.activeOrdersCount} Product Orders`}
        subtitle="Manage purchase costs across all readymade products and track exact profit across online orders and product POS sales (excluding stitching POS)."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() =>
                setActiveTab(activeTab === 'orders' ? 'products' : 'orders')
              }
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-[#E2BF71]/60 text-[#FFF4D6] text-xs font-semibold transition-all inline-flex items-center gap-2"
            >
              {activeTab === 'orders' ? (
                <>
                  <Tag className="w-3.5 h-3.5 text-[#FCE8A8]" />
                  Set Product Purchase Costs
                </>
              ) : (
                <>
                  <TrendingUp className="w-3.5 h-3.5 text-[#FCE8A8]" />
                  View Order Profit Ledger
                </>
              )}
            </button>
            <button
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-[#E2BF71]/50 text-white text-xs font-semibold transition-all inline-flex items-center gap-2"
            >
              <Download className="w-3.5 h-3.5 text-[#FCE8A8]" />
              Export CSV
            </button>
            <button
              onClick={fetchProfitReport}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-[#E2BF71]/50 text-[#FCE8A8] transition-all"
              title="Refresh Profit Data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        }
      />

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#FFFDF8] border border-[#E2BF71]/70 rounded-2xl p-5 shadow-[0_10px_28px_-14px_rgba(61,2,49,0.2)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Total Net Sale Value
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71]/70 flex items-center justify-center text-[#720156]">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#4A0D3F]">
            {formatCurrency(summary.totalSaleAmount)}
          </p>
          <p className="text-[11px] text-[#6F4B62] mt-1.5">
            Online: <strong className="text-[#4A0D3F]">{summary.onlineOrdersCount}</strong> orders • POS:{' '}
            <strong className="text-[#4A0D3F]">{summary.posBillsCount}</strong> bills
          </p>
        </div>

        <div className="bg-[#FFFDF8] border border-[#E2BF71]/70 rounded-2xl p-5 shadow-[0_10px_28px_-14px_rgba(61,2,49,0.2)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Total Purchase Cost
            </span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#2B1726]">
            {formatCurrency(summary.totalPurchaseCost)}
          </p>
          <p className="text-[11px] text-[#6F4B62] mt-1.5">
            Cost of goods across {summary.activeOrdersCount} active orders
          </p>
        </div>

        <div
          className={`border rounded-2xl p-5 shadow-[0_10px_28px_-14px_rgba(61,2,49,0.2)] ${
            summary.totalProfit >= 0
              ? 'bg-emerald-50/60 border-emerald-300/80'
              : 'bg-rose-50/70 border-rose-300/80'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A0D3F]">
              Total Net Profit
            </span>
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                summary.totalProfit >= 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {summary.totalProfit >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
            </span>
          </div>
          <p
            className={`text-2xl font-serif font-bold ${
              summary.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {summary.totalProfit >= 0 ? '+' : ''}
            {formatCurrency(summary.totalProfit)}
          </p>
          <p className="text-[11px] text-[#4A0D3F] mt-1.5">
            Overall Margin:{' '}
            <strong
              className={summary.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}
            >
              {summary.overallMarginPercent.toFixed(1)}%
            </strong>{' '}
            • {summary.profitableOrdersCount} Profit / {summary.lossOrdersCount} Loss
          </p>
        </div>

        <div className="bg-[#FFFDF8] border border-[#E2BF71]/70 rounded-2xl p-5 shadow-[0_10px_28px_-14px_rgba(61,2,49,0.2)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F4B62]">
              Product Cost Coverage
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#FAF3E6] border border-[#E2BF71]/70 flex items-center justify-center text-[#720156]">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#4A0D3F]">
            {summary.productsWithCostCount}{' '}
            <span className="text-sm font-sans font-semibold text-[#6F4B62]">
              / {summary.productsTotalCount} Products
            </span>
          </p>
          {summary.productsMissingCostCount > 0 ? (
            <button
              onClick={() => {
                setActiveTab('products');
                setMissingCostOnly(true);
              }}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-[#720156] underline underline-offset-2"
            >
              <AlertTriangle className="w-3 h-3" />
              {summary.productsMissingCostCount} products missing purchase cost
            </button>
          ) : (
            <p className="text-[11px] text-emerald-700 font-semibold mt-1.5 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> All catalog products have purchase cost
            </p>
          )}
        </div>
      </div>

      {/* Primary View Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF8] border border-[#E2BF71]/75 rounded-2xl p-2 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 ${
              activeTab === 'orders'
                ? 'bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FFF4D6] shadow-md'
                : 'text-[#5B2E48] hover:bg-[#FAF3E6]'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Order-by-Order Sale Profit ({summary.totalOrdersCount})
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 ${
              activeTab === 'products'
                ? 'bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FFF4D6] shadow-md'
                : 'text-[#5B2E48] hover:bg-[#FAF3E6]'
            }`}
          >
            <Tag className="w-4 h-4" />
            All Products Purchase Cost ({products.length})
            {summary.productsMissingCostCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-200 text-amber-900 font-bold">
                {summary.productsMissingCostCount} missing
              </span>
            )}
          </button>
        </div>

        {activeTab === 'products' && dirtyProducts.length > 0 && (
          <button
            onClick={() => saveProductCostsBatch(dirtyProducts)}
            disabled={isSavingAll}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C8942D] to-[#E2BF71] text-[#2B0021] text-xs font-bold shadow-md hover:brightness-105 transition-all inline-flex items-center gap-2 disabled:opacity-60"
          >
            {isSavingAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save All Changes ({dirtyProducts.length})
          </button>
        )}
      </div>

      {/* ============================================================ */}
      {/* TAB 1: ORDER-BY-ORDER PURCHASE COST VS SALE PRICE & PROFIT   */}
      {/* ============================================================ */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-[#FFFDF8] border border-[#E2BF71]/70 rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-[#8E657E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search by Order #, Invoice #, Customer name, Product, or SKU..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DFBE76]/85 rounded-xl text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'online', 'pos'] as const).map((ch) => (
                  <button
                    key={ch}
                    onClick={() => setChannelFilter(ch)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      channelFilter === ch
                        ? 'bg-[#720156] text-white border-[#720156]'
                        : 'bg-white text-[#5B2E48] border-[#DFBE76]/80 hover:bg-[#FAF3E6]'
                    }`}
                  >
                    {ch === 'all'
                      ? 'All Channels'
                      : ch === 'online'
                      ? 'Online Orders'
                      : 'POS / Billing'}
                  </button>
                ))}

                <div className="flex items-center gap-1.5 bg-white border border-[#DFBE76]/80 rounded-xl px-2.5 py-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#720156]" />
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="text-xs text-[#2B1726] bg-transparent focus:outline-none"
                    title="From Date"
                  />
                  <span className="text-[11px] text-[#8E657E]">to</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="text-xs text-[#2B1726] bg-transparent focus:outline-none"
                    title="To Date"
                  />
                  {(fromDate || toDate) && (
                    <button
                      onClick={() => {
                        setFromDate('');
                        setToDate('');
                      }}
                      className="text-[10px] font-bold text-[#720156] hover:underline ml-1"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEDDBB]/70 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-[#5B2E48]">
                <span>
                  Showing <strong className="text-[#4A0D3F]">{filteredOrders.length}</strong> orders
                </span>
                <span>
                  Filtered Sale:{' '}
                  <strong className="text-[#4A0D3F]">
                    {formatCurrency(filteredOrderTotals.totalSale)}
                  </strong>
                </span>
                <span>
                  Filtered Purchase Cost:{' '}
                  <strong className="text-[#2B1726]">
                    {formatCurrency(filteredOrderTotals.totalCost)}
                  </strong>
                </span>
                <span>
                  Filtered Profit:{' '}
                  <strong
                    className={
                      filteredOrderTotals.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }
                  >
                    {filteredOrderTotals.totalProfit >= 0 ? '+' : ''}
                    {formatCurrency(filteredOrderTotals.totalProfit)} (
                    {filteredOrderTotals.margin.toFixed(1)}%)
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#5B2E48] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCancelled}
                    onChange={(e) => setIncludeCancelled(e.target.checked)}
                    className="rounded border-[#DFBE76] accent-[#720156]"
                  />
                  Include Cancelled / Voided
                </label>

                <button
                  onClick={toggleExpandAll}
                  className="text-xs font-semibold text-[#720156] hover:underline inline-flex items-center gap-1"
                >
                  {allFilteredExpanded ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" /> Collapse All Items
                    </>
                  ) : (
                    <>
                      <ChevronRight className="w-3.5 h-3.5" /> Expand All Items
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Orders Profit Comparison Table */}
          <div className="bg-[#FFFDF8] border border-[#E2BF71]/75 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF3E6] border-b border-[#E2BF71]/70 text-[11px] font-bold uppercase tracking-wider text-[#5B2E48]">
                    <th className="py-3.5 px-4">Order / Date</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Items Sold</th>
                    <th className="py-3.5 px-4 text-right">Purchase Cost</th>
                    <th className="py-3.5 px-4 text-right">Sale Price (Net)</th>
                    <th className="py-3.5 px-4 text-right">Profit / Loss</th>
                    <th className="py-3.5 px-4 text-right">Margin</th>
                    <th className="py-3.5 px-3 text-center">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEDDBB]/70 text-xs">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#6F4B62]">
                        <Package className="w-10 h-10 mx-auto mb-2 text-[#C8942D]/70" />
                        No sale orders match your current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => {
                      const isExpanded = Boolean(expandedOrderIds[order._id]);
                      const isProfit = order.profit >= 0;

                      return (
                        <React.Fragment key={`${order.channel}-${order._id}`}>
                          <tr
                            onClick={() => toggleOrderExpand(order._id)}
                            className={`cursor-pointer transition-colors ${
                              order.isCancelled
                                ? 'bg-rose-50/40 opacity-75 hover:bg-rose-50/70'
                                : isExpanded
                                ? 'bg-[#FAF3E6]/70'
                                : 'hover:bg-[#FAF3E6]/45'
                            }`}
                          >
                            <td className="py-3.5 px-4 align-top">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-[#4A0D3F]">
                                  {order.orderNumber}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    order.channel === 'online'
                                      ? 'bg-purple-100 text-[#720156] border border-purple-200'
                                      : 'bg-amber-100 text-amber-900 border border-amber-200'
                                  }`}
                                >
                                  {order.channel === 'online' ? 'Online' : 'POS'}
                                </span>
                                {order.isCancelled && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                    {order.orderStatus}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#6F4B62] mt-0.5">
                                {formatDate(order.createdAt)} • {order.paymentStatus} (
                                {order.paymentMethod.toUpperCase()})
                              </p>
                            </td>

                            <td className="py-3.5 px-4 align-top">
                              <p className="font-semibold text-[#2B1726]">
                                {order.customerName}
                              </p>
                              {order.customerPhone && (
                                <p className="text-[11px] text-[#6F4B62]">
                                  {order.customerPhone}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 align-top">
                              <p className="font-medium text-[#2B1726]">
                                {order.itemsCount} {order.itemsCount === 1 ? 'unit' : 'units'}
                              </p>
                              <p className="text-[11px] text-[#6F4B62] line-clamp-1 max-w-[220px]">
                                {order.items.map((i) => i.name).join(', ')}
                              </p>
                              {order.hasMissingCost && (
                                <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                                  <AlertTriangle className="w-2.5 h-2.5" /> Cost missing on item
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right align-top font-mono font-semibold text-[#2B1726]">
                              {formatCurrency(order.totalPurchaseCost)}
                            </td>

                            <td className="py-3.5 px-4 text-right align-top">
                              <p className="font-mono font-bold text-[#4A0D3F]">
                                {formatCurrency(order.netSaleAmount)}
                              </p>
                              {order.discountAmount > 0 && (
                                <p className="text-[10px] text-amber-700">
                                  After -{formatCurrency(order.discountAmount)} disc.
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right align-top">
                              {order.isCancelled ? (
                                <span className="font-mono text-[#8E657E]">—</span>
                              ) : (
                                <span
                                  className={`font-mono font-bold ${
                                    isProfit ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {isProfit ? '+' : ''}
                                  {formatCurrency(order.profit)}
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right align-top">
                              {order.isCancelled ? (
                                <span className="text-[11px] text-[#8E657E]">Cancelled</span>
                              ) : (
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                                    order.marginPercent >= 25
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : isProfit
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {order.marginPercent.toFixed(1)}%
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-3 text-center align-top">
                              <button
                                type="button"
                                className="p-1.5 rounded-lg text-[#720156] hover:bg-[#EEDDBB]/50 transition-colors"
                                title={isExpanded ? 'Hide items' : 'Compare item costs'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                          </tr>

                          {/* Expanded Item-by-Item Cost vs Sale Price Comparison */}
                          {isExpanded && (
                            <tr className="bg-[#FAF6EC]/90">
                              <td colSpan={8} className="px-4 py-3 sm:px-8">
                                <div className="border border-[#E2BF71]/70 rounded-xl bg-white overflow-hidden">
                                  <div className="px-4 py-2 bg-[#FAF3E6] border-b border-[#E2BF71]/60 flex items-center justify-between text-[11px] font-bold text-[#4A0D3F]">
                                    <span>
                                      Item-Level Purchase vs Sale Cost Comparison ({order.orderNumber})
                                    </span>
                                    <span className="font-normal text-[#6F4B62]">
                                      Invoice Total (incl. Tax/Shipping):{' '}
                                      <strong className="text-[#4A0D3F]">
                                        {formatCurrency(order.grandTotal)}
                                      </strong>
                                    </span>
                                  </div>
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                      <thead>
                                        <tr className="border-b border-[#EEDDBB]/70 text-[10px] uppercase tracking-wider text-[#6F4B62]">
                                          <th className="py-2 px-3">Product / Item</th>
                                          <th className="py-2 px-3 text-center">Qty</th>
                                          <th className="py-2 px-3 text-right">Unit Purchase Cost</th>
                                          <th className="py-2 px-3 text-right">Unit Sale Price</th>
                                          <th className="py-2 px-3 text-right">Total Cost</th>
                                          <th className="py-2 px-3 text-right">Total Sale</th>
                                          <th className="py-2 px-3 text-right">Item Profit</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#EEDDBB]/50">
                                        {order.items.map((item, idx) => (
                                          <tr key={`${order._id}-item-${idx}`}>
                                            <td className="py-2.5 px-3">
                                              <div className="flex items-center gap-2.5">
                                                {item.image ? (
                                                  /* eslint-disable-next-line @next/next/no-img-element */
                                                  <img
                                                    src={item.image}
                                                    alt={item.name}
                                                    className="w-8 h-8 rounded-lg object-cover border border-[#DFBE76]"
                                                  />
                                                ) : (
                                                  <div className="w-8 h-8 rounded-lg bg-[#FAF3E6] border border-[#DFBE76] flex items-center justify-center text-[#720156]">
                                                    <Receipt className="w-3.5 h-3.5" />
                                                  </div>
                                                )}
                                                <div>
                                                  <p className="font-semibold text-[#2B1726]">
                                                    {item.name}
                                                  </p>
                                                  <p className="text-[10px] text-[#6F4B62] font-mono">
                                                    {item.sku || item.itemType.toUpperCase()}
                                                  </p>
                                                </div>
                                              </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-center font-mono font-semibold">
                                              {item.quantity}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono">
                                              {item.costMissing ? (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setProductSearch(item.sku || item.name);
                                                    setMissingCostOnly(false);
                                                    setActiveTab('products');
                                                  }}
                                                  className="text-[10px] font-sans font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full hover:bg-amber-100"
                                                >
                                                  Set Cost
                                                </button>
                                              ) : (
                                                formatCurrency(item.unitPurchaseCost)
                                              )}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono text-[#4A0D3F]">
                                              {formatCurrency(item.unitSalePrice)}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono text-[#2B1726]">
                                              {formatCurrency(item.linePurchaseCost)}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#4A0D3F]">
                                              {formatCurrency(item.lineSaleTotal)}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono font-bold">
                                              <span
                                                className={
                                                  item.lineProfit >= 0
                                                    ? 'text-emerald-700'
                                                    : 'text-rose-700'
                                                }
                                              >
                                                {item.lineProfit >= 0 ? '+' : ''}
                                                {formatCurrency(item.lineProfit)} (
                                                {item.marginPercent.toFixed(0)}%)
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: ALL PRODUCTS PURCHASE COST MANAGER                    */}
      {/* ============================================================ */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          {/* Product Cost Filters */}
          <div className="bg-[#FFFDF8] border border-[#E2BF71]/70 rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#8E657E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by name, SKU, or category..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#DFBE76]/85 rounded-xl text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2.5 bg-white border border-[#DFBE76]/85 rounded-xl text-xs text-[#2B1726] focus:outline-none focus:border-[#720156]"
              >
                <option value="all">All Categories ({products.length})</option>
                {productCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setMissingCostOnly((prev) => !prev)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
                  missingCostOnly
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-white border-[#DFBE76]/85 text-[#5B2E48] hover:bg-[#FAF3E6]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Missing Cost Only ({summary.productsMissingCostCount})
              </button>
            </div>
          </div>

          {/* All Products Cost Table */}
          <div className="bg-[#FFFDF8] border border-[#E2BF71]/75 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF3E6] border-b border-[#E2BF71]/70 text-[11px] font-bold uppercase tracking-wider text-[#5B2E48]">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Purchase Cost (₹)</th>
                    <th className="py-3.5 px-4 text-right">Selling Price (₹)</th>
                    <th className="py-3.5 px-4 text-right">Unit Profit</th>
                    <th className="py-3.5 px-4 text-right">Margin %</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEDDBB]/70 text-xs">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#6F4B62]">
                        No products match your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((prod) => {
                      const rawDraft = draftCosts[prod._id] ?? '';
                      const parsedCost =
                        rawDraft.trim() === '' ? 0 : round2(Math.max(0, Number(rawDraft) || 0));
                      const liveUnitProfit = round2(prod.sellingPrice - parsedCost);
                      const liveMargin =
                        prod.sellingPrice > 0
                          ? round2((liveUnitProfit / prod.sellingPrice) * 100)
                          : 0;
                      const isDirty = isProductDirty(prod);
                      const isSavingThis = savingProductId === prod._id;

                      return (
                        <tr
                          key={prod._id}
                          className={`transition-colors ${
                            isDirty ? 'bg-amber-50/45' : 'hover:bg-[#FAF3E6]/45'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              {prod.image ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={prod.image}
                                  alt={prod.name}
                                  className="w-10 h-10 rounded-xl object-cover border border-[#DFBE76] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-[#FAF3E6] border border-[#DFBE76] flex items-center justify-center text-[#720156] shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-[#2B1726] truncate max-w-[240px]">
                                  {prod.name}
                                </p>
                                <p className="text-[10px] font-mono text-[#6F4B62]">
                                  {prod.sku} • Stock: {prod.stock}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="px-2.5 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71]/60 text-[11px] font-medium text-[#5B2E48]">
                              {prod.categoryName}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center justify-end">
                              <span className="text-xs font-mono text-[#6F4B62] mr-1">₹</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Enter cost"
                                value={rawDraft}
                                onChange={(e) =>
                                  setDraftCosts((prev) => ({
                                    ...prev,
                                    [prod._id]: e.target.value,
                                  }))
                                }
                                className={`w-28 text-right px-2.5 py-1.5 rounded-xl border text-xs font-mono font-semibold focus:outline-none ${
                                  isDirty
                                    ? 'bg-white border-[#720156] ring-2 ring-[#720156]/15 text-[#720156]'
                                    : parsedCost <= 0
                                    ? 'bg-amber-50/70 border-amber-300 text-amber-900'
                                    : 'bg-white border-[#DFBE76]/85 text-[#2B1726]'
                                }`}
                              />
                            </div>
                          </td>

                          <td className="py-3 px-4 text-right font-mono font-bold text-[#4A0D3F]">
                            {formatCurrency(prod.sellingPrice)}
                          </td>

                          <td className="py-3 px-4 text-right font-mono font-bold">
                            {parsedCost <= 0 ? (
                              <span className="text-[11px] font-sans font-semibold text-amber-700">
                                Enter cost
                              </span>
                            ) : (
                              <span
                                className={
                                  liveUnitProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }
                              >
                                {liveUnitProfit >= 0 ? '+' : ''}
                                {formatCurrency(liveUnitProfit)}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right">
                            {parsedCost <= 0 ? (
                              <span className="text-[#8E657E]">—</span>
                            ) : (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                                  liveMargin >= 25
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : liveUnitProfit >= 0
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {liveMargin.toFixed(1)}%
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              disabled={!isDirty || isSavingThis || isSavingAll}
                              onClick={() => saveProductCostsBatch([prod], prod._id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                                isDirty
                                  ? 'bg-[#720156] hover:bg-[#580142] text-white shadow-sm'
                                  : 'bg-[#FAF3E6] text-[#8E657E] cursor-not-allowed'
                              }`}
                            >
                              {isSavingThis ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              Save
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
        </div>
      )}
    </div>
  );
}
