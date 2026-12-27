'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Package,
  Search,
  Truck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Eye,
  RefreshCw,
  ExternalLink,
  MapPin,
  CreditCard,
  X,
  FileText,
  Trash2,
  AlertCircle,
  Loader2,
  Printer,
  Scissors,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Order } from '../../types';
import { toast } from 'sonner';
import { ShippingLabelModal } from '../../components/ui/ShippingLabelModal';
import { PremiumLoader } from '../../components/ui/PremiumLoader';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';

const STATUS_OPTIONS = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
] as const;

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected Order for Inspection / Status update
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState<string>('Processing');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [timelineNote, setTimelineNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete States
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<Order | null>(null);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Shipping Label States
  const [labelOrder, setLabelOrder] = useState<Order | null>(null);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);

  const openShippingLabel = (order: Order) => {
    setLabelOrder(order);
    setIsLabelModalOpen(true);
  };

  const handleOrderUpdatedFromLabel = (updated: Order) => {
    setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    if (selectedOrder?._id === updated._id) {
      setSelectedOrder(updated);
      setTrackingNumber(updated.trackingNumber || '');
    }
  };

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/orders/admin/all?limit=100');
      if (res.data?.success) {
        setOrders(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load orders');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && orders.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const labelId = params.get('labelId');
      if (labelId) {
        const found = orders.find((o) => o._id === labelId || o.orderNumber === labelId);
        if (found) {
          openShippingLabel(found);
        }
      }
    }
  }, [orders]);

  const openOrderDetails = (order: Order) => {
    setSelectedOrder(order);
    setNewStatus(order.orderStatus);
    setTrackingNumber(order.trackingNumber || '');
    setTimelineNote('');
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setIsUpdating(true);
    try {
      const res = await api.put(`/orders/admin/${selectedOrder._id}/status`, {
        orderStatus: newStatus,
        trackingNumber: trackingNumber.trim() || undefined,
        note: timelineNote.trim() || `Status updated to ${newStatus} by Dispatch Console`,
      });

      if (res.data?.success) {
        toast.success(`Order status updated to ${newStatus}`);
        const updated = res.data.data;
        setSelectedOrder(updated);
        setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
        setTimelineNote('');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update order status');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setIsDeleting(true);
    try {
      const res = await api.delete(`/orders/admin/${orderId}`);
      if (res.data?.success) {
        toast.success('Order deleted successfully');
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
        setDeleteConfirmOrder(null);
        if (selectedOrder?._id === orderId) {
          setSelectedOrder(null);
        }
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete order');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClearAllOrders = async () => {
    setIsDeleting(true);
    try {
      const res = await api.delete('/orders/admin/clear-all');
      if (res.data?.success) {
        toast.success(res.data.message || 'All orders permanently deleted');
        setOrders([]);
        setShowClearAllConfirm(false);
        setSelectedOrder(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to clear all orders');
    } finally {
      setIsDeleting(false);
    }
  };


  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const userObj = o.user && typeof o.user === 'object' ? o.user : null;
      const userName = userObj ? `${userObj.firstName || ''} ${userObj.lastName || ''}`.trim() : '';
      const userEmail = userObj?.email || '';
      const orderNum = o.orderNumber || '';
      const custName = o.shippingAddress?.fullName || '';

      const matchesSearch =
        orderNum.toLowerCase().includes(searchQuery.toLowerCase()) ||
        userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
        custName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || o.orderStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchQuery, statusFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Delivered
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-950 border border-sky-300 shadow-2xs">
            <Truck className="w-3.5 h-3.5 text-sky-700" /> Shipped
          </span>
        );
      case 'Processing':
      case 'Packed':
      case 'Confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-amber-700" /> {status}
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-950 border border-rose-300 shadow-2xs">
            <XCircle className="w-3.5 h-3.5 text-rose-700" /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-300 shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-purple-700" /> Pending
          </span>
        );
    }
  };

  const getPaymentBadge = (status: string) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="text-[11px] font-mono font-black text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded shadow-2xs">
            PAID
          </span>
        );
      case 'Pending':
        return (
          <span className="text-[11px] font-mono font-black text-purple-900 bg-purple-100 border border-purple-300 px-2 py-0.5 rounded shadow-2xs">
            PENDING
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-mono font-black text-rose-950 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded shadow-2xs">
            {status?.toUpperCase() || 'UNPAID'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <AdminPageBanner
        badge="Fulfillment & Logistics Console"
        title="Orders &"
        titleHighlight="Logistics"
        countBadge={`${orders.length} Orders`}
        subtitle="Track real-time transactions, process fulfillment milestones, and assign courier tracking."
        actions={
          <div className="flex items-center gap-2.5">
            {orders.length > 0 && (
              <button
                onClick={() => setShowClearAllConfirm(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-300/60 bg-rose-950/60 hover:bg-rose-900/80 text-rose-100 font-semibold text-xs transition-colors backdrop-blur-sm"
                title="Clear all orders from database"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear All Orders
              </button>
            )}
            <button
              onClick={fetchOrders}
              className="p-2.5 rounded-xl border border-[#E2BF71]/65 bg-white/10 hover:bg-white/20 text-[#FCE8A8] transition-colors backdrop-blur-sm"
              title="Refresh List"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {/* Order Type Navigation: Ready-to-Wear vs Bespoke Stitching Atelier */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#E2BF71]/45 pb-3">
        <span className="px-4 py-2 rounded-full text-xs font-bold bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] flex items-center gap-2 shadow-xs">
          <Package className="w-3.5 h-3.5 text-[#FCE8A8]" />
          <span>Ready-to-Wear Orders ({orders.length})</span>
        </span>
        <Link
          href="/stitching/dispatch"
          className="px-4 py-2 rounded-full text-xs font-bold bg-white text-[#4A0D3F] hover:bg-[#FAF3E6] border border-[#DFBE76] hover:border-[#720156] flex items-center gap-2 transition-all shadow-2xs"
        >
          <Scissors className="w-3.5 h-3.5 text-[#720156]" />
          <span>Bespoke Stitching Atelier Orders →</span>
        </Link>
      </div>

      {/* Filter and Tabs */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] p-4 rounded-[22px] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by order number or customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#FFFDF8] border border-[#DFBE76]/85 text-[#2B1726] text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[#720156] focus:ring-2 focus:ring-[#720156]/15 transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {['all', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab
                  ? 'bg-gradient-to-r from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border border-[#E2BF71] font-bold shadow-xs'
                  : 'bg-[#FFFDF8] text-[#5B2E48] hover:text-[#4A0D3F] border border-[#DFBE76]'
              }`}
            >
              {tab === 'all' ? 'All Orders' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border-[1.5px] border-[#E2BF71] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B1726] min-w-[760px]">
            <thead className="bg-gradient-to-r from-[#FAF3E6] via-[#FDF7EC] to-[#F6E8CC] text-[#5B2E48] font-bold border-b border-[#E2BF71]/60 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Order ID &amp; Date</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Items Summary</th>
                <th className="py-3.5 px-4">Financials</th>
                <th className="py-3.5 px-4">Fulfillment</th>
                <th className="py-3.5 px-4">Tracking</th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEDDBB]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8">
                    <PremiumLoader
                      title="Loading Order Manifests..."
                      subtitle="Retrieving customer transactions, delivery checkpoints and courier tracking..."
                      compact
                    />
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#6F4B62] font-serif">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const userObj = order.user && typeof order.user === 'object' ? order.user : null;
                  const isGuestOrder = Boolean(order.isGuest || !userObj);
                  const customerName =
                    order.shippingAddress?.fullName ||
                    (userObj ? `${userObj.firstName || ''} ${userObj.lastName || ''}`.trim() : '') ||
                    'Guest Customer';
                  const customerEmail =
                    userObj?.email ||
                    order.guestEmail ||
                    order.shippingAddress?.email ||
                    (isGuestOrder ? 'Guest Checkout' : 'Registered account');

                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-[#FFF9EE]/80 transition-colors group cursor-pointer"
                      onClick={() => openOrderDetails(order)}
                    >
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-[#4A0D3F] hover:text-[#720156] hover:underline">
                          #{order.orderNumber}
                        </p>
                        <p className="text-[10px] text-[#6F4B62] font-medium mt-0.5">{formatDate(order.createdAt)}</p>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-[#4A0D3F]">{customerName}</p>
                          {isGuestOrder && (
                            <span className="bg-[#FAF1E3] text-[#720156] border border-[#E2BF71] text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                              Guest
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[#6F4B62]">{customerEmail}</p>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {order.items?.slice(0, 3).map((item, i) => (
                            <div
                              key={i}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF8] border border-[#DFBE76] relative overflow-hidden flex-shrink-0"
                            >
                              <Image
                                src={item.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'}
                                alt={item.name}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ))}
                          {order.items && order.items.length > 3 && (
                            <span className="text-[10px] font-mono text-[#6F4B62] pl-1">
                              +{order.items.length - 3}
                            </span>
                          )}
                          <span className="text-[11px] text-[#5B2E48] ml-1">
                            ({order.items?.reduce((s, it) => s + it.quantity, 0)} pcs)
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-[#4A0D3F] text-xs">
                          {formatCurrency(order.total)}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          {getPaymentBadge(order.paymentStatus)}
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#4A0D3F] bg-[#FAF3E6] px-2 py-0.5 rounded border border-[#DFBE76]">
                            {order.paymentMethod === 'razorpay'
                              ? 'UPI / Online'
                              : order.paymentMethod === 'cod'
                              ? 'COD'
                              : order.paymentMethod}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">{getStatusBadge(order.orderStatus)}</td>

                      <td className="py-3 px-4 font-mono text-[11px]">
                        {order.trackingNumber ? (
                          <span className="text-[#4A0D3F] font-mono font-bold bg-[#FAF3E6] px-2.5 py-1 rounded-lg border border-[#DFBE76]">
                            {order.trackingNumber}
                          </span>
                        ) : (
                          <span className="text-[#6F4B62] font-medium bg-[#FFFDF8] px-2.5 py-1 rounded-lg border border-[#DFBE76]/60">
                            Not assigned
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openShippingLabel(order);
                            }}
                            className="royal-btn-shine px-3 py-1.5 bg-gradient-to-r from-[#580142] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71]/80 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95"
                            title="Generate & Print Shipping Label"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#FCE8A8]" />
                            <span>Label</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openOrderDetails(order);
                            }}
                            className="px-3 py-1.5 bg-[#FAF3E6] hover:bg-[#F3E4C8] border border-[#DFBE76] text-[#4A0D3F] rounded-xl text-xs font-semibold transition-colors"
                          >
                            Inspect
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmOrder(order);
                            }}
                            className="p-1.5 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                            title="Delete Order Record"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Order Details & Status Updater Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] max-w-2xl w-full overflow-hidden shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)] my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#3D0231] via-[#580142] to-[#3D0231] px-6 py-4 flex items-center justify-between border-b border-[#E2BF71]/70 text-white shrink-0">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-white font-serif">
                    Order #{selectedOrder.orderNumber}
                  </h2>
                  {getStatusBadge(selectedOrder.orderStatus)}
                </div>
                <p className="text-xs text-[#EFE1BD] mt-1">
                  Placed on {formatDate(selectedOrder.createdAt)} • Payment:{' '}
                  <span className="uppercase font-mono text-[#FCE8A8]">
                    {selectedOrder.paymentMethod}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openShippingLabel(selectedOrder)}
                  className="royal-btn-shine px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border border-[#FFFDF9] font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Label
                </button>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 rounded-lg text-[#FCE8A8] hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Quick Status Updater Form */}
              <form
                onSubmit={handleUpdateStatus}
                className="p-4 bg-[#FAF3E6] border border-[#DFBE76] rounded-2xl space-y-3"
              >
                <h3 className="text-xs font-bold text-[#4A0D3F] uppercase tracking-wider flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#720156]" /> Dispatch &amp; Status Control
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#4A0D3F] block mb-1 font-bold">
                      Change Fulfillment Status
                    </label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full bg-white border border-[#DFBE76] text-xs font-medium text-[#2B1726] rounded-xl px-3 py-2 focus:outline-none focus:border-[#720156]"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#4A0D3F] block mb-1 font-bold">
                      Courier Tracking Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. DHL-9982410"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      className="w-full bg-white border border-[#DFBE76] text-xs font-mono font-medium text-[#2B1726] rounded-xl px-3 py-2 focus:outline-none focus:border-[#720156]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-[#4A0D3F] block mb-1 font-bold">
                    Milestone Note (recorded in timeline)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Handed over to air freight carrier hub"
                    value={timelineNote}
                    onChange={(e) => setTimelineNote(e.target.value)}
                    className="w-full bg-white border border-[#DFBE76] text-xs font-medium text-[#2B1726] rounded-xl px-3 py-2 focus:outline-none focus:border-[#720156]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => openShippingLabel(selectedOrder)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-[#FFF9EE] text-[#4A0D3F] border border-[#E2BF71] font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#720156]" />
                    Generate Shipping Label
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="royal-btn-shine px-5 py-2 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#580344] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71] font-bold text-xs transition-all shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isUpdating ? 'Updating...' : 'Update Fulfillment Status'}
                  </button>
                </div>
              </form>

              {/* Line Items */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#4A0D3F] uppercase tracking-wider flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#720156]" /> Manifest Line Items (
                  {selectedOrder.items?.length})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedOrder.items?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-white border border-[#DFBE76]/75 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#FFFDF8] border border-[#DFBE76] relative overflow-hidden flex-shrink-0">
                          <Image
                            src={item.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'}
                            alt={item.name}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-[#4A0D3F] text-xs">{item.name}</p>
                          <p className="text-[10px] text-[#6F4B62] font-mono">
                            Qty: {item.quantity} × {formatCurrency(item.price)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-[#4A0D3F] text-xs">
                        {formatCurrency(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Destination & Financial Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-[#DFBE76]/80 rounded-xl space-y-2">
                  <h4 className="text-[11px] font-bold text-[#5B2E48] uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#720156]" /> Delivery Address
                  </h4>
                  <div className="text-xs text-[#2B1726] space-y-0.5">
                    <p className="font-bold text-[#4A0D3F]">{selectedOrder.shippingAddress?.fullName}</p>
                    <p>{selectedOrder.shippingAddress?.addressLine1}</p>
                    {selectedOrder.shippingAddress?.addressLine2 && (
                      <p>{selectedOrder.shippingAddress?.addressLine2}</p>
                    )}
                    <p>
                      {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state}{' '}
                      {selectedOrder.shippingAddress?.postalCode}
                    </p>
                    <p className="text-[#6F4B62]">{selectedOrder.shippingAddress?.country}</p>
                    <p className="text-[#5B2E48] font-mono text-[11px] pt-1">
                      Phone: {selectedOrder.shippingAddress?.phone}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-white border border-[#DFBE76]/80 rounded-xl space-y-2">
                  <h4 className="text-[11px] font-bold text-[#5B2E48] uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#720156]" /> Financial Summary
                  </h4>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-[#5B2E48]">
                      <span>Subtotal:</span>
                      <span className="font-mono">{formatCurrency(selectedOrder.subtotal)}</span>
                    </div>
                    {selectedOrder.discount > 0 && (
                      <div className="flex justify-between text-emerald-800 font-semibold">
                        <span>Discount ({selectedOrder.couponCode || 'Coupon'}):</span>
                        <span className="font-mono">-{formatCurrency(selectedOrder.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#5B2E48]">
                      <span>Shipping:</span>
                      <span className="font-mono">{formatCurrency(selectedOrder.shippingFee)}</span>
                    </div>
                    <div className="flex justify-between text-[#5B2E48]">
                      <span>Tax:</span>
                      <span className="font-mono">{formatCurrency(selectedOrder.tax)}</span>
                    </div>
                    <div className="flex justify-between text-[#4A0D3F] font-bold pt-2 border-t border-[#EEDDBB]">
                      <span>Total Amount:</span>
                      <span className="font-mono text-[#720156] text-sm">
                        {formatCurrency(selectedOrder.total)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-1 text-[#5B2E48]">
                      <span>Payment Method:</span>
                      <span className="font-semibold text-[#4A0D3F]">
                        {selectedOrder.paymentMethod === 'razorpay'
                          ? 'UPI & Online (Razorpay)'
                          : selectedOrder.paymentMethod === 'cod'
                          ? 'Cash on Delivery (COD)'
                          : selectedOrder.paymentMethod}
                      </span>
                    </div>
                    {selectedOrder.razorpayPaymentId && (
                      <div className="flex justify-between items-center text-[11px] font-mono text-[#6F4B62]">
                        <span>Payment Ref:</span>
                        <span>{selectedOrder.razorpayPaymentId}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Timeline History */}
              <div className="space-y-3 border-t border-[#EEDDBB]/70 pt-4">
                <h4 className="text-xs font-bold text-[#5B2E48] uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#720156]" /> Milestone Tracking Audit Log
                </h4>
                <div className="space-y-2">
                  {selectedOrder.timeline?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 text-xs p-2.5 rounded-lg bg-[#FAF3E6]/65 border border-[#DFBE76]/60"
                    >
                      <div className="w-2 h-2 rounded-full bg-[#720156] mt-1.5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#4A0D3F] uppercase text-[11px]">
                            {item.status}
                          </span>
                          <span className="text-[10px] text-[#6F4B62] font-mono">
                            {formatDate(item.timestamp)}
                          </span>
                        </div>
                        {item.note && <p className="text-[#5B2E48] text-[11px] mt-0.5">{item.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Actions Footer */}
              <div className="flex items-center justify-between border-t border-[#EEDDBB]/70 pt-4">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOrder(selectedOrder)}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Order Record
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-5 py-2 rounded-xl bg-white hover:bg-[#FAF3E6] text-[#4A0D3F] border border-[#E2BF71] text-xs font-semibold transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Order Confirmation Modal */}
      {deleteConfirmOrder && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] p-6 max-w-sm w-full space-y-4 shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)]">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <h3 className="font-serif font-bold text-[#4A0D3F] text-base">Delete Order?</h3>
            </div>
            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to permanently delete order{' '}
              <span className="font-mono font-bold text-[#4A0D3F]">
                #{deleteConfirmOrder.orderNumber}
              </span>
              ? This action will remove the record from the database and cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirmOrder(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => handleDeleteOrder(deleteConfirmOrder._id)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Orders Confirmation Modal */}
      {showClearAllConfirm && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border-[1.5px] border-[#E2BF71] rounded-[24px] p-6 max-w-md w-full space-y-4 shadow-[0_28px_68px_-14px_rgba(61,2,49,0.35)]">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <h3 className="font-serif font-bold text-[#4A0D3F] text-base">Clear All Orders?</h3>
            </div>
            <p className="text-xs text-[#5B2E48] leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-[#4A0D3F]">ALL ({orders.length}) orders</strong> from the database?
              All order numbers, payment transactions, and shipping manifests will be permanently purged.
            </p>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>This will also reset your total transactions and dashboard sales trajectory metrics.</span>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowClearAllConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5B2E48] hover:text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleClearAllOrders}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Permanently Delete All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shipping Label Modal */}
      <ShippingLabelModal
        order={labelOrder}
        isOpen={isLabelModalOpen}
        onClose={() => {
          setIsLabelModalOpen(false);
          setLabelOrder(null);
        }}
        onOrderUpdated={handleOrderUpdatedFromLabel}
      />
    </div>
  );
}
