'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  MessageCircle,
  X,
  Send,
  CheckCircle2,
  Users,
  Sparkles,
  RotateCcw,
  Phone,
  AlertCircle,
  CheckSquare,
  Square,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { User } from '../../types';

interface BulkWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: User[];
}

function normalizeIndiaPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

function getCustomerName(u: User): string {
  const full = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  return full || 'Valued Customer';
}

const QUICK_TEMPLATES = [
  {
    label: 'New Saree Arrivals',
    content:
      'New trending Silk & Designer Saree collections have just arrived at Nalmara Fashion Boutique, Thoothukudi! ✨\n\nExplore our latest arrivals online:\nhttps://www.nalmarafashion.com/shop\n\nVisit our boutique or reply to book your favourite piece!',
  },
  {
    label: 'Festive Offer',
    content:
      'Warm greetings from Nalmara Fashion Boutique! 🌸\n\nSpecial festive collections in Sarees, Girls Party Wear Gowns & Custom Bridal Blouse Stitching are now open.\n\nShop now: https://www.nalmarafashion.com',
  },
  {
    label: 'Stitching Open',
    content:
      'Bespoke Aari Work, Designer Blouses, Chudithar & Custom Gown stitching slots are open at Nalmara Fashion Atelier, Thoothukudi! ✂️✨\n\nBook your slot: https://www.nalmarafashion.com/stitching-services',
  },
];

