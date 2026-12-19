'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BellRing,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowRight,
  Crown,
  Zap,
  Scissors,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { useStitchingStore } from '../../store/stitchingStore';
import {
  classifyDailyTargetOrders,
  formatDisplayDate,
  getDayDiffFromDate,
  getLocalDateString,
} from '../../lib/dailyTarget';

interface DailyTargetNotifierProps {
  variant?: 'desktop' | 'mobile';
}

const POLL_INTERVAL_MS = 180000; // 3 minutes

export const DailyTargetNotifier = ({ variant = 'desktop' }: DailyTargetNotifierProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAdminAuthStore();
  const dispatchOrders = useStitchingStore((s) => s.dispatchOrders);
  const fetchDispatchOrders = useStitchingStore((s) => s.fetchDispatchOrders);

  const [isOpen, setIsOpen] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    'default'
  );
  const wrapperRef = useRef<HTMLDivElement>(null);

  const isEligible = Boolean(user && ['admin', 'manager', 'tailor'].includes(user.role));
  const todayStr = getLocalDateString();

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    setNotifPermission(Notification.permission);
  }, []);

  // Poll dispatch orders so newly assigned target jobs surface live
  useEffect(() => {
    if (!isEligible) return;
    let active = true;

    const load = async () => {
      await fetchDispatchOrders();
      if (active) setHasFetched(true);
    };

    if (variant === 'desktop') {
      load();
      const timer = window.setInterval(load, POLL_INTERVAL_MS);
      return () => {
        active = false;
        window.clearInterval(timer);
      };
    } else {
      // Mobile relies on store sync; still ensure loaded once on small screens
      if (dispatchOrders.length === 0) {
        load();
      } else {
        setHasFetched(true);
      }
      return () => {
        active = false;
      };
    }
  }, [isEligible, fetchDispatchOrders, variant]);

  const stats = useMemo(
    () => classifyDailyTargetOrders(dispatchOrders, todayStr),
    [dispatchOrders, todayStr]
  );

  const alertOrders = useMemo(
    () => [...stats.overdue, ...stats.dueTodayPending],
    [stats.overdue, stats.dueTodayPending]
  );

  // One-time-per-session toast + optional desktop notification alert
  useEffect(() => {
    if (!isEligible || !hasFetched || !user || stats.alertCount === 0) return;
    if (typeof window === 'undefined') return;

    const storageKey = `nalmara_daily_target_toast_${todayStr}_${user._id || user.email || user.role}`;
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, 'shown');

    const topNames = alertOrders
      .slice(0, 3)
      .map((o) => o.customerName)
      .join(', ');
    const moreCount = alertOrders.length > 3 ? ` +${alertOrders.length - 3} more` : '';
    const title =
      stats.overdue.length > 0
        ? `Daily Target: ${stats.dueTodayPending.length} due today • ${stats.overdue.length} overdue`
        : `Daily Target: ${stats.dueTodayPending.length} customer${
            stats.dueTodayPending.length > 1 ? 's' : ''
          } due today`;
    const body = `Complete for: ${topNames}${moreCount}`;

    toast.warning(title, {
      description: body,
      duration: 8000,
      action: {
        label: 'Open Daily Target',
        onClick: () => router.push('/stitching/daily-target'),
      },
    });

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const n = new Notification('Nalmara Tailor Daily Target', {
          body: `${title} — ${body}`,
          icon: '/images/nalmara_logo.png',
        });
        n.onclick = () => {
          window.focus();
          router.push('/stitching/daily-target');
          n.close();
        };
      } catch {
        // Ignore browsers blocking constructor notifications
      }
    }
  }, [isEligible, hasFetched, user, stats, alertOrders, todayStr, router]);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
      window.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Browser desktop notifications are not supported on this device.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        toast.success('Desktop target alerts enabled!');
        if (stats.alertCount > 0) {
          try {
            new Notification('Nalmara Daily Target Alerts Active', {
              body: `${stats.alertCount} customer order${
                stats.alertCount > 1 ? 's' : ''
              } need attention today.`,
              icon: '/images/nalmara_logo.png',
            });
          } catch {
            // Android Chrome may require ServiceWorkerRegistration.showNotification
          }
        }
      } else if (result === 'denied') {
        toast.error('Notifications blocked in browser settings. In-app alerts remain active.');
      }
    } catch {
      toast.error('Could not enable browser notifications.');
    }
  };

  if (!isEligible) return null;

  const isMobile = variant === 'mobile';
  const hasOverdue = stats.overdue.length > 0;

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Daily Stitching Target Notifications"
        title={`Daily Target Alerts (${stats.alertCount} pending)`}
        className={`relative flex items-center justify-center rounded-full transition-all cursor-pointer ${
          isMobile
            ? 'p-2 bg-white/10 hover:bg-white/20 border border-[#E2BF71]/60 text-[#FCE8A8]'
            : 'w-9 h-9 bg-[#FAF3E6] hover:bg-[#F3DFB4] border border-[#E2BF71] text-[#4A0D3F] shadow-2xs'
        }`}
      >
        {stats.alertCount > 0 ? (
          <BellRing
            className={`w-4 h-4 ${
              hasOverdue
                ? isMobile
                  ? 'text-[#FFE082] animate-pulse'
                  : 'text-rose-600 animate-pulse'
                : ''
            }`}
          />
        ) : (
          <Bell className="w-4 h-4" />
        )}

        {stats.alertCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-extrabold text-white flex items-center justify-center shadow-sm border border-white ${
              hasOverdue ? 'bg-rose-600' : 'bg-[#720156]'
            }`}
          >
            {stats.alertCount > 99 ? '99+' : stats.alertCount}
          </span>
        )}
      </button>

      {isOpen && isMobile && (
        <div
          className="fixed inset-0 z-40 bg-[#2B0021]/45 backdrop-blur-[1px]"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {isOpen && (
        <div
          className={`z-50 rounded-2xl bg-[#FFFDF9] border-[1.5px] border-[#E2BF71] shadow-[0_20px_50px_-10px_rgba(43,0,33,0.32)] overflow-hidden text-[#2B1726] flex flex-col ${
            isMobile
              ? 'fixed inset-x-3 top-[66px] max-h-[calc(100dvh-84px)]'
              : 'absolute right-0 mt-2.5 w-[370px] max-w-[92vw]'
          }`}
        >
          {/* Dropdown Header */}
          <div
            className="px-4 py-3.5 text-white flex items-center justify-between gap-2 shrink-0"
            style={{
              background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)',
            }}
          >
            <div className="min-w-0">
              <p className="text-[10px] font-sans font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                Today&apos;s Tailor Target
              </p>
              <p className="font-serif font-bold text-sm truncate">
                {formatDisplayDate(todayStr)}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {notifPermission === 'granted' ? (
                <span className="px-2 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/60 text-emerald-100 text-[9.5px] font-bold uppercase tracking-wider">
                  Alerts On
                </span>
              ) : notifPermission !== 'unsupported' ? (
                <button
                  type="button"
                  onClick={handleEnableBrowserAlerts}
                  className="px-2.5 py-1 rounded-full bg-[#FCE8A8] hover:bg-[#FFF6D6] text-[#3D0231] text-[10px] font-extrabold cursor-pointer transition-colors"
                >
                  Enable Alerts
                </button>
              ) : null}

              {isMobile && (
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 rounded-full hover:bg-white/15 text-[#FCE8A8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Summary Pills */}
          <div className="px-4 py-2.5 bg-[#FAF3E6]/75 border-b border-[#E2BF71]/50 flex flex-wrap items-center gap-2 text-[11px] font-bold shrink-0">
            <Link
              href="/stitching/overdue"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors"
            >
              <AlertTriangle className="w-3 h-3 text-rose-600" />
              {stats.overdue.length} Overdue
            </Link>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300">
              <Clock className="w-3 h-3 text-amber-700" />
              {stats.dueTodayPending.length} Due Today
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 sm:ml-auto">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              {stats.dueTodayCompleted.length} Done
            </span>
          </div>

          {/* Customer List */}
          <div className="flex-1 overflow-y-auto max-h-[52dvh] sm:max-h-[320px] divide-y divide-[#EEDDBB]/70">
            {alertOrders.length === 0 ? (
              <div className="px-5 py-8 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="font-serif font-bold text-sm text-[#4A0D3F]">
                  All daily targets completed!
                </p>
                <p className="text-[11px] text-[#6F4B62]">
                  No pending or overdue stitching jobs for today.
                </p>
              </div>
            ) : (
              alertOrders.slice(0, 8).map((order) => {
                const diff = getDayDiffFromDate(
                  (order.estimatedDispatchDate || '').slice(0, 10),
                  todayStr
                );
                const isOverdue = diff < 0;
                const garmentSummary =
                  order.garments && order.garments.length > 0
                    ? order.garments
                        .map((g) => (g.quantity > 1 ? `${g.categoryName} ×${g.quantity}` : g.categoryName))
                        .join(', ')
                    : order.categoryName;

                return (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      router.push(isOverdue ? '/stitching/overdue' : '/stitching/daily-target');
                    }}
                    className="w-full text-left px-4 py-3.5 hover:bg-[#FAF3E6]/70 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-sans font-bold text-xs text-[#2B1726] truncate">
                          {order.customerName}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#FAF0DD] text-[#720156] border border-[#E2BF71]/60">
                          {order.stitchingOrderNumber}
                        </span>
                        {order.priority === 'Urgent Wedding VIP' && (
                          <Crown className="w-3 h-3 text-rose-600 shrink-0" />
                        )}
                        {order.priority === 'Express (48h)' && (
                          <Zap className="w-3 h-3 text-amber-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#5B4152] flex items-center gap-1 truncate">
                        <Scissors className="w-3 h-3 text-[#C8942D] shrink-0" />
                        <span className="truncate">{garmentSummary}</span>
                      </p>
                      <span className="inline-block text-[10px] font-semibold text-[#720156]">
                        Stage: {order.status}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase shrink-0 border ${
                        isOverdue
                          ? 'bg-rose-50 text-rose-700 border-rose-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {isOverdue ? `${Math.abs(diff)}d Late` : 'Today'}
                    </span>
                  </button>
                );
              })
            )}
            {alertOrders.length > 8 && (
              <p className="px-4 py-2 text-center text-[10.5px] font-semibold text-[#8A6020] bg-[#FAF8F5]">
                +{alertOrders.length - 8} more jobs on Daily Target page
              </p>
            )}
          </div>

          {/* Footer Link */}
          <div className="p-3 bg-[#FAF8F5] border-t border-[#E2BF71]/60 shrink-0 flex items-center gap-2">
            {stats.overdue.length > 0 && (
              <Link
                href="/stitching/overdue"
                onClick={() => setIsOpen(false)}
                className="py-2.5 px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-all shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Overdue ({stats.overdue.length})</span>
              </Link>
            )}
            <Link
              href="/stitching/daily-target"
              onClick={() => setIsOpen(false)}
              className="flex-1 py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-[#720156] to-[#4A0238] hover:from-[#8C026B] hover:to-[#5B0445] text-[#FCE8A8] text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-all"
            >
              <span>Daily Target</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
