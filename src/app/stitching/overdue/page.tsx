'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Scissors,
  Ruler,
  Printer,
  MessageCircle,
  MapPin,
  Search,
  Crown,
  Zap,
  X,
  ArrowRight,
  ChevronDown,
  Truck,
  Clock,
  SlidersHorizontal,
  Target,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { sanitizeFileName } from '../../../lib/utils';
import { useStitchingStore } from '../../../store/stitchingStore';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';
import {
  ReferenceLightboxState,
  ReferencePhotoLightbox,
  ReferencePhotoStrip,
} from '../../../components/stitching/ReferencePhotoViewer';
import { StitchingDispatchOrder, StitchingMeasurement } from '../../../types';
import {
  STATUS_PIPELINE,
  classifyDailyTargetOrders,
  formatDisplayDate,
  getDayDiffFromDate,
  getLocalDateString,
} from '../../../lib/dailyTarget';

type OverdueTab = 'all' | 'critical' | 'recent' | 'priority';
type SortMode = 'most_late' | 'priority' | 'recent_late';

const STAGE_INDEX = (status: StitchingDispatchOrder['status']) =>
  STATUS_PIPELINE.indexOf(status);

const PRIORITY_RANK: Record<string, number> = {
  'Urgent Wedding VIP': 0,
  'Express (48h)': 1,
  Normal: 2,
};

