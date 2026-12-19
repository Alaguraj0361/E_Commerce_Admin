import { StitchingDispatchOrder } from '../types';

export const STATUS_PIPELINE: StitchingDispatchOrder['status'][] = [
  'Order Confirmed',
  'Fabric Received',
  'Pattern Cutting',
  'Embroidery / Aari',
  'Stitching In Progress',
  'Trial / Alteration',
  'Ironing & Packed',
  'Ready for Dispatch',
  'Dispatched',
  'Delivered',
];

const PRIORITY_WEIGHT: Record<string, number> = {
  'Urgent Wedding VIP': 0,
  'Express (48h)': 1,
  Normal: 2,
};

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToLocalDate(dateStr: string, days: number): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return getLocalDateString();
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

export function formatDisplayDate(dateStr: string): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getDayDiffFromDate(estDateStr: string, refDateStr: string): number {
  const p1 = estDateStr.split('-').map((n) => parseInt(n, 10));
  const p2 = refDateStr.split('-').map((n) => parseInt(n, 10));
  if (
    p1.length !== 3 ||
    p2.length !== 3 ||
    p1.some((n) => Number.isNaN(n)) ||
    p2.some((n) => Number.isNaN(n))
  ) {
    return 0;
  }
  const d1 = new Date(p1[0], p1[1] - 1, p1[2]).getTime();
  const d2 = new Date(p2[0], p2[1] - 1, p2[2]).getTime();
  return Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
}

export function isTailorWorkDone(status: StitchingDispatchOrder['status']): boolean {
  return status === 'Ready for Dispatch' || status === 'Dispatched' || status === 'Delivered';
}

function compareTargetOrders(a: StitchingDispatchOrder, b: StitchingDispatchOrder): number {
  const pa = PRIORITY_WEIGHT[a.priority] ?? 3;
  const pb = PRIORITY_WEIGHT[b.priority] ?? 3;
  if (pa !== pb) return pa - pb;
  return (a.estimatedDispatchDate || '').localeCompare(b.estimatedDispatchDate || '');
}

export interface DailyTargetClassification {
  targetDate: string;
  tomorrowDate: string;
  overdue: StitchingDispatchOrder[];
  dueTodayPending: StitchingDispatchOrder[];
  dueTodayCompleted: StitchingDispatchOrder[];
  dueTodayAll: StitchingDispatchOrder[];
  tomorrowPending: StitchingDispatchOrder[];
  alertCount: number;
}

export function classifyDailyTargetOrders(
  orders: StitchingDispatchOrder[],
  targetDateStr: string = getLocalDateString()
): DailyTargetClassification {
  const tomorrowDate = addDaysToLocalDate(targetDateStr, 1);
  const activeManifest = orders.filter((o) => !o.posInvoiceNumber);

  const overdue: StitchingDispatchOrder[] = [];
  const dueTodayPending: StitchingDispatchOrder[] = [];
  const dueTodayCompleted: StitchingDispatchOrder[] = [];
  const tomorrowPending: StitchingDispatchOrder[] = [];

  for (const order of activeManifest) {
    const estDate = (order.estimatedDispatchDate || '').slice(0, 10);
    if (!estDate) continue;
    const done = isTailorWorkDone(order.status);

    if (estDate < targetDateStr && !done) {
      overdue.push(order);
    } else if (estDate === targetDateStr) {
      if (done) {
        dueTodayCompleted.push(order);
      } else {
        dueTodayPending.push(order);
      }
    } else if (estDate === tomorrowDate && !done) {
      tomorrowPending.push(order);
    }
  }

  overdue.sort(compareTargetOrders);
  dueTodayPending.sort(compareTargetOrders);
  dueTodayCompleted.sort(compareTargetOrders);
  tomorrowPending.sort(compareTargetOrders);

  return {
    targetDate: targetDateStr,
    tomorrowDate,
    overdue,
    dueTodayPending,
    dueTodayCompleted,
    dueTodayAll: [...dueTodayPending, ...dueTodayCompleted],
    tomorrowPending,
    alertCount: overdue.length + dueTodayPending.length,
  };
}