export function BulkWhatsAppModal({ isOpen, onClose, customers }: BulkWhatsAppModalProps) {
  const [greeting, setGreeting] = useState('Hii');
  const [messageBody, setMessageBody] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  // Only storefront customers (role === 'customer' or unspecified)
  const storefrontCustomers = useMemo(
    () => customers.filter((u) => !u.role || u.role === 'customer'),
    [customers]
  );

  const customersWithPhone = useMemo(
    () =>
      storefrontCustomers
        .map((u) => ({
          user: u,
          id: String((u as any)._id || u.id || ''),
          name: getCustomerName(u),
          rawPhone: u.phone || '',
          waPhone: normalizeIndiaPhone(u.phone),
        }))
        .filter((item) => item.id && item.waPhone.length >= 10),
    [storefrontCustomers]
  );

  const customersWithoutPhoneCount = storefrontCustomers.length - customersWithPhone.length;

  useEffect(() => {
    if (isOpen) {
      setSelectedIds(new Set(customersWithPhone.map((c) => c.id)));
      setSentIds(new Set());
    }
  }, [isOpen, customersWithPhone]);

  if (!isOpen) return null;

  const buildMessage = (name: string) => {
    const cleanGreeting = greeting.trim() || 'Hii';
    const cleanBody = messageBody.trim();
    return cleanBody ? `${cleanGreeting} ${name},\n\n${cleanBody}` : `${cleanGreeting} ${name},`;
  };

  const buildWhatsAppUrl = (waPhone: string, name: string) => {
    const text = buildMessage(name);
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected =
    customersWithPhone.length > 0 && selectedIds.size === customersWithPhone.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(customersWithPhone.map((c) => c.id)));
    }
  };

  const selectedList = customersWithPhone.filter((c) => selectedIds.has(c.id));
  const pendingList = selectedList.filter((c) => !sentIds.has(c.id));
  const sentCount = selectedList.length - pendingList.length;

  const handleSendToCustomer = (item: (typeof customersWithPhone)[number]) => {
    if (!messageBody.trim()) {
      toast.error('Please enter the common message content first.');
      return;
    }
    const url = buildWhatsAppUrl(item.waPhone, item.name);
    window.open(url, '_blank', 'noopener,noreferrer');
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
  };

  const handleSendNext = () => {
    if (!messageBody.trim()) {
      toast.error('Please enter the common message content first.');
      return;
    }
    const nextCustomer = pendingList[0];
    if (!nextCustomer) {
      toast.success('All selected customers have been messaged!');
      return;
    }
    handleSendToCustomer(nextCustomer);
    const remaining = pendingList.length - 1;
    if (remaining === 0) {
      toast.success(`Opened WhatsApp for ${nextCustomer.name} — all selected customers done!`);
    } else {
      toast.success(`Opened WhatsApp for ${nextCustomer.name} (${remaining} remaining)`);
    }
  };

  const previewCustomer = selectedList[0] || customersWithPhone[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B0021]/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-3xl w-full my-6 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-[#FCE8A8] flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
              <span>Storefront Customer Broadcast</span>
            </span>
            <h2 className="text-lg sm:text-xl font-serif font-bold text-white mt-0.5">
              Bulk WhatsApp Message
            </h2>
            <p className="text-[11px] text-[#FCE8A8]/85 mt-0.5">
              Automatically personalizes every message with{' '}
              <strong className="text-white">{greeting.trim() || 'Hii'} [Customer Name]</strong> + your common content.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-[#FCE8A8]/20 transition-colors cursor-pointer"
            aria-label="Close bulk WhatsApp modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* Greeting + Quick Templates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-sans font-bold text-[#4A0D3F] mb-1.5">
                Greeting Prefix
              </label>
              <input
                type="text"
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                placeholder="Hii"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-sans font-bold text-[#4A0D3F] mb-1.5">
                Quick Templates (Optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setMessageBody(tpl.content)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF3E6] hover:bg-[#F4E6C8] text-[#4A0D3F] border border-[#E2BF71] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#C8942D]" />
                    <span>{tpl.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Common Content Textarea */}
          <div>
            <label className="block font-sans font-bold text-[#4A0D3F] mb-1.5">
              Common Message Content for All Customers *
            </label>
            <textarea
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Type your offer, new arrivals update, festive wishes, or boutique announcement..."
              className="w-full px-4 py-3 rounded-2xl bg-white border border-[#E2BF71] text-xs font-medium text-[#2B1726] placeholder:text-[#6F4B62]/60 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156] resize-y leading-relaxed"
            />
          </div>

          {/* Live Preview */}
          {previewCustomer && (
            <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Live WhatsApp Preview ({previewCustomer.name})</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-700">
                  +{previewCustomer.waPhone}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#1E293B] bg-white/90 rounded-xl p-3 border border-emerald-200/80 leading-relaxed">
                {buildMessage(previewCustomer.name)}
              </pre>
            </div>
          )}

          {/* Recipients Checklist */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A0D3F] hover:text-[#720156] cursor-pointer"
                >
                  {allSelected ? (
                    <CheckSquare className="w-4 h-4 text-[#720156]" />
                  ) : (
                    <Square className="w-4 h-4 text-[#9A7228]" />
                  )}
                  <span>
                    Storefront Customers ({selectedIds.size}/{customersWithPhone.length} selected)
                  </span>
                </button>
                {sentCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {sentCount} / {selectedList.length} Sent
                  </span>
                )}
              </div>

              {sentIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSentIds(new Set())}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#720156] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Sent Status</span>
                </button>
              )}
            </div>

            {customersWithoutPhoneCount > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {customersWithoutPhoneCount} storefront customer
                  {customersWithoutPhoneCount > 1 ? 's' : ''} skipped (no mobile number saved).
                </span>
              </div>
            )}

            {customersWithPhone.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-[#FAF3E6]/60 border border-[#E2BF71]/70 space-y-2">
                <Users className="w-7 h-7 text-[#720156] mx-auto" />
                <p className="font-bold text-[#4A0D3F]">No Storefront Customers with Mobile Numbers</p>
                <p className="text-[11px] text-[#5B4152]">
                  Customers who register with a phone number will automatically appear here.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E2BF71] divide-y divide-[#EEDDBB]/70 max-h-56 overflow-y-auto bg-white">
                {customersWithPhone.map((item) => {
                  const isChecked = selectedIds.has(item.id);
                  const isSent = sentIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        isSent ? 'bg-emerald-50/50' : 'hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(item.id)}
                          className="w-4 h-4 rounded accent-[#720156] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-[#2B1726] truncate flex items-center gap-1.5">
                            <span>{item.name}</span>
                            {isSent && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9.5px] font-bold">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Sent
                              </span>
                            )}
                          </p>
                          <p className="text-[10.5px] text-[#5B4152] flex items-center gap-1.5 font-mono">
                            <Phone className="w-3 h-3 text-[#9A7228]" />
                            <span>{item.rawPhone}</span>
                          </p>
                        </div>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleSendToCustomer(item)}
                        disabled={!messageBody.trim()}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer shrink-0 disabled:opacity-45 ${
                          isSent
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                        }`}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{isSent ? 'Send Again' : 'Send'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-[#FAF3E6]/75 border-t border-[#E2BF71] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-[#5B4152]">
            Click <strong>Send Next</strong> to open each customer&apos;s personalized WhatsApp chat one by one without browser popup blocks.
          </p>
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E2BF71] bg-white text-xs font-bold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSendNext}
              disabled={!messageBody.trim() || selectedList.length === 0 || pendingList.length === 0}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:brightness-110 text-white text-xs font-bold uppercase tracking-wider shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {pendingList.length === 0 && selectedList.length > 0
                  ? 'All Sent ✓'
                  : `Send Next (${sentCount}/${selectedList.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
