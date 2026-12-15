'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  Package,
  Users,
  ShoppingBag,
  AlertTriangle,
  Clock,
  TrendingUp,
  Tag,
  ArrowRight,
  Plus,
  ArrowUpRight,
  Printer,
  Scissors,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { ShippingLabelModal } from '../components/ui/ShippingLabelModal';
import { PremiumLoader } from '../components/ui/PremiumLoader';
import { AdminPageBanner } from '../components/layout/AdminPageBanner';

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [labelOrder, setLabelOrder] = useState<any>(null);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setIsLoading(true);
        const res = await api.get('/admin/analytics');
        if (res.data?.success && res.data.data) {
          setAnalytics(res.data.data);
        }
      } catch (error) {
        console.error('Failed to load admin analytics:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <PremiumLoader
          title="Loading Executive Operations Dashboard..."
          subtitle="Compiling real-time revenue analytics, order pipelines, stock thresholds and sales performance..."
        />
      </div>
    );
  }

  const metrics = analytics?.metrics || {
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    pendingOrders: 0,
    lowStockCount: 0,
  };
  const salesChart = Array.isArray(analytics?.salesChart) ? analytics.salesChart : [];
  const recentOrders = Array.isArray(analytics?.recentOrders) ? analytics.recentOrders : [];
  const lowStockProducts = Array.isArray(analytics?.lowStockProducts) ? analytics.lowStockProducts : [];

  const statCards = [
    {
      title: 'Net Revenue',
      value: formatCurrency(metrics.totalRevenue || 0),
      icon: IndianRupee,
      color: 'text-emerald-700',
      bg: 'bg-emerald-50 border-emerald-200',
    },
    {
      title: 'Total Transactions',
      value: metrics.totalOrders,
      icon: Package,
      color: 'text-[#9B6D1B]',
      bg: 'bg-[#FAF3E6] border-[#E2BF71]/70',
    },
    {
      title: 'Client Database',
      value: metrics.totalCustomers,
      icon: Users,
      color: 'text-[#720156]',
      bg: 'bg-[#FDF4FA] border-[#E2BF71]/70',
    },
    {
      title: 'Active Products',
      value: metrics.totalProducts,
      icon: ShoppingBag,
      color: 'text-[#4A0D3F]',
      bg: 'bg-[#FAF3E6] border-[#E2BF71]/70',
    },
    {
      title: 'Pending Dispatch',
      value: metrics.pendingOrders,
      icon: Clock,
      color: 'text-amber-700',
      bg: 'bg-amber-50 border-amber-200',
    },
    {
      title: 'Low Stock Alerts',
      value: metrics.lowStockCount,
      icon: AlertTriangle,
      color: 'text-rose-700',
      bg: 'bg-rose-50 border-rose-200',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Royal Plum Velvet Command Banner */}
      <AdminPageBanner
        badge="Nalmara Fashion • Executive Suite"
        title="Royal Operations"
        titleHighlight="Command"
        subtitle="Real-time boutique revenue telemetry, storefront inventory alerts, and bespoke tailoring workflows."
        actions={
          <>
            <Link
              href="/products"
              className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:brightness-105 text-[#3D0231] border border-[#FFFDF9] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] flex items-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4" /> Add Product
            </Link>
            <Link
              href="/orders"
              className="royal-btn-shine bg-white/10 hover:bg-white/20 text-[#FCE8A8] border border-[#E2BF71]/80 px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors backdrop-blur-sm"
            >
              Review Orders
            </Link>
            <Link
              href="/stitching/dispatch"
              className="royal-btn-shine bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] hover:scale-[1.03] text-[#3D0231] border border-[#FFFDF9] px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-[0_6px_18px_rgba(226,191,113,0.35)] flex items-center gap-1.5"
            >
              <Scissors className="w-3.5 h-3.5 text-[#3D0231]" />
              <span>Stitching Atelier</span>
            </Link>
          </>
        }
      />

      {/* 1. Stat Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div
              key={i}
              className="atelier-card-sheen p-4 bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] hover:border-[#C8942D] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#6F4B62] leading-snug">
                  {stat.title}
                </span>
                <div className={`p-1.5 sm:p-2 rounded-xl border ${stat.bg} ${stat.color} flex-shrink-0`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <span className="text-lg sm:text-xl font-sans font-bold tabular-nums text-[#4A0D3F] tracking-tight">
                {stat.value}
              </span>
            </div>
          );
        })}
      </div>

      {/* 2. 7-Day Sales Volume Graph */}
      <div className="atelier-card-sheen p-5 sm:p-7 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase font-bold tracking-[0.18em] text-[#9B6D1B]">
              Cash Flow Analytics
            </span>
            <h3 className="text-xl font-serif font-bold text-[#4A0D3F] mt-0.5">
              Weekly Revenue Trajectory
            </h3>
          </div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Healthy Settlement Rate
          </span>
        </div>

        <div className="h-56 flex items-end justify-between gap-3 pt-6 border-b border-[#E2BF71]/50">
          {salesChart.map((day: any, idx: number) => {
            const maxVal = Math.max(...salesChart.map((d: any) => d.sales || 0), 100);
            const heightPercent = Math.max(12, (day.sales / maxVal) * 100);

            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 group">
                <span className="text-[10px] font-mono font-bold text-[#4A0D3F] opacity-0 group-hover:opacity-100 transition-opacity">
                  {formatCurrency(day.sales)}
                </span>
                <div
                  className="w-full max-w-[54px] bg-gradient-to-t from-[#4A0D3F] via-[#720156] to-[#E2BF71] group-hover:from-[#3D0231] group-hover:to-[#FCE8A8] rounded-t-xl transition-all duration-300 shadow-xs"
                  style={{ height: `${heightPercent}%` }}
                />
                <span className="text-[10px] font-mono font-semibold text-[#6F4B62] truncate w-full text-center">
                  {(day?.date || '').slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Recent Transactions + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Recent Orders */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">Recent Transactions</h3>
            <Link
              href="/orders"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              All Orders <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          <div className="divide-y divide-[#EEDDBB]/70 text-xs">
            {recentOrders.map((order: any) => (
              <div key={order._id} className="py-3.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#4A0D3F] block">
                    {order.orderNumber}
                  </span>
                  <span className="text-[#6F4B62]">
                    {order.shippingAddress?.fullName || 'Customer'} • {order.items?.length || 0} artifacts
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-bold text-[#4A0D3F] block">
                      {formatCurrency(order.total)}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        order.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-900 border-amber-300'
                      }`}
                    >
                      {order.paymentStatus}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setLabelOrder(order);
                      setIsLabelModalOpen(true);
                    }}
                    className="royal-btn-shine px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#580142] to-[#3D0231] hover:brightness-110 text-[#FCE8A8] border border-[#E2BF71]/80 font-bold transition-all flex items-center gap-1 shadow-xs active:scale-95 text-xs"
                    title="Generate & Print Shipping Label"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Label</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Watch */}
        <div className="p-6 bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEDDBB]/70 pb-3">
            <div className="flex items-center gap-2 text-[#4A0D3F] font-serif font-bold text-lg">
              <AlertTriangle className="w-5 h-5 text-rose-600" /> Low Inventory Watch
            </div>
            <Link
              href="/products"
              className="text-xs font-bold text-[#720156] hover:text-[#4A0D3F] flex items-center gap-1"
            >
              Manage Catalog <ArrowUpRight className="w-3.5 h-3.5 text-[#C8942D]" />
            </Link>
          </div>

          <div className="divide-y divide-[#EEDDBB]/70 text-xs">
            {lowStockProducts.length === 0 ? (
              <p className="text-[#6F4B62] py-8 text-center font-serif italic">
                All inventory thresholds are satisfied.
              </p>
            ) : (
              lowStockProducts.map((prod: any) => (
                <div key={prod._id} className="py-3.5 flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-[#4A0D3F] line-clamp-1">{prod.name}</h4>
                    <span className="font-mono text-[#6F4B62] text-[11px]">{prod.sku}</span>
                  </div>
                  <span className="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded-full text-xs">
                    {prod.stock} left in stock
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Shipping Label Modal */}
      <ShippingLabelModal
        order={labelOrder}
        isOpen={isLabelModalOpen}
        onClose={() => {
          setIsLabelModalOpen(false);
          setLabelOrder(null);
        }}
      />
    </div>
  );
}
