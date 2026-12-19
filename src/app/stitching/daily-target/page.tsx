'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Target,
  Bell,
  BellRing,
  RotateCcw,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Scissors,
  Ruler,
  Printer,
  MessageCircle,
  MapPin,
  Search,
  Crown,
  Zap,
  Sparkles,
  X,
  ArrowRight,
  ChevronDown,
  Truck,
  ListChecks,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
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
  isTailorWorkDone,
} from '../../../lib/dailyTarget';

type TargetTab = 'action' | 'today' | 'overdue' | 'tomorrow' | 'completed';

const STAGE_INDEX = (status: StitchingDispatchOrder['status']) =>
  STATUS_PIPELINE.indexOf(status);

export default function DailyTargetPage() {
  const {
    dispatchOrders,
    measurements,
    fetchDispatchOrders,
    fetchMeasurements,
    updateDispatchStatus,
    isLoading,
  } = useStitchingStore();

  const todayStr = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [activeTab, setActiveTab] = useState<TargetTab>('action');
  const [searchQuery, setSearchQuery] = useState('');
  const [tailorFilter, setTailorFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [viewingMeasurement, setViewingMeasurement] = useState<StitchingMeasurement | null>(null);
  const [lightboxState, setLightboxState] = useState<ReferenceLightboxState | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    'default'
  );

  useEffect(() => {
    fetchDispatchOrders();
    fetchMeasurements();
  }, [fetchDispatchOrders, fetchMeasurements]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    setNotifPermission(Notification.permission);
  }, []);

  const stats = useMemo(
    () => classifyDailyTargetOrders(dispatchOrders, selectedDate),
    [dispatchOrders, selectedDate]
  );

  const uniqueTailors = useMemo(() => {
    const set = new Set<string>();
    for (const o of dispatchOrders) {
      if (!o.posInvoiceNumber && o.assignedTailor) {
        set.add(o.assignedTailor);
      }
    }
    return Array.from(set).sort();
  }, [dispatchOrders]);

  const progressPercent = useMemo(() => {
    if (stats.dueTodayAll.length === 0) return 0;
    return Math.round((stats.dueTodayCompleted.length / stats.dueTodayAll.length) * 100);
  }, [stats.dueTodayAll.length, stats.dueTodayCompleted.length]);

  const tabOrders = useMemo(() => {
    switch (activeTab) {
      case 'action':
        return [...stats.overdue, ...stats.dueTodayPending];
      case 'today':
        return stats.dueTodayPending;
      case 'overdue':
        return stats.overdue;
      case 'tomorrow':
        return stats.tomorrowPending;
      case 'completed':
        return stats.dueTodayCompleted;
      default:
        return [...stats.overdue, ...stats.dueTodayPending];
    }
  }, [activeTab, stats]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabOrders.filter((o) => {
      const matchesSearch =
        !q ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || '').toLowerCase().includes(q) ||
        o.stitchingOrderNumber.toLowerCase().includes(q) ||
        o.categoryName.toLowerCase().includes(q) ||
        (o.measurementCode || '').toLowerCase().includes(q) ||
        Boolean(o.garments?.some((g) => g.categoryName.toLowerCase().includes(q)));

      const matchesTailor = tailorFilter === 'all' || o.assignedTailor === tailorFilter;
      const matchesPriority = priorityFilter === 'all' || o.priority === priorityFilter;
      return matchesSearch && matchesTailor && matchesPriority;
    });
  }, [tabOrders, searchQuery, tailorFilter, priorityFilter]);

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

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Desktop notifications are not supported by this browser.');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
      if (res === 'granted') {
        toast.success('Daily target desktop alerts enabled!');
        try {
          new Notification('Nalmara Tailor Alerts Active', {
            body: `${stats.alertCount} customer order${
              stats.alertCount === 1 ? '' : 's'
            } pending completion for ${formatDisplayDate(selectedDate)}.`,
            icon: '/images/nalmara_logo.png',
          });
        } catch {
          // Android Chrome may require ServiceWorkerRegistration.showNotification
        }
      } else if (res === 'denied') {
        toast.error('Notifications blocked in browser settings. In-app alerts remain active.');
      }
    } catch {
      toast.error('Unable to request notification permission.');
    }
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
          <title>Tailor Target Slip - ${order.stitchingOrderNumber}</title>
          <style>
            body { font-family: sans-serif; padding: 24px; color: #2B1726; }
            h1 { margin: 0; font-size: 20px; color: #4A0D3F; }
            .box { border: 2px solid #E2BF71; border-radius: 10px; padding: 14px; margin-top: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 7px 10px; font-size: 13px; text-align: left; }
            th { background: #FAF0DD; }
          </style>
        </head>
        <body>
          <h1>NALMARA FASHION • Tailor Daily Target Job Slip</h1>
          <p style="font-size:12px;color:#555;margin:4px 0 12px 0;">
            Job #: <strong>${order.stitchingOrderNumber}</strong> | Target Due: <strong>${order.estimatedDispatchDate}</strong> | Priority: <strong>${order.priority}</strong>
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
                      `<img src="${src}" style="width:140px;height:140px;object-fit:cover;border:1px solid #E2BF71;border-radius:8px;" />`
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
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF3E6] text-[#6F4B62] border border-[#E8DCC8]">
            Standard
          </span>
        );
    }
  };

  const isViewingToday = selectedDate === todayStr;

  const urgentActionList = useMemo(
    () => [...stats.overdue, ...stats.dueTodayPending],
    [stats.overdue, stats.dueTodayPending]
  );

  const hasActiveDropdownFilter = tailorFilter !== 'all' || priorityFilter !== 'all';

  return (
    <div className="space-y-4 sm:space-y-6 text-[#2B1726]">
      {/* Compact Clean Mobile Header */}
      <div
        className="sm:hidden rounded-2xl p-4 border-[1.5px] border-[#E2BF71]/80 text-white shadow-[0_12px_28px_-10px_rgba(61,2,49,0.34)] space-y-3"
        style={{
          background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
              Tailor Daily Target
            </p>
            <h1 className="font-serif font-bold text-xl leading-tight">
              {isViewingToday ? "Today's Target" : formatDisplayDate(selectedDate)}
            </h1>
            <p className="text-[11px] text-[#FCE8A8]/85 mt-0.5">
              {stats.dueTodayAll.length} due • {stats.overdue.length} late
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                aria-label="Toggle notification alerts"
                title={notifPermission === 'granted' ? 'Alerts Active' : 'Enable Alerts'}
                className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                  notifPermission === 'granted'
                    ? 'bg-emerald-500/20 border-emerald-300/70 text-emerald-100'
                    : 'bg-white/10 border-[#E2BF71]/60 text-[#FCE8A8]'
                }`}
              >
                {notifPermission === 'granted' ? (
                  <BellRing className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                fetchDispatchOrders();
                fetchMeasurements();
                toast.success('Target list refreshed');
              }}
              aria-label="Refresh target list"
              className="p-2 rounded-xl bg-white/10 border border-[#E2BF71]/60 text-[#FCE8A8] cursor-pointer"
            >
              <RotateCcw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-1.5 bg-white/10 border border-[#E2BF71]/60 rounded-xl px-3 py-2 min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#FCE8A8] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayStr)}
              aria-label="Select target date"
              className="w-full min-w-0 bg-transparent text-[#FCE8A8] text-xs font-bold focus:outline-none [color-scheme:dark]"
            />
            {!isViewingToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="px-2 py-0.5 rounded-md bg-[#FCE8A8] text-[#3D0231] text-[10px] font-extrabold shrink-0"
              >
                Today
              </button>
            )}
          </div>

          <Link
            href="/stitching/dispatch"
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FFF6D6] to-[#DFB24D] text-[#3D0231] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
          >
            <span>All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Desktop Royal Plum Header Banner */}
      <div className="hidden sm:block">
        <AdminPageBanner
          badge={`Tailor Daily Target • ${formatDisplayDate(selectedDate)}`}
          title="Daily Stitching"
          titleHighlight="Target Board"
          countBadge={`${stats.dueTodayAll.length} ${isViewingToday ? 'Due Today' : 'Due on Date'}`}
          subtitle="See every customer order that must be completed today, inspect measurements & design notes, and update progress in one click."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-white/10 border border-[#E2BF71]/70 rounded-full px-3 py-1.5 backdrop-blur-md">
                <Calendar className="w-3.5 h-3.5 text-[#FCE8A8]" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || todayStr)}
                  aria-label="Select target date"
                  className="bg-transparent text-[#FCE8A8] text-xs font-bold focus:outline-none [color-scheme:dark] cursor-pointer"
                />
                {!isViewingToday && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayStr)}
                    className="ml-1 px-2 py-0.5 rounded-full bg-[#FCE8A8] text-[#3D0231] text-[10px] font-extrabold cursor-pointer"
                  >
                    Today
                  </button>
                )}
              </div>

              {notifPermission === 'granted' ? (
                <span className="px-3.5 py-2 rounded-full bg-emerald-500/20 border border-emerald-300/70 text-emerald-100 text-xs font-bold inline-flex items-center gap-1.5">
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Alerts Active</span>
                </span>
              ) : notifPermission !== 'unsupported' ? (
                <button
                  type="button"
                  onClick={handleEnableBrowserAlerts}
                  className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Enable Alerts</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  fetchDispatchOrders();
                  fetchMeasurements();
                  toast.success('Daily target board refreshed');
                }}
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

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

      {/* 4 KPI / Progress Tiles (2x2 compact on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Progress Tile */}
        <div
          onClick={() => setActiveTab('completed')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all duration-200 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            activeTab === 'completed'
              ? 'bg-gradient-to-br from-emerald-950 to-[#133020] text-white border-emerald-400 ring-2 ring-emerald-400'
              : 'atelier-card-sheen bg-white hover:bg-emerald-50/40 border-[#E2BF71] text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'completed' ? 'text-emerald-200' : 'text-emerald-800'
              }`}
            >
              Done Today
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'completed'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <p className="text-2xl sm:text-3xl font-sans font-bold tabular-nums tracking-tight">
              {stats.dueTodayCompleted.length}
              <span className="text-sm sm:text-lg opacity-65">/{stats.dueTodayAll.length}</span>
            </p>
            <span className="text-[11px] sm:text-xs font-bold opacity-80">{progressPercent}%</span>
          </div>
          <div className="mt-2 h-1.5 sm:h-2 w-full rounded-full bg-black/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E2BF71] to-emerald-500 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Pending Today Tile */}
        <div
          onClick={() => setActiveTab('today')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all duration-200 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            activeTab === 'today'
              ? 'bg-gradient-to-br from-[#3D0231] via-[#580142] to-[#2B0021] text-white border-[#E2BF71] ring-2 ring-[#E2BF71]/60'
              : 'atelier-card-sheen bg-white hover:bg-[#FFFDF9] border-[#E2BF71] text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'today' ? 'text-[#FCE8A8]' : 'text-amber-800'
              }`}
            >
              Pending
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'today'
                  ? 'bg-white/15 text-[#FCE8A8]'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <p className="text-2xl sm:text-3xl font-sans font-bold tabular-nums tracking-tight">
              {stats.dueTodayPending.length}
            </p>
            <span
              className={`text-[11px] sm:text-xs ${
                activeTab === 'today' ? 'text-[#FCE8A8]/75' : 'text-[#6F4B62]'
              }`}
            >
              {isViewingToday ? 'today' : 'on date'}
            </span>
          </div>
          <p
            className={`hidden sm:flex mt-2 text-[10.5px] items-center gap-1 ${
              activeTab === 'today' ? 'text-[#FCE8A8]/90' : 'text-amber-800'
            }`}
          >
            <Scissors className="w-3 h-3 text-[#E2BF71]" />
            <span>Must finish by end of day</span>
          </p>
        </div>

        {/* Overdue Tile -> Separate Overdue Page */}
        <Link
          href="/stitching/overdue"
          className="cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all duration-200 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] atelier-card-sheen bg-white hover:bg-rose-50/60 border-[#E2BF71] hover:border-rose-400 text-[#4A0D3F] block"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate text-rose-800">
              Overdue
            </span>
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-800 border border-rose-200">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <p className="text-2xl sm:text-3xl font-sans font-bold tabular-nums tracking-tight text-rose-700">
              {stats.overdue.length}
            </p>
            <span className="text-[11px] sm:text-xs text-[#6F4B62]">late →</span>
          </div>
          <p className="hidden sm:flex mt-2 text-[10.5px] items-center gap-1 text-rose-700 font-semibold">
            <Sparkles className="w-3 h-3" />
            <span>Open Overdue Page</span>
          </p>
        </Link>

        {/* Tomorrow Preview Tile */}
        <div
          onClick={() => setActiveTab('tomorrow')}
          className={`cursor-pointer rounded-2xl sm:rounded-[22px] p-3.5 sm:p-5 border-[1.5px] transition-all duration-200 shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            activeTab === 'tomorrow'
              ? 'bg-gradient-to-br from-[#3D0231] via-[#580142] to-[#2B0021] text-white border-[#E2BF71] ring-2 ring-[#E2BF71]/60'
              : 'atelier-card-sheen bg-white hover:bg-[#FAF3E6]/60 border-[#E2BF71] text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider truncate ${
                activeTab === 'tomorrow' ? 'text-[#FCE8A8]' : 'text-[#720156]'
              }`}
            >
              Tomorrow
            </span>
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === 'tomorrow'
                  ? 'bg-white/15 text-[#FCE8A8]'
                  : 'bg-[#FAF3E6] text-[#720156] border border-[#E2BF71]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5 sm:gap-2">
            <p className="text-2xl sm:text-3xl font-sans font-bold tabular-nums tracking-tight">
              {stats.tomorrowPending.length}
            </p>
            <span
              className={`text-[11px] sm:text-xs ${
                activeTab === 'tomorrow' ? 'text-[#FCE8A8]/75' : 'text-[#6F4B62]'
              }`}
            >
              next day
            </span>
          </div>
          <p
            className={`hidden sm:flex mt-2 text-[10.5px] items-center gap-1 ${
              activeTab === 'tomorrow' ? 'text-[#FCE8A8]/90' : 'text-[#8A6020]'
            }`}
          >
            <ListChecks className="w-3 h-3 text-[#C8942D]" />
            <span>Prepare cutting &amp; lining early</span>
          </p>
        </div>
      </div>

      {/* Urgent Customer Alert Strip */}
      {urgentActionList.length > 0 && (
        <div
          className={`rounded-2xl px-3.5 py-3 sm:p-4 border-[1.5px] flex items-center justify-between gap-3 ${
            stats.overdue.length > 0
              ? 'bg-rose-50/90 border-rose-300 text-rose-950'
              : 'bg-[#FAF3E6] border-[#E2BF71] text-[#3D0231]'
          }`}
        >
          <div className="flex items-center sm:items-start gap-2.5 sm:gap-3 min-w-0">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                stats.overdue.length > 0
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#720156] text-[#FCE8A8]'
              }`}
            >
              <BellRing className="w-4 h-4 animate-pulse" />
            </div>
            <div className="min-w-0">
              <p className="text-[11.5px] sm:text-xs font-extrabold leading-snug">
                {stats.overdue.length > 0
                  ? `${stats.overdue.length} Overdue • ${stats.dueTodayPending.length} Due ${
                      isViewingToday ? 'Today' : formatDisplayDate(selectedDate)
                    }`
                  : `${stats.dueTodayPending.length} Customer${
                      stats.dueTodayPending.length > 1 ? 's' : ''
                    } to finish ${isViewingToday ? 'today' : 'on this date'}`}
              </p>
              <p className="hidden sm:block text-xs mt-0.5 font-medium opacity-90">
                Complete orders for:{' '}
                <strong>
                  {urgentActionList
                    .slice(0, 6)
                    .map((o) => `${o.customerName} (${o.stitchingOrderNumber})`)
                    .join(', ')}
                  {urgentActionList.length > 6 ? ` +${urgentActionList.length - 6} more` : ''}
                </strong>
              </p>
            </div>
          </div>

          {stats.overdue.length > 0 ? (
            <Link
              href="/stitching/overdue"
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold shrink-0 transition-colors bg-rose-700 hover:bg-rose-800 text-white inline-flex items-center gap-1"
            >
              <span>Overdue ({stats.overdue.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('action')}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold shrink-0 cursor-pointer transition-colors bg-[#720156] hover:bg-[#580142] text-[#FCE8A8]"
            >
              View ({urgentActionList.length})
            </button>
          )}
        </div>
      )}

      {/* Filter Toolbar (Clean & Collapsible on Mobile) */}
      <div className="bg-white rounded-2xl sm:rounded-[22px] p-3 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 sm:pb-3 sm:border-b sm:border-[#E2BF71]/40">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 w-full sm:w-auto">
            {(
              [
                {
                  key: 'action',
                  mobileLabel: 'All Due',
                  desktopLabel: 'Today & Overdue',
                  count: stats.overdue.length + stats.dueTodayPending.length,
                },
                {
                  key: 'today',
                  mobileLabel: 'Today',
                  desktopLabel: 'Pending Today',
                  count: stats.dueTodayPending.length,
                },
                {
                  key: 'overdue',
                  mobileLabel: 'Late',
                  desktopLabel: 'Overdue',
                  count: stats.overdue.length,
                },
                {
                  key: 'tomorrow',
                  mobileLabel: 'Tomorrow',
                  desktopLabel: 'Tomorrow',
                  count: stats.tomorrowPending.length,
                },
                {
                  key: 'completed',
                  mobileLabel: 'Done',
                  desktopLabel: 'Completed',
                  count: stats.dueTodayCompleted.length,
                },
              ] as Array<{ key: TargetTab; mobileLabel: string; desktopLabel: string; count: number }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-[11.5px] sm:text-xs font-sans font-bold whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                  activeTab === tab.key
                    ? tab.key === 'overdue'
                      ? 'bg-rose-800 text-white shadow-sm'
                      : tab.key === 'completed'
                        ? 'bg-emerald-800 text-white shadow-sm'
                        : 'bg-gradient-to-r from-[#720156] to-[#9E0277] text-[#FCE8A8] shadow-md border border-[#E2BF71]/50'
                    : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
                }`}
              >
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.desktopLabel}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-[#EEDDBB]/70 text-[#4A0D3F]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <span className="hidden sm:inline text-xs font-sans text-[#8A6020]">
            Showing <strong>{filteredOrders.length}</strong> of {tabOrders.length} target jobs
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
              className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] placeholder-[#8A6020]/60 focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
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
                ? 'bg-[#720156] text-[#FCE8A8] border-[#720156]'
                : 'bg-[#FAF8F5] text-[#4A0D3F] border-[#E8DCC8]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
            {hasActiveDropdownFilter && (
              <span className="w-2 h-2 rounded-full bg-[#FCE8A8]" />
            )}
          </button>

          <div className={`${showMobileFilters ? 'hidden' : 'hidden sm:block'} relative`}>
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

          <div className={`${showMobileFilters ? 'hidden' : 'hidden sm:block'} relative`}>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
            >
              <option value="all">Priority: All Tiers</option>
              <option value="Urgent Wedding VIP">Urgent Wedding VIP</option>
              <option value="Express (48h)">Express (48h)</option>
              <option value="Normal">Normal</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Collapsible Mobile Dropdown Filters */}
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
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] appearance-none"
              >
                <option value="all">All Priorities</option>
                <option value="Urgent Wedding VIP">Urgent Wedding VIP</option>
                <option value="Express (48h)">Express (48h)</option>
                <option value="Normal">Normal</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Customer Target Cards */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-[24px] p-12 border-[1.5px] border-dashed border-[#E2BF71] text-center space-y-2.5 shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">
            {activeTab === 'action' || activeTab === 'today'
              ? 'All caught up for this date!'
              : activeTab === 'overdue'
                ? 'No overdue stitching orders'
                : activeTab === 'tomorrow'
                  ? 'No pending orders due tomorrow'
                  : 'No completed target orders yet'}
          </h3>
          <p className="text-xs text-[#6F4B62] max-w-md mx-auto">
            {searchQuery || tailorFilter !== 'all' || priorityFilter !== 'all'
              ? 'Try clearing your search or filter selections to see all target orders.'
              : 'Whenever a stitching job has its Est. Dispatch Date set to today or earlier, it automatically appears here with a live notification alert.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredOrders.map((order) => {
            const diff = getDayDiffFromDate(
              (order.estimatedDispatchDate || '').slice(0, 10),
              selectedDate
            );
            const done = isTailorWorkDone(order.status);
            const isOverdue = !done && diff < 0;
            const isTomorrow = !done && diff === 1;
            const linkedMeas = findLinkedMeasurement(order);
            const stageIdx = STAGE_INDEX(order.status);
            const totalPieces =
              order.garments && order.garments.length > 0
                ? order.garments.reduce((sum, g) => sum + Math.max(1, g.quantity || 1), 0)
                : 1;

            return (
              <div
                key={order._id}
                className={`rounded-[22px] bg-white border-[1.5px] overflow-hidden shadow-[0_14px_34px_-12px_rgba(74,13,63,0.16)] flex flex-col ${
                  isOverdue
                    ? 'border-rose-300 ring-1 ring-rose-200/70'
                    : done
                      ? 'border-emerald-300'
                      : 'border-[#E2BF71]'
                }`}
              >
                {/* Top Urgency Strip */}
                <div
                  className={`px-4 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 border-b ${
                    isOverdue
                      ? 'bg-rose-50 border-rose-200'
                      : done
                        ? 'bg-emerald-50 border-emerald-200'
                        : isTomorrow
                          ? 'bg-[#FAF8F5] border-[#E8DCC8]'
                          : 'bg-[#FAF3E6] border-[#E2BF71]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {done ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-600 text-white">
                        <CheckCircle2 className="w-3 h-3" />
                        <span className="sm:hidden">Done</span>
                        <span className="hidden sm:inline">Completed ({order.status})</span>
                      </span>
                    ) : isOverdue ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-600 text-white animate-pulse">
                        <AlertTriangle className="w-3 h-3" />
                        <span>{Math.abs(diff)}d Late</span>
                      </span>
                    ) : isTomorrow ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#720156] text-[#FCE8A8]">
                        <Calendar className="w-3 h-3" />
                        <span>Tomorrow</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500 text-white">
                        <Clock className="w-3 h-3" />
                        <span>Due Today</span>
                      </span>
                    )}

                    <span className={order.priority === 'Normal' ? 'hidden sm:inline-flex' : 'inline-flex'}>
                      {renderPriorityBadge(order.priority)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] shrink-0">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-white text-[#720156] border border-[#E2BF71]/70">
                      {order.stitchingOrderNumber}
                    </span>
                    <span className="sm:hidden px-2 py-0.5 rounded-full bg-[#FAF3E6] border border-[#E2BF71] text-[#720156] font-extrabold">
                      {totalPieces} {totalPieces === 1 ? 'pc' : 'pcs'}
                    </span>
                    <span className="hidden sm:inline text-[#6F4B62] font-semibold">
                      Due: <strong className="text-[#2B1726]">{formatDisplayDate(order.estimatedDispatchDate)}</strong>
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4 flex-1 text-xs">
                  {/* Customer Details */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-serif font-bold text-base sm:text-lg text-[#2B1726] leading-tight">
                        {order.customerName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-[11.5px] text-[#5B4152]">
                        <span className="sm:hidden font-semibold text-[#8A6020]">
                          Due {formatDisplayDate(order.estimatedDispatchDate)}
                        </span>
                        {order.customerPhone && (
                          <span className="hidden sm:inline-flex items-center gap-1.5 font-medium">
                            <span>{order.customerPhone}</span>
                            <a
                              href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                `Namaste ${order.customerName}, Nalmara Fashion Atelier update for your order ${order.stitchingOrderNumber} (${order.categoryName}). Current stage: ${order.status}. Target date: ${order.estimatedDispatchDate}.`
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
                            <span className="truncate max-w-[200px] sm:max-w-[260px]">{order.customerAddress}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {order.customerPhone ? (
                      <a
                        href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Namaste ${order.customerName}, Nalmara Fashion Atelier update for your order ${order.stitchingOrderNumber} (${order.categoryName}). Current stage: ${order.status}. Target date: ${order.estimatedDispatchDate}.`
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

                  {/* Garments List */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B6D1B]">
                      Garments to Stitch
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {order.garments && order.garments.length > 0 ? (
                        order.garments.map((g, idx) => (
                          <span
                            key={`${order._id}-g-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E2BF71]/80 text-[11px] font-bold text-[#4A0D3F]"
                          >
                            <Scissors className="w-3 h-3 text-[#C8942D]" />
                            <span>
                              {g.categoryName}
                              {g.quantity > 1 ? ` ×${g.quantity}` : ''}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E2BF71]/80 text-[11px] font-bold text-[#4A0D3F]">
                          <Scissors className="w-3 h-3 text-[#C8942D]" />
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

                  {/* Instructions */}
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

                {/* Bottom Tailor Action Bar */}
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
                        className="w-full px-3 py-2.5 sm:py-2 pr-8 rounded-xl bg-white border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] focus:outline-none focus:ring-2 focus:ring-[#720156]/20 appearance-none cursor-pointer"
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
                      title="Print Tailor Job Slip"
                      className="sm:hidden p-2.5 rounded-xl bg-white hover:bg-[#FAF0DD] border border-[#E2BF71] text-[#4A0D3F] cursor-pointer transition-colors shrink-0"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {stageIdx < STAGE_INDEX('Stitching In Progress') && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(order, 'Stitching In Progress')}
                        className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] text-xs font-extrabold sm:font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
                      title="Print Tailor Job Slip"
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
