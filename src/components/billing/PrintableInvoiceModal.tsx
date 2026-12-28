'use client';

import React, { useEffect, useState } from 'react';
import { Download, Loader2, Printer, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, sanitizeFileName } from '../../lib/utils';
import { downloadThermalReceiptPng } from '../../lib/thermalReceiptPng';
import { BillInvoice } from '../../types';

interface PrintableInvoiceModalProps {
  invoice: BillInvoice | null;
  onClose: () => void;
}

export function PrintableInvoiceModal({ invoice, onClose }: PrintableInvoiceModalProps) {
  const [printFormat, setPrintFormat] = useState<'a4' | 'thermal'>('a4');
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);

  const handleDownloadThermalPng = async () => {
    if (!invoice) return;
    setIsDownloadingPng(true);
    try {
      await downloadThermalReceiptPng(invoice);
      toast.success(`Downloaded 80mm PNG (${invoice.invoiceNumber})`);
    } catch {
      toast.error('Could not generate 80mm PNG receipt');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  useEffect(() => {
    if (!invoice) return;
    const prevTitle = document.title;
    document.title = sanitizeFileName(invoice.customerName, invoice.invoiceNumber);
    return () => {
      document.title = prevTitle;
    };
  }, [invoice]);

  if (!invoice) return null;

  return (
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
              onClick={handleDownloadThermalPng}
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
                document.title = sanitizeFileName(invoice.customerName, invoice.invoiceNumber);
                window.print();
              }}
              className="royal-btn-shine px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border border-[#FFFDF9] text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-md hover:brightness-105 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice</span>
            </button>
            <button
              type="button"
              onClick={onClose}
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
            <div className="printable-invoice-area mx-auto w-full bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_20px_50px_-14px_rgba(74,13,63,0.18)] overflow-hidden text-[#2B1726]">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#4A0D3F] via-[#E2BF71] to-[#720156]" />

              <div className="px-6 sm:px-9 pt-7 pb-6 border-b border-[#EAD9B7] bg-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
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

                  <div className="sm:text-right flex flex-col sm:items-end gap-2">
                    <h3 className="font-serif text-2xl sm:text-[28px] font-bold tracking-[0.06em] text-[#4A0D3F] uppercase leading-none">
                      INVOICE
                    </h3>

                    <div className="inline-flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#FAF3E6] border border-[#E2BF71] font-mono text-xs font-bold text-[#720156] whitespace-nowrap">
                        {invoice.invoiceNumber}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[9.5px] font-bold uppercase tracking-wider border ${
                          invoice.paymentStatus === 'Voided'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : invoice.paymentStatus === 'Pending'
                              ? 'bg-purple-100 text-purple-800 border-purple-300'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {invoice.paymentStatus === 'Pending' ? 'UNPAID' : invoice.paymentStatus}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#6F4B62] tabular-nums">
                      {new Date(invoice.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      •{' '}
                      {new Date(invoice.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative overflow-hidden px-6 sm:px-9 py-7 space-y-6 bg-white">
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

                <div className="relative z-10 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#FFFDF8]/85 border border-[#EFE2C6] p-4 space-y-1.5 backdrop-blur-[1px]">
                      <span className="block text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#9A7228]">
                        Billed To
                      </span>
                      <p className="font-sans font-bold text-base text-[#4A0D3F]">
                        {invoice.customerName}
                      </p>
                      <div className="text-xs text-[#5B4152] space-y-0.5">
                        <p>
                          <span className="font-semibold text-[#4A0D3F]">Phone:</span>{' '}
                          {invoice.customerPhone || 'Counter Walk-in'}
                        </p>
                        {invoice.customerGstin && (
                          <p>
                            <span className="font-semibold text-[#4A0D3F]">GSTIN:</span>{' '}
                            <span className="font-mono">{invoice.customerGstin}</span>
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
                          <span className="font-medium truncate">{invoice.cashierName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#4A0D3F]">Counter Role</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#720156]">
                            {invoice.cashierRole}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#4A0D3F]">
                            {invoice.paymentStatus === 'Pending' ? 'Payment Status' : 'Payment Mode'}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                              invoice.paymentStatus === 'Pending'
                                ? 'bg-purple-100 border-purple-300 text-purple-800'
                                : 'bg-[#FAF0DD] border-[#E2BF71] text-[#720156]'
                            }`}
                          >
                            {invoice.paymentStatus === 'Pending' ? 'UNPAID' : invoice.paymentMethod}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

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
                        {invoice.items.map((it, idx) => (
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

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                    <div className="sm:col-span-6 space-y-3">
                      {invoice.notes ? (
                        <div className="rounded-2xl bg-[#FFFDF8]/85 border border-[#EFE2C6] p-3.5 text-xs">
                          <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#9A7228] mb-1">
                            Boutique / Tailoring Notes
                          </span>
                          <p className="text-[#4A3243] leading-relaxed">{invoice.notes}</p>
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
                          {formatCurrency(invoice.subtotal)}
                        </span>
                      </div>
                      {invoice.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>
                            Discount (
                            {invoice.discountType === 'percent'
                              ? `${invoice.discountValue}%`
                              : 'Flat'}
                            )
                          </span>
                          <span className="font-semibold tabular-nums">
                            - {formatCurrency(invoice.discountAmount)}
                          </span>
                        </div>
                      )}
                      {invoice.taxAmount > 0 && (
                        <div className="flex justify-between text-[#5B4152]">
                          <span>GST ({invoice.taxRate}%)</span>
                          <span className="font-semibold tabular-nums text-[#2B1726]">
                            {formatCurrency(invoice.taxAmount)}
                          </span>
                        </div>
                      )}
                      {(invoice.advancePaid || 0) > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>
                            Less: Advance Paid
                            {invoice.stitchingOrderNumber
                              ? ` (${invoice.stitchingOrderNumber})`
                              : ''}
                          </span>
                          <span className="tabular-nums">
                            - {formatCurrency(invoice.advancePaid || 0)}
                          </span>
                        </div>
                      )}

                      <div className="mt-2 rounded-xl bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] border border-[#E2BF71] text-[#FCE8A8] px-4 py-3 flex items-center justify-between shadow-sm">
                        <span className="font-sans font-bold text-sm uppercase tracking-wider">
                          {(invoice.advancePaid || 0) > 0 ? 'Net Payable' : 'Grand Total'}
                        </span>
                        <span className="font-sans font-bold text-lg text-white tabular-nums">
                          {formatCurrency(invoice.grandTotal)}
                        </span>
                      </div>

                      {invoice.paymentStatus !== 'Pending' && invoice.paymentMethod === 'Cash' && (
                        <div className="pt-1.5 space-y-1 text-[11px] text-[#5B4152]">
                          <div className="flex justify-between">
                            <span>Cash Received</span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(invoice.amountReceived)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Change Returned</span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(invoice.changeDue)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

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
            <div className="printable-invoice-area mx-auto max-w-[360px] w-full bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_18px_42px_-12px_rgba(74,13,63,0.2)] overflow-hidden text-[#2B1726] text-[11.5px]">
              <div className="h-1 w-full bg-gradient-to-r from-[#4A0D3F] via-[#E2BF71] to-[#720156]" />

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
                    invoice.paymentStatus === 'Voided'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : invoice.paymentStatus === 'Pending'
                        ? 'bg-purple-100 text-purple-800 border-purple-300'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {invoice.paymentStatus === 'Voided'
                    ? 'VOIDED RECEIPT'
                    : invoice.paymentStatus === 'Pending'
                      ? 'UNPAID RECEIPT'
                      : 'PAID TAX RECEIPT'}
                </span>
              </div>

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
                  <div className="space-y-1 pb-3 border-b border-dashed border-[#E2BF71] text-[11px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#6F4B62] font-medium">Invoice #</span>
                      <span className="font-mono font-bold text-[#4A0D3F] whitespace-nowrap">
                        {invoice.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#6F4B62] font-medium">Date &amp; Time</span>
                      <span className="tabular-nums font-medium text-[#2B1726]">
                        {new Date(invoice.createdAt).toLocaleDateString('en-IN')}{' '}
                        {new Date(invoice.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#6F4B62] font-medium">Customer</span>
                      <span className="font-semibold text-[#2B1726] text-right truncate">
                        {invoice.customerName}
                      </span>
                    </div>
                    {invoice.customerPhone && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#6F4B62] font-medium">Phone</span>
                        <span className="tabular-nums font-medium text-[#2B1726]">
                          {invoice.customerPhone}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#6F4B62] font-medium">Cashier</span>
                      <span className="font-medium text-[#2B1726] text-right truncate">
                        {invoice.cashierName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#6F4B62] font-medium">Payment</span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                          invoice.paymentStatus === 'Pending'
                            ? 'bg-purple-100 border-purple-300 text-purple-800'
                            : 'bg-[#FAF0DD] border-[#E2BF71]/70 text-[#720156]'
                        }`}
                      >
                        {invoice.paymentStatus === 'Pending' ? 'UNPAID' : invoice.paymentMethod}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pb-3 border-b border-dashed border-[#E2BF71]">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#9A7228]">
                      <span>Item &amp; Qty × Rate</span>
                      <span>Amount</span>
                    </div>

                    {invoice.items.map((it, idx) => (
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

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between text-[#5B4152]">
                      <span>Subtotal</span>
                      <span className="font-semibold tabular-nums text-[#2B1726]">
                        {formatCurrency(invoice.subtotal)}
                      </span>
                    </div>
                    {invoice.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>
                          Discount (
                          {invoice.discountType === 'percent'
                            ? `${invoice.discountValue}%`
                            : 'Flat'}
                          )
                        </span>
                        <span className="font-semibold tabular-nums">
                          - {formatCurrency(invoice.discountAmount)}
                        </span>
                      </div>
                    )}
                    {invoice.taxAmount > 0 && (
                      <div className="flex justify-between text-[#5B4152]">
                        <span>GST ({invoice.taxRate}%)</span>
                        <span className="font-semibold tabular-nums text-[#2B1726]">
                          {formatCurrency(invoice.taxAmount)}
                        </span>
                      </div>
                    )}
                    {(invoice.advancePaid || 0) > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>
                          Less: Advance Paid
                          {invoice.stitchingOrderNumber
                            ? ` (${invoice.stitchingOrderNumber})`
                            : ''}
                        </span>
                        <span className="tabular-nums">
                          - {formatCurrency(invoice.advancePaid || 0)}
                        </span>
                      </div>
                    )}
                    <div className="mt-2 rounded-xl bg-gradient-to-r from-[#4A0D3F] to-[#720156] border border-[#E2BF71] text-[#FCE8A8] px-3.5 py-2.5 flex items-center justify-between">
                      <span className="font-sans font-bold text-xs uppercase tracking-wider">
                        {(invoice.advancePaid || 0) > 0 ? 'Net Payable' : 'Grand Total'}
                      </span>
                      <span className="font-sans font-bold text-base text-white tabular-nums">
                        {formatCurrency(invoice.grandTotal)}
                      </span>
                    </div>

                    {invoice.paymentStatus !== 'Pending' && invoice.paymentMethod === 'Cash' && (
                      <div className="pt-1 space-y-0.5 text-[10.5px] text-[#5B4152]">
                        <div className="flex justify-between">
                          <span>Cash Received</span>
                          <span className="tabular-nums font-medium">
                            {formatCurrency(invoice.amountReceived)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Change Returned</span>
                          <span className="tabular-nums font-medium">
                            {formatCurrency(invoice.changeDue)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {invoice.notes && (
                    <p className="pt-2 border-t border-[#EEDDBB] text-[10.5px] text-[#5B4152]">
                      <span className="font-bold text-[#4A0D3F]">Notes:</span> {invoice.notes}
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
  );
}