export default function OverdueOrdersPage() {
  const {
    dispatchOrders,
    measurements,
    fetchDispatchOrders,
    fetchMeasurements,
    updateDispatchStatus,
    isLoading,
  } = useStitchingStore();

  const todayStr = getLocalDateString();
  const [activeTab, setActiveTab] = useState<OverdueTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tailorFilter, setTailorFilter] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('most_late');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [viewingMeasurement, setViewingMeasurement] = useState<StitchingMeasurement | null>(null);
  const [lightboxState, setLightboxState] = useState<ReferenceLightboxState | null>(null);

  useEffect(() => {
    fetchDispatchOrders();
    fetchMeasurements();
  }, [fetchDispatchOrders, fetchMeasurements]);

  const overdueOrders = useMemo(
    () => classifyDailyTargetOrders(dispatchOrders, todayStr).overdue,
    [dispatchOrders, todayStr]
  );

  const enrichedStats = useMemo(() => {
    let criticalCount = 0;
    let recentCount = 0;
    let priorityCount = 0;
    let totalPieces = 0;

    for (const o of overdueOrders) {
      const daysLate = Math.abs(
        getDayDiffFromDate((o.estimatedDispatchDate || '').slice(0, 10), todayStr)
      );
      if (daysLate >= 3) criticalCount += 1;
      else recentCount += 1;

      if (o.priority === 'Urgent Wedding VIP' || o.priority === 'Express (48h)') {
        priorityCount += 1;
      }

      totalPieces +=
        o.garments && o.garments.length > 0
          ? o.garments.reduce((sum, g) => sum + Math.max(1, g.quantity || 1), 0)
          : 1;
    }

    return { criticalCount, recentCount, priorityCount, totalPieces };
  }, [overdueOrders, todayStr]);

  const uniqueTailors = useMemo(() => {
    const set = new Set<string>();
    for (const o of overdueOrders) {
      if (o.assignedTailor) set.add(o.assignedTailor);
    }
    return Array.from(set).sort();
  }, [overdueOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = overdueOrders.filter((o) => {
      const daysLate = Math.abs(
        getDayDiffFromDate((o.estimatedDispatchDate || '').slice(0, 10), todayStr)
      );

      let matchesTab = true;
      if (activeTab === 'critical') matchesTab = daysLate >= 3;
      else if (activeTab === 'recent') matchesTab = daysLate < 3;
      else if (activeTab === 'priority')
        matchesTab = o.priority === 'Urgent Wedding VIP' || o.priority === 'Express (48h)';

      const matchesSearch =
        !q ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || '').toLowerCase().includes(q) ||
        o.stitchingOrderNumber.toLowerCase().includes(q) ||
        o.categoryName.toLowerCase().includes(q) ||
        (o.measurementCode || '').toLowerCase().includes(q) ||
        Boolean(o.garments?.some((g) => g.categoryName.toLowerCase().includes(q)));

      const matchesTailor = tailorFilter === 'all' || o.assignedTailor === tailorFilter;
      return matchesTab && matchesSearch && matchesTailor;
    });

    list.sort((a, b) => {
      const lateA = Math.abs(
        getDayDiffFromDate((a.estimatedDispatchDate || '').slice(0, 10), todayStr)
      );
      const lateB = Math.abs(
        getDayDiffFromDate((b.estimatedDispatchDate || '').slice(0, 10), todayStr)
      );

      if (sortMode === 'priority') {
        const pa = PRIORITY_RANK[a.priority] ?? 3;
        const pb = PRIORITY_RANK[b.priority] ?? 3;
        if (pa !== pb) return pa - pb;
        return lateB - lateA;
      }
      if (sortMode === 'recent_late') {
        return lateA - lateB;
      }
      return lateB - lateA;
    });

    return list;
  }, [overdueOrders, activeTab, searchQuery, tailorFilter, sortMode, todayStr]);

  const findLinkedMeasurement = (order: StitchingDispatchOrder): StitchingMeasurement | undefined => {
    if (order.measurementId) {
      const byId = measurements.find((m) => m._id === order.measurementId);
      if (byId) return byId;
    }
    if (order.measurementCode) {
      const code = order.measurementCode.trim().toLowerCase();
      return measurements.find((m) => m.measurementCode.toLowerCase() === code);
    }
    return undefined;
  };

  const handleQuickStatusChange = async (
    order: StitchingDispatchOrder,
    nextStatus: StitchingDispatchOrder['status']
  ) => {
    await updateDispatchStatus(order._id, nextStatus);
    toast.success(`${order.customerName} (${order.stitchingOrderNumber}) → ${nextStatus}`);
  };

  const handlePrintSlip = (order: StitchingDispatchOrder, meas?: StitchingMeasurement) => {
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const daysLate = Math.abs(
      getDayDiffFromDate((order.estimatedDispatchDate || '').slice(0, 10), todayStr)
    );
    const garmentsHtml =
      order.garments && order.garments.length > 0
        ? order.garments
            .map(
              (g) =>
                `<tr><td>${g.categoryName}</td><td style="text-align:center;">${g.quantity}</td></tr>`
            )
            .join('')
        : `<tr><td>${order.categoryName}</td><td style="text-align:center;">1</td></tr>`;

    const measRows = meas
      ? Object.entries(meas.measurements || {})
          .filter(([, v]) => Boolean(v))
          .map(
            ([k, v]) =>
              `<tr><td style="text-transform:capitalize;">${k}</td><td><strong>${v} ${
                meas.unit === 'inches' ? 'in' : 'cm'
              }</strong></td></tr>`
          )
          .join('')
      : '';

    printWin.document.write(`
      <html>
        <head>
          <title>${sanitizeFileName(order.customerName, order.stitchingOrderNumber)}</title>
          <style>
            body { font-family: sans-serif; padding: 24px; color: #2B1726; }
            h1 { margin: 0; font-size: 20px; color: #9F1239; }
            .box { border: 2px solid #FB7185; border-radius: 10px; padding: 14px; margin-top: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 7px 10px; font-size: 13px; text-align: left; }
            th { background: #FFF1F2; }
          </style>
        </head>
        <body>
          <h1>NALMARA FASHION • OVERDUE PRIORITY JOB SLIP (${daysLate}d Late)</h1>
          <p style="font-size:12px;color:#555;margin:4px 0 12px 0;">
            Job #: <strong>${order.stitchingOrderNumber}</strong> | Original Due: <strong>${order.estimatedDispatchDate}</strong> | Priority: <strong>${order.priority}</strong>
          </p>
          <div class="box">
            <p><strong>Customer:</strong> ${order.customerName}${
              order.customerPhone ? ` (${order.customerPhone})` : ''
            }</p>
            ${order.customerAddress ? `<p><strong>Address:</strong> ${order.customerAddress}</p>` : ''}
            <p><strong>Assigned Tailor:</strong> ${order.assignedTailor || 'Unassigned'} | <strong>Stage:</strong> ${order.status}</p>
            <p><strong>Fabric:</strong> ${order.fabricProvidedBy || 'Customer Provided'} | <strong>Lining:</strong> ${order.liningType || 'Standard'}</p>
            <p><strong>Design / Instructions:</strong> ${order.additionalInformation || order.notes || 'None'}</p>
          </div>
          <h3 style="margin-top:16px;">Garments to Complete</h3>
          <table><thead><tr><th>Garment</th><th style="text-align:center;">Qty</th></tr></thead><tbody>${garmentsHtml}</tbody></table>
          ${
            meas && measRows
              ? `<h3 style="margin-top:16px;">Measurements (${meas.measurementCode} • ${meas.fitPreference})</h3><table><thead><tr><th>Parameter</th><th>Value</th></tr></thead><tbody>${measRows}</tbody></table>`
              : ''
          }
          ${
            order.referenceImages && order.referenceImages.length > 0
              ? `<h3 style="margin-top:16px;">Design Reference Photos</h3><div style="display:flex;flex-wrap:wrap;gap:10px;">${order.referenceImages
                  .map(
                    (src) =>
                      `<img src="${src}" style="width:140px;height:140px;object-fit:cover;border:1px solid #FB7185;border-radius:8px;" />`
                  )
                  .join('')}</div>`
              : ''
          }
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const renderPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Urgent Wedding VIP':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r from-rose-900 to-amber-900 text-[#FFF6D6] border border-rose-300/40">
            <Crown className="w-3 h-3 text-[#FFE59E]" />
            VIP WEDDING
          </span>
        );
      case 'Express (48h)':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-400/70">
            <Zap className="w-3 h-3 text-amber-700" />
            EXPRESS 48H
          </span>
        );
      default:
        return (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF3E6] text-[#6F4B62] border border-[#E8DCC8]">
            Standard
          </span>
        );
    }
  };

  const hasActiveDropdownFilter = tailorFilter !== 'all' || sortMode !== 'most_late';

  return (
    <div className="space-y-4 sm:space-y-6 text-[#2B1726]">
      {/* Compact Clean Mobile Header */}
      <div
        className="sm:hidden rounded-2xl p-4 border-[1.5px] border-rose-300/80 text-white shadow-[0_12px_28px_-10px_rgba(136,19,55,0.4)] space-y-3"
        style={{
          background: 'linear-gradient(135deg, #4C0519 0%, #881337 58%, #2B0021 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-200 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Urgent Catch-Up
            </p>
            <h1 className="font-serif font-bold text-xl leading-tight mt-0.5">
              Overdue Orders
            </h1>
            <p className="text-[11px] text-rose-100/90 mt-0.5">
              {overdueOrders.length} late job{overdueOrders.length === 1 ? '' : 's'} •{' '}
              {enrichedStats.totalPieces} {enrichedStats.totalPieces === 1 ? 'piece' : 'pieces'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              fetchDispatchOrders();
              fetchMeasurements();
              toast.success('Overdue list refreshed');
            }}
            aria-label="Refresh overdue orders"
            className="p-2 rounded-xl bg-white/10 border border-rose-200/50 text-white cursor-pointer shrink-0"
          >
            <RotateCcw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/stitching/daily-target"
            className="flex-1 py-2 px-3 rounded-xl bg-white/15 hover:bg-white/20 border border-rose-200/40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5 text-[#FCE8A8]" />
            <span>Daily Target</span>
          </Link>
          <Link
            href="/stitching/dispatch"
            className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
          >
            <span>All Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Desktop Header Banner */}
      <div className="hidden sm:block">
        <AdminPageBanner
          badge="Priority Catch-Up • Past Deadline Jobs"
          title="Overdue Stitching"
          titleHighlight="Priority Queue"
          countBadge={`${overdueOrders.length} Late`}
          subtitle="All custom stitching orders that have passed their estimated dispatch date. Prioritize oldest and VIP wedding garments first."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  fetchDispatchOrders();
                  fetchMeasurements();
                  toast.success('Overdue orders refreshed');
                }}
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <Link
                href="/stitching/daily-target"
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-1.5 transition-all"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Daily Target</span>
              </Link>

              <Link
                href="/stitching/dispatch"
                className="royal-btn-shine px-4 py-2 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-[0_6px_20px_rgba(226,191,113,0.35)] border border-[#FFFDF9]"
              >
                <span>All Orders</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          }
        />
      </div>

      {/* Compact 2x2 KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] ${
            activeTab === 'all'
              ? 'bg-gradient-to-br from-rose-950 via-[#6B0F2E] to-[#2B0021] text-white border-rose-400 ring-2 ring-rose-300'
              : 'bg-white border-[#E2BF71] hover:border-rose-300 text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'all' ? 'text-rose-200' : 'text-rose-800'
              }`}
            >
              Total Late
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'all'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-sans font-bold tabular-nums">
            {overdueOrders.length}
          </p>
        </div>

        <div
          onClick={() => setActiveTab('critical')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] ${
            activeTab === 'critical'
              ? 'bg-gradient-to-br from-rose-900 to-[#3D0231] text-white border-rose-400 ring-2 ring-rose-300'
              : 'bg-white border-[#E2BF71] hover:border-rose-300 text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'critical' ? 'text-rose-200' : 'text-rose-800'
              }`}
            >
              3+ Days Late
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'critical'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p
            className={`mt-2 sm:mt-3 text-2xl sm:text-3xl font-sans font-bold tabular-nums ${
              activeTab === 'critical' ? 'text-white' : 'text-rose-700'
            }`}
          >
            {enrichedStats.criticalCount}
          </p>
        </div>

        <div
          onClick={() => setActiveTab('priority')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] ${
            activeTab === 'priority'
              ? 'bg-gradient-to-br from-[#3D0231] via-[#580142] to-[#2B0021] text-white border-[#E2BF71] ring-2 ring-[#E2BF71]/60'
              : 'bg-white border-[#E2BF71] hover:border-amber-400 text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'priority' ? 'text-[#FCE8A8]' : 'text-amber-800'
              }`}
            >
              VIP / Express
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'priority'
                  ? 'bg-white/15 text-[#FCE8A8]'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-sans font-bold tabular-nums">
            {enrichedStats.priorityCount}
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] border-[#E2BF71] bg-white text-[#4A0D3F] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate text-[#720156]">
              Pending Pcs
            </span>
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 bg-[#FAF3E6] text-[#720156] border border-[#E2BF71]">
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-sans font-bold tabular-nums">
            {enrichedStats.totalPieces}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl sm:rounded-[22px] p-3 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 sm:pb-3 sm:border-b sm:border-[#E2BF71]/40">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 w-full sm:w-auto">
            {(
              [
                { key: 'all', label: 'All Late', count: overdueOrders.length },
                { key: 'critical', label: '3+ Days', count: enrichedStats.criticalCount },
                { key: 'recent', label: '1–2 Days', count: enrichedStats.recentCount },
                { key: 'priority', label: 'VIP / Express', count: enrichedStats.priorityCount },
              ] as Array<{ key: OverdueTab; label: string; count: number }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-[11.5px] sm:text-xs font-sans font-bold whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                  activeTab === tab.key
                    ? 'bg-rose-800 text-white shadow-sm'
                    : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-rose-50 border border-[#E8DCC8]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 rounded-full text-[10px] ${
                    activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-[#EEDDBB]/70 text-[#4A0D3F]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <span className="hidden sm:inline text-xs font-sans text-[#8A6020]">
            Showing <strong>{filteredOrders.length}</strong> of {overdueOrders.length} overdue jobs
          </span>
        </div>

        <div className="flex items-center gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#8A6020] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer or job #..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] placeholder-[#8A6020]/60 focus:outline-none focus:ring-2 focus:ring-rose-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9B6D1B] hover:text-[#4A0D3F] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMobileFilters((prev) => !prev)}
            className={`sm:hidden relative px-3 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
              showMobileFilters || hasActiveDropdownFilter
                ? 'bg-rose-800 text-white border-rose-800'
                : 'bg-[#FAF8F5] text-[#4A0D3F] border-[#E8DCC8]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
            {hasActiveDropdownFilter && <span className="w-2 h-2 rounded-full bg-[#FCE8A8]" />}
          </button>

          <div className="hidden sm:block relative">
            <select
              value={tailorFilter}
              onChange={(e) => setTailorFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
            >
              <option value="all">Tailor: All Master Tailors</option>
              {uniqueTailors.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="hidden sm:block relative">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
            >
              <option value="most_late">Sort: Most Overdue First</option>
              <option value="priority">Sort: VIP / Priority First</option>
              <option value="recent_late">Sort: Recently Overdue</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {showMobileFilters && (
          <div className="sm:hidden grid grid-cols-1 gap-2 pt-1">
            <div className="relative">
              <select
                value={tailorFilter}
                onChange={(e) => setTailorFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] appearance-none"
              >
                <option value="all">All Master Tailors</option>
                {uniqueTailors.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] appearance-none"
              >
                <option value="most_late">Most Overdue First</option>
                <option value="priority">VIP / Priority First</option>
                <option value="recent_late">Recently Overdue</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Overdue Cards Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-[24px] p-10 sm:p-12 border-[1.5px] border-dashed border-emerald-300 text-center space-y-2.5 shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
            {overdueOrders.length === 0
              ? 'Zero Overdue Stitching Orders!'
              : 'No overdue jobs match your filter'}
          </h3>
          <p className="text-xs text-[#6F4B62] max-w-md mx-auto">
            {overdueOrders.length === 0
              ? 'Great work! Every past-deadline tailoring order is completed. Check Daily Target for today’s work.'
              : 'Try clearing your search or switching tabs to view other overdue orders.'}
          </p>
          <div className="pt-2">
            <Link
              href="/stitching/daily-target"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] text-xs font-bold"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Go to Daily Target</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredOrders.map((order) => {
            const daysLate = Math.abs(
              getDayDiffFromDate((order.estimatedDispatchDate || '').slice(0, 10), todayStr)
            );
            const linkedMeas = findLinkedMeasurement(order);
            const stageIdx = STAGE_INDEX(order.status);
            const totalPieces =
              order.garments && order.garments.length > 0
                ? order.garments.reduce((sum, g) => sum + Math.max(1, g.quantity || 1), 0)
                : 1;

            return (
              <div
                key={order._id}
                className="rounded-[22px] bg-white border-[1.5px] border-rose-300 ring-1 ring-rose-200/70 overflow-hidden shadow-[0_14px_34px_-12px_rgba(136,19,55,0.16)] flex flex-col"
              >
                {/* Top Strip */}
                <div className="px-4 sm:px-5 py-2.5 sm:py-3 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-600 text-white animate-pulse">
                      <AlertTriangle className="w-3 h-3" />
                      <span>
                        {daysLate} {daysLate === 1 ? 'Day' : 'Days'} Late
                      </span>
                    </span>
                    {renderPriorityBadge(order.priority)}
                  </div>

                  <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] shrink-0">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-white text-rose-800 border border-rose-200">
                      {order.stitchingOrderNumber}
                    </span>
                    <span className="sm:hidden px-2 py-0.5 rounded-full bg-white border border-rose-200 text-rose-800 font-extrabold">
                      {totalPieces} {totalPieces === 1 ? 'pc' : 'pcs'}
                    </span>
                    <span className="hidden sm:inline text-rose-900 font-semibold">
                      Due: <strong>{formatDisplayDate(order.estimatedDispatchDate)}</strong>
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4 flex-1 text-xs">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-serif font-bold text-base sm:text-lg text-[#2B1726] leading-tight">
                        {order.customerName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-[11.5px] text-[#5B4152]">
                        <span className="sm:hidden font-semibold text-rose-700">
                          Was due {formatDisplayDate(order.estimatedDispatchDate)}
                        </span>
                        {order.customerPhone && (
                          <span className="hidden sm:inline-flex items-center gap-1.5 font-medium">
                            <span>{order.customerPhone}</span>
                            <a
                              href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                `Vanakkam ${order.customerName}, apologies for the delay on your Nalmara Fashion Atelier order ${order.stitchingOrderNumber} (${order.categoryName}). Current stage: ${order.status}. We are prioritizing completion urgently.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 rounded-md text-emerald-700 hover:bg-emerald-50"
                              title="WhatsApp Customer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          </span>
                        )}
                        {order.customerAddress && (
                          <span className="inline-flex items-center gap-1 text-[#8A6020]">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[200px] sm:max-w-[260px]">
                              {order.customerAddress}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    {order.customerPhone ? (
                      <a
                        href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Vanakkam ${order.customerName}, apologies for the delay on your Nalmara Fashion Atelier order ${order.stitchingOrderNumber} (${order.categoryName}). Current stage: ${order.status}. We are prioritizing completion urgently.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sm:hidden p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0"
                        title="WhatsApp Customer"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    ) : null}

                    <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] text-[#720156] text-[10.5px] font-extrabold shrink-0">
                      {totalPieces} {totalPieces === 1 ? 'pc' : 'pcs'}
                    </span>
                  </div>

                  {/* Garments */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                      Garments to Finish Urgently
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {order.garments && order.garments.length > 0 ? (
                        order.garments.map((g, idx) => (
                          <span
                            key={`${order._id}-g-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50/60 border border-rose-200 text-[11px] font-bold text-[#4A0D3F]"
                          >
                            <Scissors className="w-3 h-3 text-rose-600" />
                            <span>
                              {g.categoryName}
                              {g.quantity > 1 ? ` ×${g.quantity}` : ''}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50/60 border border-rose-200 text-[11px] font-bold text-[#4A0D3F]">
                          <Scissors className="w-3 h-3 text-rose-600" />
                          <span>{order.categoryName}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Workshop Metadata */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#FAF8F5] border border-[#EEDDBB]">
                    <div>
                      <span className="text-[9.5px] uppercase font-bold text-[#8A6020] block">
                        Tailor
                      </span>
                      <span className="font-bold text-[#2B1726] truncate block">
                        {order.assignedTailor || 'Unassigned'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9.5px] uppercase font-bold text-[#8A6020] block">
                        Fabric
                      </span>
                      <span className="font-semibold text-[#4A0D3F] truncate block">
                        {order.fabricProvidedBy || 'Customer Provided'}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-[9.5px] uppercase font-bold text-[#8A6020] block">
                        Lining
                      </span>
                      <span className="font-semibold text-[#4A0D3F] truncate block">
                        {order.liningType || 'Pure Mulmul Cotton'}
                      </span>
                    </div>
                  </div>

                  {/* Notes */}
                  {(order.additionalInformation || order.notes) && (
                    <div className="p-3 rounded-xl bg-[#FFF9EC] border border-[#E2BF71]/80 space-y-1">
                      <span className="text-[9.5px] uppercase font-extrabold tracking-wider text-[#9B6D1B] block">
                        Design &amp; Stitching Notes
                      </span>
                      {order.additionalInformation && (
                        <p className="text-xs text-[#2B1726] leading-relaxed">
                          {order.additionalInformation}
                        </p>
                      )}
                      {order.notes && (
                        <p className="text-[11px] text-[#6F4B62] italic">Note: {order.notes}</p>
                      )}
                    </div>
                  )}

                  {/* Design Reference Photos */}
                  <ReferencePhotoStrip
                    images={order.referenceImages}
                    onPreview={(images, index) =>
                      setLightboxState({
                        images,
                        index,
                        label: `${order.customerName} • ${order.stitchingOrderNumber}`,
                      })
                    }
                  />

                  {/* Linked Measurements */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
                    {linkedMeas ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <Ruler className="w-4 h-4 text-[#C8942D] shrink-0" />
                        <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-[#FAF3E6] text-[#720156] border border-[#E2BF71]/70">
                          {linkedMeas.measurementCode}
                        </span>
                        {order.measurementSummary && (
                          <span className="text-[11px] text-[#5B4152] min-w-0 flex-1 truncate">
                            {order.measurementSummary}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#8A6020] inline-flex items-center gap-1">
                        <Ruler className="w-3.5 h-3.5" />
                        No measurement card linked
                      </span>
                    )}

                    {linkedMeas ? (
                      <button
                        type="button"
                        onClick={() => setViewingMeasurement(linkedMeas)}
                        className="w-full sm:w-auto px-3 py-2 sm:py-1 rounded-xl sm:rounded-lg bg-[#FAF0DD] hover:bg-[#FFE59E] text-[#720156] border border-[#E2BF71] text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        View Measurements
                      </button>
                    ) : (
                      <Link
                        href="/stitching/measurements"
                        className="text-[11px] font-bold text-[#720156] hover:underline"
                      >
                        + Add Measurement
                      </Link>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="px-4 sm:px-5 py-3.5 bg-[#FAF8F5] border-t border-[#EEDDBB] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex items-center gap-2 w-full sm:flex-1 sm:min-w-[170px]">
                    <div className="relative flex-1">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleQuickStatusChange(
                            order,
                            e.target.value as StitchingDispatchOrder['status']
                          )
                        }
                        aria-label={`Update status for ${order.customerName}`}
                        className="w-full px-3 py-2.5 sm:py-2 pr-8 rounded-xl bg-white border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] focus:outline-none focus:ring-2 focus:ring-rose-200 appearance-none cursor-pointer"
                      >
                        {STATUS_PIPELINE.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#8A6020] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePrintSlip(order, linkedMeas)}
                      title="Print Overdue Job Slip"
                      className="sm:hidden p-2.5 rounded-xl bg-white hover:bg-[#FAF0DD] border border-[#E2BF71] text-[#4A0D3F] cursor-pointer shrink-0"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {stageIdx < STAGE_INDEX('Stitching In Progress') && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(order, 'Stitching In Progress')}
                        className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold sm:font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>Start Stitching</span>
                      </button>
                    )}

                    {stageIdx >= STAGE_INDEX('Stitching In Progress') &&
                      stageIdx < STAGE_INDEX('Ready for Dispatch') && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatusChange(order, 'Ready for Dispatch')}
                          className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold sm:font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Ready</span>
                        </button>
                      )}

                    {order.status === 'Ready for Dispatch' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(order, 'Dispatched')}
                        className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FCE8A8] text-xs font-extrabold sm:font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Mark Dispatched</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePrintSlip(order, linkedMeas)}
                      title="Print Overdue Job Slip"
                      className="hidden sm:inline-flex p-2 rounded-xl bg-white hover:bg-[#FAF0DD] border border-[#E2BF71] text-[#4A0D3F] cursor-pointer transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Measurement Viewer Modal */}
      {viewingMeasurement && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[24px] bg-[#FFFDF9] border-[1.5px] border-[#E2BF71] shadow-2xl overflow-hidden">
            <div
              className="px-6 py-4 text-white flex items-center justify-between"
              style={{
                background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)',
              }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                  Customer Measurement Card
                </p>
                <h3 className="font-serif font-bold text-lg">
                  {viewingMeasurement.customerName} • {viewingMeasurement.measurementCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingMeasurement(null)}
                className="p-1.5 rounded-full hover:bg-white/15 text-[#FCE8A8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71] font-bold text-[#4A0D3F]">
                  {viewingMeasurement.categoryName}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#E8DCC8] font-semibold text-[#6F4B62]">
                  Fit: {viewingMeasurement.fitPreference || 'Comfort Fit'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#E8DCC8] font-semibold text-[#6F4B62]">
                  Unit: {viewingMeasurement.unit || 'inches'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Object.entries(viewingMeasurement.measurements || {})
                  .filter(([, v]) => Boolean(v))
                  .map(([key, value]) => (
                    <div
                      key={key}
                      className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EEDDBB]"
                    >
                      <span className="block text-[10px] uppercase font-bold text-[#8A6020] capitalize">
                        {key.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                      <span className="text-sm font-bold text-[#2B1726]">
                        {String(value)}{' '}
                        <span className="text-[10.5px] font-medium text-[#6F4B62]">
                          {viewingMeasurement.unit === 'inches' ? 'in' : 'cm'}
                        </span>
                      </span>
                    </div>
                  ))}
              </div>

              {viewingMeasurement.specialInstructions && (
                <div className="p-3 rounded-xl bg-[#FFF9EC] border border-[#E2BF71]">
                  <span className="text-[10px] uppercase font-bold text-[#9B6D1B] block mb-0.5">
                    Special Instructions
                  </span>
                  <p className="text-[#2B1726]">{viewingMeasurement.specialInstructions}</p>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setViewingMeasurement(null)}
                  className="px-5 py-2 rounded-xl bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ReferencePhotoLightbox
        state={lightboxState}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(index) =>
          setLightboxState((prev) => (prev ? { ...prev, index } : null))
        }
      />
    </div>
  );
}
