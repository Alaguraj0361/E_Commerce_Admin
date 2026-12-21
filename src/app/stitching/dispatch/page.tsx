'use client';

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Package,
  Plus,
  Search,
  Filter,
  Calendar,
  Clock,
  User,
  Phone,
  MapPin,
  Ruler,
  Scissors,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Edit2,
  Trash2,
  Eye,
  Printer,
  X,
  ExternalLink,
  MessageCircle,
  IndianRupee,
  Layers,
  Sparkles,
  Sliders,
  ChevronDown,
  ArrowRight,
  Crown,
  Zap,
  Copy,
  Check,
  RotateCcw,
  Sparkle,
  ArrowUpRight,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { sanitizeFileName } from '../../../lib/utils';
import { useStitchingStore } from '../../../store/stitchingStore';
import { StitchingDispatchOrder, StitchingCategory, StitchingOrderGarment } from '../../../types';
import { formatCurrency } from '../../../lib/utils';
import { PremiumLoader } from '../../../components/ui/PremiumLoader';
import { AdminPageBanner } from '../../../components/layout/AdminPageBanner';
import {
  ReferenceLightboxState,
  ReferencePhotoLightbox,
  ReferencePhotoStrip,
  ReferencePhotoUploader,
} from '../../../components/stitching/ReferencePhotoViewer';

const STATUS_PIPELINE: StitchingDispatchOrder['status'][] = [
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

function getInitials(name: string): string {
  if (!name) return 'AT';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function DispatchContent() {
  const searchParams = useSearchParams();
  const prefillMeasurementId = searchParams.get('measurementId') || '';
  const initialCategory = searchParams.get('category') || '';

  const {
    dispatchOrders,
    categories,
    measurements,
    addDispatchOrder,
    updateDispatchOrder,
    deleteDispatchOrder,
    updateDispatchStatus,
    fetchDispatchOrders,
    fetchMeasurements,
    fetchCategories,
    isLoading,
  } = useStitchingStore();

  // Load live data on mount
  React.useEffect(() => {
    fetchDispatchOrders();
    fetchMeasurements();
    fetchCategories();
  }, [fetchDispatchOrders, fetchMeasurements, fetchCategories]);

  // Remove any already POS-billed orders from the Dispatch Manifest automatically
  React.useEffect(() => {
    const billedOrders = dispatchOrders.filter((o) => Boolean(o.posInvoiceNumber));
    if (billedOrders.length === 0) return;
    billedOrders.forEach((o) => {
      deleteDispatchOrder(o._id);
    });
  }, [dispatchOrders, deleteDispatchOrder]);

  const manifestOrders = useMemo(
    () => dispatchOrders.filter((o) => !o.posInvoiceNumber),
    [dispatchOrders]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<StitchingDispatchOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<StitchingDispatchOrder | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<ReferenceLightboxState | null>(null);

  // Split Job (partial delivery)
  const [splitOrder, setSplitOrder] = useState<StitchingDispatchOrder | null>(null);
  const [splitLaterQty, setSplitLaterQty] = useState<number[]>([]);
  const [splitDueDate, setSplitDueDate] = useState('');
  const [isSplitting, setIsSplitting] = useState(false);

  // Form Fields
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [garmentRows, setGarmentRows] = useState<
    Array<{ id: string; categorySlug: string; quantity: number }>
  >([]);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState('');
  const [estimatedDispatchDate, setEstimatedDispatchDate] = useState('');
  const [additionalInformation, setAdditionalInformation] = useState('');
  const [liningType, setLiningType] = useState('Pure Mulmul Cotton (Pre-Washed)');
  const [fabricProvidedBy, setFabricProvidedBy] = useState<'Customer Provided' | 'Store Fabric' | 'Purchased with Saree'>('Customer Provided');
  const [assignedTailor, setAssignedTailor] = useState('Master Murugan (Atelier 1)');
  const [priority, setPriority] = useState<'Normal' | 'Express (48h)' | 'Urgent Wedding VIP'>('Normal');
  const [status, setStatus] = useState<StitchingDispatchOrder['status']>('Order Confirmed');
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [deliveryMode, setDeliveryMode] = useState<'Pickup' | 'Delivery'>('Pickup');
  const [courierPartner, setCourierPartner] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);

  // Auto-open create modal if measurementId is in query params
  React.useEffect(() => {
    if (prefillMeasurementId && measurements.length > 0) {
      const match = measurements.find(
        (m) => m._id === prefillMeasurementId || m.measurementCode === prefillMeasurementId
      );
      if (match) {
        openCreateModalWithMeasurement(match);
      }
    }
  }, [prefillMeasurementId, measurements]);

  const copyToClipboard = (text: string, label: string) => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(text);
      setCopiedField(text);
      toast.success(`Copied ${label} to clipboard`);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const autoStitchingTotal = useMemo(() => {
    return garmentRows.reduce((sum, row) => {
      const cat = categories.find((c) => c.slug === row.categorySlug);
      const unitPrice = Math.max(0, Number(cat?.basePrice) || 0);
      const qty = Math.max(1, Math.round(Number(row.quantity) || 1));
      return sum + unitPrice * qty;
    }, 0);
  }, [garmentRows, categories]);

  const handleAddGarmentRow = () => {
    const defaultSlug = categories[0]?.slug || '';
    setGarmentRows((prev) => [
      ...prev,
      { id: `garment-${Date.now()}-${prev.length}`, categorySlug: defaultSlug, quantity: 1 },
    ]);
  };

  const handleUpdateGarmentRow = (
    rowId: string,
    field: 'categorySlug' | 'quantity',
    value: string | number
  ) => {
    setGarmentRows((prev) => {
      const next = prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              [field]:
                field === 'quantity' ? Math.max(1, Math.round(Number(value) || 1)) : String(value),
            }
          : row
      );

      if (field === 'categorySlug' && !editingOrder && next[0]?.id === rowId) {
        const cat = categories.find((c) => c.slug === String(value));
        if (cat) {
          const est = new Date();
          est.setDate(est.getDate() + (cat.estimatedTurnaroundDays || 3));
          setEstimatedDispatchDate(est.toISOString().split('T')[0]);
        }
      }
      return next;
    });
  };

  const handleRemoveGarmentRow = (rowId: string) => {
    setGarmentRows((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== rowId) : prev));
  };

  const openCreateModalWithMeasurement = (m: any) => {
    setEditingOrder(null);
    setDate(new Date().toISOString().split('T')[0]);
    setCustomerName(m.customerName);
    setCustomerPhone(m.customerPhone);
    setCustomerAddress(m.customerCity ? `${m.customerCity}` : '');
    const initialSlug = m.categorySlug || categories[0]?.slug || '';
    setGarmentRows([{ id: `garment-${Date.now()}`, categorySlug: initialSlug, quantity: 1 }]);
    setSelectedMeasurementId(m._id);

    const cat = categories.find((c) => c.slug === initialSlug);
    const turnaround = cat?.estimatedTurnaroundDays || 3;
    const estDate = new Date();
    estDate.setDate(estDate.getDate() + turnaround);
    setEstimatedDispatchDate(estDate.toISOString().split('T')[0]);

    setAdvancePaid(0);
    setDeliveryMode('Pickup');
    setCourierPartner('');
    setTrackingNumber('');
    setReferenceImages([]);
    setAdditionalInformation(`Measurements pre-filled from ${m.measurementCode}. ${m.specialInstructions || ''}`);
    setIsFormModalOpen(true);
  };

  const openCreateModal = () => {
    setEditingOrder(null);
    setDate(new Date().toISOString().split('T')[0]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    const firstCat = categories[0]?.slug || '';
    setGarmentRows([{ id: `garment-${Date.now()}`, categorySlug: firstCat, quantity: 1 }]);
    setSelectedMeasurementId('');

    const cat = categories.find((c) => c.slug === firstCat);
    const estDate = new Date();
    estDate.setDate(estDate.getDate() + (cat?.estimatedTurnaroundDays || 3));
    setEstimatedDispatchDate(estDate.toISOString().split('T')[0]);

    setAdditionalInformation('');
    setLiningType('Pure Mulmul Cotton (Pre-Washed)');
    setFabricProvidedBy('Customer Provided');
    setAssignedTailor('Master Murugan (Atelier 1)');
    setPriority('Normal');
    setStatus('Order Confirmed');
    setAdvancePaid(0);
    setDeliveryMode('Pickup');
    setCourierPartner('');
    setTrackingNumber('');
    setNotes('');
    setReferenceImages([]);
    setIsFormModalOpen(true);
  };

  const openEditModal = (order: StitchingDispatchOrder) => {
    setEditingOrder(order);
    setDate(order.date);
    setCustomerName(order.customerName);
    setCustomerPhone(order.customerPhone || '');
    setCustomerAddress(order.customerAddress || '');
    if (order.garments && order.garments.length > 0) {
      setGarmentRows(
        order.garments.map((g, i) => ({
          id: `garment-edit-${i}-${Date.now()}`,
          categorySlug: g.categorySlug,
          quantity: Math.max(1, g.quantity || 1),
        }))
      );
    } else {
      setGarmentRows([
        {
          id: `garment-edit-0-${Date.now()}`,
          categorySlug: order.categorySlug || categories[0]?.slug || '',
          quantity: 1,
        },
      ]);
    }
    setSelectedMeasurementId(order.measurementId || '');
    setEstimatedDispatchDate(order.estimatedDispatchDate);
    setAdditionalInformation(order.additionalInformation || '');
    setLiningType(order.liningType || 'Pure Mulmul Cotton (Pre-Washed)');
    setFabricProvidedBy(order.fabricProvidedBy || 'Customer Provided');
    setAssignedTailor(order.assignedTailor || 'Master Murugan (Atelier 1)');
    setPriority(order.priority || 'Normal');
    setStatus(order.status);
    setAdvancePaid(order.advancePaid || 0);
    const inferredMode: 'Pickup' | 'Delivery' =
      order.deliveryMode === 'Delivery' || order.deliveryMode === 'Pickup'
        ? order.deliveryMode
        : order.trackingNumber ||
            (order.courierPartner && !order.courierPartner.toLowerCase().includes('pickup'))
          ? 'Delivery'
          : 'Pickup';
    setDeliveryMode(inferredMode);
    setCourierPartner(inferredMode === 'Delivery' ? order.courierPartner || 'ST Courier Express' : '');
    setTrackingNumber(inferredMode === 'Delivery' ? order.trackingNumber || '' : '');
    setNotes(order.notes || '');
    setReferenceImages(order.referenceImages || []);
    setIsFormModalOpen(true);
  };

  const matchedCustomerMeasurements = useMemo(() => {
    if (!customerPhone && !customerName) return measurements;
    const phoneClean = customerPhone.replace(/[^0-9]/g, '');
    return measurements.filter((m) => {
      const matchPhone = phoneClean && m.customerPhone.replace(/[^0-9]/g, '').includes(phoneClean);
      const matchName = customerName && m.customerName.toLowerCase().includes(customerName.toLowerCase().trim());
      return matchPhone || matchName;
    });
  }, [measurements, customerPhone, customerName]);

  const handleMeasurementSelection = (measurementId: string) => {
    setSelectedMeasurementId(measurementId);
    if (!measurementId) return;
    const found = measurements.find((m) => m._id === measurementId);
    if (found) {
      if (!customerName) setCustomerName(found.customerName);
      if (!customerPhone) setCustomerPhone(found.customerPhone);
      if (found.categorySlug && garmentRows.length === 1 && !garmentRows[0].categorySlug) {
        setGarmentRows([{ ...garmentRows[0], categorySlug: found.categorySlug }]);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validGarmentRows = garmentRows.filter((r) => Boolean(r.categorySlug));
    if (!customerName.trim() || validGarmentRows.length === 0 || !estimatedDispatchDate) {
      toast.error('Please fill in Customer Name, at least 1 Garment Category, and Est. Dispatch Date');
      return;
    }

    const normalizedGarments: StitchingOrderGarment[] = validGarmentRows.map((row) => {
      const cat = categories.find((c) => c.slug === row.categorySlug);
      const qty = Math.max(1, Math.round(Number(row.quantity) || 1));
      const unitPrice = Math.max(0, Number(cat?.basePrice) || 0);
      return {
        categorySlug: row.categorySlug,
        categoryName: cat?.name || row.categorySlug,
        quantity: qty,
        unitPrice,
        lineTotal: Math.round(qty * unitPrice * 100) / 100,
      };
    });

    const primaryCategorySlug = normalizedGarments[0].categorySlug;
    const joinedCategoryName = normalizedGarments
      .map((g) => (g.quantity > 1 ? `${g.categoryName} ×${g.quantity}` : g.categoryName))
      .join(', ');
    const computedCharge =
      Math.round(normalizedGarments.reduce((sum, g) => sum + g.lineTotal, 0) * 100) / 100;
    const cleanAdvance = Math.max(0, Number(advancePaid) || 0);
    const balanceDue = Math.round(Math.max(0, computedCharge - cleanAdvance) * 100) / 100;

    let measurementCode: string | undefined = undefined;
    let measurementSummary: string | undefined = undefined;
    if (selectedMeasurementId) {
      const m = measurements.find((item) => item._id === selectedMeasurementId);
      if (m) {
        measurementCode = m.measurementCode;
        const vals = Object.entries(m.measurements || {})
          .filter(([_, v]) => Boolean(v))
          .slice(0, 3)
          .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}${m.unit === 'inches' ? '"' : 'cm'}`)
          .join(', ');
        measurementSummary = vals ? `${vals}...` : undefined;
      }
    }

    if (editingOrder) {
      await updateDispatchOrder(editingOrder._id, {
        date,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        categorySlug: primaryCategorySlug,
        categoryName: joinedCategoryName,
        garments: normalizedGarments,
        measurementId: selectedMeasurementId || undefined,
        measurementCode,
        measurementSummary,
        estimatedDispatchDate,
        additionalInformation: additionalInformation.trim(),
        liningType,
        fabricProvidedBy,
        assignedTailor,
        priority,
        status,
        stitchingCharge: computedCharge,
        advancePaid: cleanAdvance,
        balanceDue,
        deliveryMode,
        courierPartner: deliveryMode === 'Delivery' ? courierPartner.trim() : '',
        trackingNumber: deliveryMode === 'Delivery' ? trackingNumber.trim() : '',
        notes: notes.trim(),
        referenceImages,
      });
      toast.success(`Job ${editingOrder.stitchingOrderNumber} updated successfully!`);
    } else {
      const created = await addDispatchOrder({
        date,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        categorySlug: primaryCategorySlug,
        categoryName: joinedCategoryName,
        garments: normalizedGarments,
        measurementId: selectedMeasurementId || undefined,
        measurementCode,
        measurementSummary,
        estimatedDispatchDate,
        additionalInformation: additionalInformation.trim(),
        liningType,
        fabricProvidedBy,
        assignedTailor,
        priority,
        status,
        stitchingCharge: computedCharge,
        advancePaid: cleanAdvance,
        balanceDue,
        deliveryMode,
        courierPartner: deliveryMode === 'Delivery' ? courierPartner.trim() : '',
        trackingNumber: deliveryMode === 'Delivery' ? trackingNumber.trim() : '',
        notes: notes.trim(),
        referenceImages,
      });
      toast.success(`Stitching job ${created?.stitchingOrderNumber || 'Order'} created successfully!`);
    }

    setIsFormModalOpen(false);
  };

  const handleDelete = (id: string) => {
    deleteDispatchOrder(id);
    setDeleteConfirmId(null);
    if (viewingOrder?._id === id) setViewingOrder(null);
    toast.success('Stitching dispatch record removed');
  };

  const getOrderGarmentLines = (order: StitchingDispatchOrder): StitchingOrderGarment[] => {
    if (order.garments && order.garments.length > 0) return order.garments;
    const charge = Math.max(0, Number(order.stitchingCharge) || 0);
    return [
      {
        categorySlug: order.categorySlug,
        categoryName: order.categoryName,
        quantity: 1,
        unitPrice: charge,
        lineTotal: charge,
      },
    ];
  };

  const getOrderPieces = (order: StitchingDispatchOrder) =>
    getOrderGarmentLines(order).reduce((sum, g) => sum + Math.max(1, g.quantity || 1), 0);

  const openSplitModal = (order: StitchingDispatchOrder) => {
    const lines = getOrderGarmentLines(order);
    setSplitOrder(order);
    setSplitLaterQty(lines.map(() => 0));
    const later = new Date();
    later.setDate(later.getDate() + 7);
    setSplitDueDate(later.toISOString().split('T')[0]);
  };

  const splitPreview = useMemo(() => {
    if (!splitOrder) return null;
    const lines = getOrderGarmentLines(splitOrder);
    const round2 = (n: number) => Math.round(n * 100) / 100;
    const keep: StitchingOrderGarment[] = [];
    const later: StitchingOrderGarment[] = [];

    lines.forEach((g, idx) => {
      const totalQty = Math.max(1, g.quantity || 1);
      const laterQty = Math.min(totalQty, Math.max(0, Math.floor(splitLaterQty[idx] || 0)));
      const keepQty = totalQty - laterQty;
      const unit = Math.max(0, Number(g.unitPrice) || 0);
      if (keepQty > 0) {
        keep.push({ ...g, quantity: keepQty, lineTotal: round2(keepQty * unit) });
      }
      if (laterQty > 0) {
        later.push({ ...g, quantity: laterQty, lineTotal: round2(laterQty * unit) });
      }
    });

    const keepCharge = round2(keep.reduce((s, g) => s + g.lineTotal, 0));
    const laterCharge = round2(later.reduce((s, g) => s + g.lineTotal, 0));
    const advance = Math.max(0, Number(splitOrder.advancePaid) || 0);
    // Option A: full advance applied to the first (now) bill; any excess carries to part 2
    const keepAdvance = round2(Math.min(advance, keepCharge));
    const carryAdvance = round2(Math.max(0, advance - keepAdvance));

    return {
      keep,
      later,
      keepPieces: keep.reduce((s, g) => s + g.quantity, 0),
      laterPieces: later.reduce((s, g) => s + g.quantity, 0),
      keepCharge,
      laterCharge,
      keepAdvance,
      carryAdvance,
      keepBalance: round2(Math.max(0, keepCharge - keepAdvance)),
      laterBalance: round2(Math.max(0, laterCharge - carryAdvance)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [splitOrder, splitLaterQty]);

  const joinGarmentNames = (list: StitchingOrderGarment[]) =>
    list
      .map((g) => (g.quantity > 1 ? `${g.categoryName} ×${g.quantity}` : g.categoryName))
      .join(', ');

  const handleConfirmSplit = async () => {
    if (!splitOrder || !splitPreview) return;
    if (splitPreview.laterPieces === 0) {
      toast.error('Select at least 1 blouse to deliver later.');
      return;
    }
    if (splitPreview.keepPieces === 0) {
      toast.error('At least 1 blouse must stay in the current job.');
      return;
    }
    if (!splitDueDate) {
      toast.error('Please choose the due date for the later blouse(s).');
      return;
    }

    setIsSplitting(true);
    try {
      const doneStages: StitchingDispatchOrder['status'][] = [
        'Ready for Dispatch',
        'Dispatched',
        'Delivered',
      ];
      const laterStatus: StitchingDispatchOrder['status'] = doneStages.includes(splitOrder.status)
        ? 'Stitching In Progress'
        : splitOrder.status;

      const base: any = { ...splitOrder };
      delete base._id;
      delete base.stitchingOrderNumber;
      delete base.createdAt;
      delete base.updatedAt;
      delete base.posInvoiceId;
      delete base.posInvoiceNumber;
      delete base.posBilledAt;
      delete base.actualDispatchDate;
      delete base.splitToOrderNumber;

      const created = await addDispatchOrder({
        ...base,
        date: new Date().toISOString().split('T')[0],
        garments: splitPreview.later,
        categorySlug: splitPreview.later[0].categorySlug,
        categoryName: joinGarmentNames(splitPreview.later),
        stitchingCharge: splitPreview.laterCharge,
        advancePaid: splitPreview.carryAdvance,
        balanceDue: splitPreview.laterBalance,
        estimatedDispatchDate: splitDueDate,
        status: laterStatus,
        splitFromOrderNumber: splitOrder.stitchingOrderNumber,
        notes: [
          splitOrder.notes || '',
          `Part 2 of ${splitOrder.stitchingOrderNumber} (partial delivery).${
            splitPreview.carryAdvance > 0
              ? ` Advance carried: ₹${splitPreview.carryAdvance}.`
              : ' Advance already adjusted in part 1.'
          }`,
        ]
          .filter(Boolean)
          .join(' '),
      });

      await updateDispatchOrder(splitOrder._id, {
        garments: splitPreview.keep,
        categorySlug: splitPreview.keep[0].categorySlug,
        categoryName: joinGarmentNames(splitPreview.keep),
        stitchingCharge: splitPreview.keepCharge,
        advancePaid: splitPreview.keepAdvance,
        balanceDue: splitPreview.keepBalance,
        splitToOrderNumber: created?.stitchingOrderNumber,
      });

      toast.success(
        `Split done: ${splitOrder.stitchingOrderNumber} (${splitPreview.keepPieces} now) + ${
          created?.stitchingOrderNumber || 'new job'
        } (${splitPreview.laterPieces} later)`
      );
      setSplitOrder(null);
    } catch {
      toast.error('Could not split this stitching job. Please try again.');
    } finally {
      setIsSplitting(false);
    }
  };

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return manifestOrders.filter((o) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || '').includes(q) ||
        o.stitchingOrderNumber.toLowerCase().includes(q) ||
        (o.measurementCode && o.measurementCode.toLowerCase().includes(q)) ||
        (o.assignedTailor && o.assignedTailor.toLowerCase().includes(q)) ||
        (o.trackingNumber && o.trackingNumber.toLowerCase().includes(q));

      let matchesStatus = true;
      if (statusFilter === 'active') {
        matchesStatus = o.status !== 'Delivered' && o.status !== 'Dispatched';
      } else if (statusFilter === 'ready') {
        matchesStatus = o.status === 'Ready for Dispatch';
      } else if (statusFilter === 'dispatched') {
        matchesStatus = o.status === 'Dispatched' || o.status === 'Delivered';
      } else if (statusFilter !== 'all') {
        matchesStatus = o.status === statusFilter;
      }

      const matchesCategory =
        !categoryFilter ||
        o.categorySlug === categoryFilter ||
        Boolean(o.garments?.some((g) => g.categorySlug === categoryFilter));
      const matchesPriority = priorityFilter === 'all' || o.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
    });
  }, [manifestOrders, searchQuery, statusFilter, categoryFilter, priorityFilter]);

  // Priority styling
  const renderPriorityBadge = (p: string) => {
    switch (p) {
      case 'Urgent Wedding VIP':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-gradient-to-r from-rose-900 via-rose-800 to-amber-900 text-[#FFF6D6] border border-rose-300/40 shadow-xs">
            <Crown className="w-3 h-3 text-[#FFE59E] animate-pulse" />
            <span>VIP WEDDING</span>
          </span>
        );
      case 'Express (48h)':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-gradient-to-r from-amber-100 to-amber-200 text-amber-950 border border-amber-400/60 shadow-2xs">
            <Zap className="w-3 h-3 text-amber-700 fill-amber-600" />
            <span>EXPRESS 48H</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-[#5B4152] bg-[#FAF3E6] border border-[#E2BF71]/75">
            <Check className="w-2.5 h-2.5 text-[#6F4B62]" />
            <span>Standard</span>
          </span>
        );
    }
  };

  // Status visual pill
  const getStatusStyles = (s: string) => {
    switch (s) {
      case 'Delivered':
        return {
          bg: 'bg-emerald-50 text-emerald-900 border-emerald-300',
          dot: 'bg-emerald-600',
        };
      case 'Dispatched':
        return {
          bg: 'bg-[#FAF3E6] text-[#4A0D3F] border-[#E2BF71]',
          dot: 'bg-[#C8942D]',
        };
      case 'Ready for Dispatch':
        return {
          bg: 'bg-amber-50 text-amber-950 border-[#E2BF71] font-bold shadow-xs',
          dot: 'bg-amber-500 animate-ping',
        };
      case 'Stitching In Progress':
      case 'Embroidery / Aari':
        return {
          bg: 'bg-[#FDF4FA] text-[#4A0D3F] border-[#E2BF71]',
          dot: 'bg-[#720156]',
        };
      case 'Pattern Cutting':
      case 'Fabric Received':
        return {
          bg: 'bg-orange-50 text-orange-900 border-orange-200',
          dot: 'bg-orange-500',
        };
      default:
        return {
          bg: 'bg-[#FAF3E6] text-[#5B4152] border-[#E2BF71]/75',
          dot: 'bg-[#C8942D]',
        };
    }
  };

  // Date notice
  const getDateNotice = (estDateStr: string, statusStr: string) => {
    if (statusStr === 'Delivered' || statusStr === 'Dispatched') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Completed
        </span>
      );
    }
    const target = new Date(estDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);

    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-300 animate-pulse">
          <AlertTriangle className="w-3 h-3 text-rose-600" /> Overdue by {Math.abs(diffDays)}d
        </span>
      );
    }
    if (diffDays === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-900 bg-gradient-to-r from-amber-100 to-amber-200 px-2 py-0.5 rounded-md border border-amber-400">
          <Clock className="w-3 h-3 text-amber-700" /> Due Today
        </span>
      );
    }
    if (diffDays === 1) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#4A0D3F] bg-[#FAF3E6] px-2 py-0.5 rounded-md border border-[#E2BF71]">
          <Clock className="w-3 h-3 text-[#9B6D1B]" /> Due Tomorrow
        </span>
      );
    }
    return (
      <span className="text-[11px] font-medium text-[#8A6020] flex items-center gap-1">
        <Clock className="w-3 h-3 text-[#E2BF71]" /> in {diffDays} days
      </span>
    );
  };

  return (
    <div className="space-y-6 text-[#2B1726]">
      {/* Royal Plum Velvet Header Banner */}
      <AdminPageBanner
        badge="Nalmara Haute Couture Atelier"
        title="Stitching Product"
        titleHighlight="Dispatch Details"
        countBadge={`${manifestOrders.length} Jobs`}
        subtitle="Track custom tailoring orders, client measurements, artisan tailor allocations, priority deadlines, and courier dispatch logistics."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                fetchDispatchOrders();
                fetchMeasurements();
                fetchCategories();
                toast.success('Live stitching database refreshed');
              }}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all cursor-pointer"
            >
              <RotateCcw className={`w-4 h-4 text-[#FCE8A8] ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/stitching/measurements"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all"
            >
              <Ruler className="w-4 h-4 text-[#FCE8A8]" />
              <span>Measurements</span>
            </Link>
            <Link
              href="/stitching/categories"
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#E2BF71]/70 text-[#FCE8A8] text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all"
            >
              <Sliders className="w-4 h-4 text-[#FCE8A8]" />
              <span>Category Master</span>
            </Link>
            <button
              onClick={openCreateModal}
              className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_20px_rgba(226,191,113,0.4)] hover:scale-[1.03] transition-all cursor-pointer border border-[#FFFDF9]"
            >
              <Plus className="w-4 h-4 text-[#3D0231] stroke-[2.5]" />
              <span>New Stitching Order</span>
            </button>
          </div>
        }
      />

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1 */}
        <div
          onClick={() => setStatusFilter('active')}
          className={`cursor-pointer rounded-[22px] p-5 border-[1.5px] transition-all duration-200 relative overflow-hidden group shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            statusFilter === 'active'
              ? 'bg-gradient-to-br from-[#3D0231] via-[#580142] to-[#2B0021] text-white border-[#E2BF71] ring-2 ring-[#E2BF71]/60'
              : 'atelier-card-sheen bg-white hover:bg-[#FFFDF9] border-[#E2BF71] text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10.5px] font-bold uppercase tracking-wider ${
                statusFilter === 'active' ? 'text-[#FCE8A8]' : 'text-[#6F4B62]'
              }`}
            >
              Active Stitching Jobs
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                statusFilter === 'active'
                  ? 'bg-white/15 text-[#FCE8A8]'
                  : 'bg-[#FAF3E6] text-[#720156] border border-[#E2BF71]'
              }`}
            >
              <Scissors className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-sans font-bold tabular-nums tracking-tight">
              {manifestOrders.filter((o) => o.status !== 'Delivered' && o.status !== 'Dispatched').length}
            </p>
            <span
              className={`text-xs ${
                statusFilter === 'active' ? 'text-[#FCE8A8]/75' : 'text-[#6F4B62]'
              }`}
            >
              orders in production
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10.5px]">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span className={statusFilter === 'active' ? 'text-[#FCE8A8]/90' : 'text-[#9B6D1B]'}>
              Cutting, Aari &amp; Tailoring Stages
            </span>
          </div>
        </div>

        {/* Tile 2 */}
        <div
          onClick={() => setStatusFilter('ready')}
          className={`cursor-pointer rounded-[22px] p-5 border-[1.5px] transition-all duration-200 relative overflow-hidden group shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            statusFilter === 'ready'
              ? 'bg-gradient-to-br from-[#3D0231] via-[#580142] to-[#2B0021] text-white border-[#E2BF71] ring-2 ring-[#E2BF71]/60'
              : 'atelier-card-sheen bg-white hover:bg-[#FFFDF9] border-[#E2BF71] text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10.5px] font-bold uppercase tracking-wider ${
                statusFilter === 'ready' ? 'text-[#FCE8A8]' : 'text-amber-800'
              }`}
            >
              Ready for Dispatch
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                statusFilter === 'ready'
                  ? 'bg-amber-400/20 text-[#FCE8A8]'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className={`text-3xl font-sans font-bold tabular-nums tracking-tight ${statusFilter === 'ready' ? 'text-white' : 'text-amber-800'}`}>
              {manifestOrders.filter((o) => o.status === 'Ready for Dispatch').length}
            </p>
            <span
              className={`text-xs ${
                statusFilter === 'ready' ? 'text-[#FCE8A8]/75' : 'text-[#6F4B62]'
              }`}
            >
              orders packed
            </span>
          </div>
          <div className={`mt-2 flex items-center gap-1.5 text-[10.5px] ${statusFilter === 'ready' ? 'text-[#FCE8A8]/90' : 'text-amber-800'}`}>
            <Sparkles className="w-3 h-3 text-[#E2BF71]" />
            <span>Ironed, QA Verified &amp; Boxed</span>
          </div>
        </div>

        {/* Tile 3 */}
        <div
          onClick={() => setPriorityFilter(priorityFilter === 'Urgent Wedding VIP' ? 'all' : 'Urgent Wedding VIP')}
          className={`cursor-pointer rounded-[22px] p-5 border-[1.5px] transition-all duration-200 relative overflow-hidden group shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            priorityFilter === 'Urgent Wedding VIP'
              ? 'bg-gradient-to-br from-rose-950 via-[#580142] to-[#2B0021] text-white border-rose-400 ring-2 ring-rose-400'
              : 'atelier-card-sheen bg-white hover:bg-rose-50/40 border-[#E2BF71] hover:border-rose-300 text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10.5px] font-bold uppercase tracking-wider ${
                priorityFilter === 'Urgent Wedding VIP' ? 'text-rose-200' : 'text-rose-800'
              }`}
            >
              Urgent Wedding VIP
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                priorityFilter === 'Urgent Wedding VIP'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              <Crown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className={`text-3xl font-sans font-bold tabular-nums tracking-tight ${priorityFilter === 'Urgent Wedding VIP' ? 'text-white' : 'text-rose-800'}`}>
              {manifestOrders.filter((o) => o.priority === 'Urgent Wedding VIP').length}
            </p>
            <span
              className={`text-xs ${
                priorityFilter === 'Urgent Wedding VIP' ? 'text-rose-200' : 'text-[#6F4B62]'
              }`}
            >
              high-priority clients
            </span>
          </div>
          <div className={`mt-2 flex items-center gap-1.5 text-[10.5px] ${priorityFilter === 'Urgent Wedding VIP' ? 'text-rose-200' : 'text-rose-700'}`}>
            <AlertTriangle className="w-3 h-3" />
            <span>Requires Express Workshop Attention</span>
          </div>
        </div>

        {/* Tile 4 */}
        <div
          onClick={() => setStatusFilter('dispatched')}
          className={`cursor-pointer rounded-[22px] p-5 border-[1.5px] transition-all duration-200 relative overflow-hidden group shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] ${
            statusFilter === 'dispatched'
              ? 'bg-gradient-to-br from-emerald-950 to-[#133020] text-white border-emerald-400 ring-2 ring-emerald-400'
              : 'atelier-card-sheen bg-white hover:bg-emerald-50/40 border-[#E2BF71] hover:border-emerald-300 text-[#4A0D3F]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10.5px] font-bold uppercase tracking-wider ${
                statusFilter === 'dispatched' ? 'text-emerald-200' : 'text-emerald-800'
              }`}
            >
              Total Dispatched &amp; Done
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                statusFilter === 'dispatched'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className={`text-3xl font-sans font-bold tabular-nums tracking-tight ${statusFilter === 'dispatched' ? 'text-white' : 'text-emerald-800'}`}>
              {manifestOrders.filter((o) => o.status === 'Dispatched' || o.status === 'Delivered').length}
            </p>
            <span
              className={`text-xs ${
                statusFilter === 'dispatched' ? 'text-emerald-200' : 'text-[#6F4B62]'
              }`}
            >
              orders on the way / delivered
            </span>
          </div>
          <div className={`mt-2 flex items-center gap-1.5 text-[10.5px] ${statusFilter === 'dispatched' ? 'text-emerald-200' : 'text-emerald-700'}`}>
            <CheckCircle2 className="w-3 h-3" />
            <span>Assigned to Courier Logistics</span>
          </div>
        </div>
      </div>

      {/* Filter and Quick Tabs Toolbar */}
      <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] space-y-4">
        {/* Quick Filter Status Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-[#E2BF71]/40">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 w-full sm:w-auto">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                statusFilter === 'all'
                  ? 'bg-gradient-to-r from-[#720156] to-[#9E0277] text-[#FCE8A8] shadow-md border border-[#E2BF71]/50'
                  : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
              }`}
            >
              All Orders ({manifestOrders.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                statusFilter === 'active'
                  ? 'bg-gradient-to-r from-[#720156] to-[#9E0277] text-[#FCE8A8] shadow-md border border-[#E2BF71]/50'
                  : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
              }`}
            >
              In Production ({manifestOrders.filter((o) => o.status !== 'Delivered' && o.status !== 'Dispatched').length})
            </button>
            <button
              onClick={() => setStatusFilter('ready')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                statusFilter === 'ready'
                  ? 'bg-gradient-to-r from-amber-800 to-[#720156] text-[#FCE8A8] shadow-md border border-[#E2BF71]/50'
                  : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
              }`}
            >
              Ready for Dispatch ({manifestOrders.filter((o) => o.status === 'Ready for Dispatch').length})
            </button>
            <button
              onClick={() => setStatusFilter('dispatched')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                statusFilter === 'dispatched'
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-[#5B4152] hover:bg-[#FAF0DD] border border-[#E8DCC8]'
              }`}
            >
              Dispatched / Delivered
            </button>
          </div>

          <div className="text-xs font-sans text-[#8A6020]">
            Showing <strong>{filteredOrders.length}</strong> of {manifestOrders.length} dispatch records
          </div>
        </div>

        {/* Detailed Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A6020] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by job #, client, phone, tailor, AWB..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] placeholder-[#8A6020]/60 focus:outline-none focus:ring-2 focus:ring-[#E2BF71] focus:bg-white transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B6D1B] hover:text-[#4A0D3F]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Detailed Status Filter */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
            >
              <option value="all">Status: All Pipelines ({manifestOrders.length})</option>
              <option value="active">Status: In Production (Active)</option>
              <option value="ready">Status: Ready for Dispatch</option>
              <option value="dispatched">Status: Dispatched / Delivered</option>
              {STATUS_PIPELINE.map((st) => (
                <option key={st} value={st}>
                  Stage: {st}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
            >
              <option value="">Garment: All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Priority Filter */}
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer appearance-none"
              >
                <option value="all">Priority: All Tiers</option>
                <option value="Normal">Normal Queue</option>
                <option value="Express (48h)">Express (48h)</option>
                <option value="Urgent Wedding VIP">Urgent Wedding VIP</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#8A6020] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {(searchQuery || statusFilter !== 'all' || categoryFilter || priorityFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCategoryFilter('');
                  setPriorityFilter('all');
                }}
                className="p-2.5 rounded-xl bg-[#FAF0DD] hover:bg-[#FFE59E] text-[#8A6020] hover:text-[#2B1726] transition-colors border border-[#E2BF71]/50"
                title="Reset all filters"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Dispatch Details Table */}
      <div className="bg-white rounded-[22px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
        {/* Table Sub-Header Bar */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#FAF3E6] to-white border-b border-[#E2BF71]/55 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[#E2BF71] shadow-xs" />
            <h2 className="font-serif font-bold text-sm text-[#4A0D3F] tracking-wide">
              Live Workshop &amp; Dispatch Manifest
            </h2>
            <span className="text-[11px] font-mono text-[#720156] bg-white px-2.5 py-0.5 rounded-full border border-[#E2BF71]">
              {filteredOrders.length} records active
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#6F4B62]">
            <span className="hidden sm:inline-flex items-center gap-1 font-sans text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" /> Auto-saved to Atelier Storage
            </span>
          </div>
        </div>

        {/* Scrollable Container with defined min-width so columns NEVER cramp */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1280px]">
            <thead>
              <tr className="bg-gradient-to-r from-[#3D0231] via-[#580142] to-[#3D0231] text-[#FCE8A8] border-b-2 border-[#E2BF71] font-sans uppercase tracking-[0.14em] text-[11px] shadow-sm">
                <th className="py-4 px-5 font-bold w-[160px]">
                  <div className="flex items-center gap-1.5">
                    <span>Job # / Date</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[240px]">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Customer Info</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[200px]">
                  <div className="flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Category (Master)</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[240px]">
                  <div className="flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Client Measurement</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[170px]">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Est. Dispatch Date</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[200px]">
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Workflow Status</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold w-[180px]">
                  <div className="flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-[#FCE8A8]" />
                    <span>Tailor & Billing</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-bold text-right w-[130px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DCC8]/60">
              {filteredOrders.map((order, idx) => {
                const isSelected = viewingOrder?._id === order._id;
                const statusInfo = getStatusStyles(order.status);
                const priorityBorder =
                  order.priority === 'Urgent Wedding VIP'
                    ? 'border-l-4 border-l-rose-600'
                    : order.priority === 'Express (48h)'
                    ? 'border-l-4 border-l-amber-500'
                    : 'border-l-4 border-l-transparent';

                return (
                  <tr
                    key={order._id}
                    className={`transition-all duration-150 ${priorityBorder} ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#FAF8F5]/60'
                    } ${
                      isSelected
                        ? 'bg-[#FFF6D6]/60 ring-2 ring-[#E2BF71]'
                        : 'hover:bg-[#FFF9EE] hover:shadow-xs'
                    }`}
                  >
                    {/* Column 1: Job # & Date */}
                    <td className="py-4 px-5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-xs text-[#720156] bg-[#FAF0DD] px-2.5 py-1 rounded-lg border border-[#E2BF71]/80 shadow-2xs">
                          {order.stitchingOrderNumber}
                        </span>
                        <button
                          onClick={() => copyToClipboard(order.stitchingOrderNumber, 'Job #')}
                          className="text-[#9B6D1B] hover:text-[#720156] p-1 rounded transition-colors"
                          title="Copy Job #"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#8A6020] mt-2 font-medium">
                        <Calendar className="w-3 h-3 text-[#E2BF71]" />
                        <span>Booked: {order.date}</span>
                      </div>

                      <div className="mt-2">{renderPriorityBadge(order.priority)}</div>

                      {order.splitToOrderNumber && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-sky-800">
                          <Layers className="w-3 h-3" />
                          Part 1 • rest in {order.splitToOrderNumber}
                        </div>
                      )}
                      {order.splitFromOrderNumber && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-sky-800">
                          <Layers className="w-3 h-3" />
                          Part 2 of {order.splitFromOrderNumber}
                        </div>
                      )}
                    </td>

                    {/* Column 2: Customer Info */}
                    <td className="py-4 px-5 align-top">
                      <div className="flex items-start gap-3">
                        {/* Monogram Avatar */}
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#720156] via-[#9E0277] to-[#4A0D3F] text-[#FCE8A8] border-2 border-[#E2BF71] flex items-center justify-center font-sans font-black text-xs shadow-sm shrink-0 mt-0.5">
                          {getInitials(order.customerName)}
                        </div>

                        <div className="space-y-1">
                          <h4 className="font-serif font-bold text-sm text-[#2B1726] leading-snug">
                            {order.customerName}
                          </h4>

                          {order.customerPhone && (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-medium text-[#5B4152]">{order.customerPhone}</span>
                              <a
                                href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                  `Namaste ${order.customerName}, this is Nalmara Fashion Atelier regarding your ${order.categoryName} order (${order.stitchingOrderNumber}). Current status: ${order.status}. Estimated dispatch date: ${order.estimatedDispatchDate}.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-emerald-700 hover:bg-emerald-50 transition-colors"
                                title="Chat on WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                              </a>
                            </div>
                          )}

                          {order.customerAddress && (
                            <p
                              className="text-[10.5px] text-[#8A6020] flex items-center gap-1 max-w-[200px] truncate"
                              title={order.customerAddress}
                            >
                              <MapPin className="w-3 h-3 text-[#E2BF71] shrink-0" />
                              <span className="truncate">{order.customerAddress}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Column 3: Garment Categories (Multi-Garment) */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1.5">
                        {order.garments && order.garments.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {order.garments.map((g, gIdx) => (
                              <span
                                key={`${order._id}-g-${gIdx}`}
                                className="inline-flex items-center gap-1 font-sans font-bold text-[11px] text-[#720156] bg-[#FAF0DD] px-2.5 py-0.5 rounded-full border border-[#E2BF71]/70"
                              >
                                <Scissors className="w-2.5 h-2.5 text-[#720156]" />
                                <span>
                                  {g.categoryName}
                                  {g.quantity > 1 ? ` ×${g.quantity}` : ''}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <Link
                            href={`/stitching/categories`}
                            title="Open Category Master to inspect standard turnaround & templates"
                            className="inline-flex items-center gap-1.5 font-sans font-bold text-xs text-[#720156] hover:text-[#4A0D3F] bg-[#FAF0DD] hover:bg-[#FFE59E] px-3 py-1 rounded-full border border-[#E2BF71]/70 group transition-all shadow-2xs"
                          >
                            <Scissors className="w-3 h-3 text-[#720156]" />
                            <span>{order.categoryName}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#720156] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          </Link>
                        )}

                        <div className="text-[10.5px] text-[#5B4152]">
                          Fabric: <strong className="text-[#2B1726]">{order.fabricProvidedBy || 'Customer'}</strong>
                        </div>

                        {order.liningType && (
                          <div className="text-[10px] text-[#8A6020] truncate max-w-[180px]" title={order.liningType}>
                            Lining: {order.liningType}
                          </div>
                        )}

                        <ReferencePhotoStrip
                          images={order.referenceImages}
                          compact
                          onPreview={(images, index) =>
                            setLightboxState({
                              images,
                              index,
                              label: `${order.customerName} • ${order.stitchingOrderNumber}`,
                            })
                          }
                        />
                      </div>
                    </td>

                    {/* Column 4: Client Measurement (Directly clickable to customer's exact measurements!) */}
                    <td className="py-4 px-5 align-top">
                      {order.measurementCode || order.measurementId ? (
                        <Link
                          href={`/stitching/measurements?id=${order.measurementId || order.measurementCode}`}
                          className="block p-3 rounded-2xl bg-gradient-to-br from-[#FFFDF9] via-[#FAF3E5] to-[#FAF0DD] border-2 border-[#E2BF71]/80 hover:border-[#720156] hover:shadow-[0_8px_20px_rgba(118,1,89,0.18)] transition-all group relative overflow-hidden"
                          title="Click to view customer's exact measurement values on Measurements page"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-xs text-[#720156] group-hover:text-[#4A0D3F] flex items-center gap-1.5">
                              <Ruler className="w-3.5 h-3.5 text-[#E2BF71]" />
                              <span>{order.measurementCode || 'Inspect Card'}</span>
                            </span>
                            <span className="text-[10px] font-bold text-[#720156] group-hover:text-[#4A0D3F] flex items-center gap-1 bg-[#FFFDF9] px-2 py-0.5 rounded-full border border-[#E2BF71]/50 shadow-2xs">
                              <span>Open</span>
                              <ArrowRight className="w-3 h-3 text-[#720156] group-hover:translate-x-1 transition-transform" />
                            </span>
                          </div>

                          {order.measurementSummary ? (
                            <p className="text-[10.5px] text-[#2B1726] font-semibold mt-1.5 truncate">
                              {order.measurementSummary}
                            </p>
                          ) : (
                            <p className="text-[10px] text-[#5B4152] mt-1 font-medium">Custom fitted specs</p>
                          )}

                          <div className="mt-1.5 pt-1.5 border-t border-[#E2BF71]/30 flex items-center justify-between text-[9px] text-[#720156] font-semibold">
                            <span>Tailor Workshop Record</span>
                            <span className="underline group-hover:text-[#4A0D3F]">View Sheet ➔</span>
                          </div>
                        </Link>
                      ) : (
                        <div className="p-3 rounded-2xl bg-[#FAF3E6]/70 border border-dashed border-[#E2BF71] text-center">
                          <span className="text-[11px] text-[#6F4B62] font-medium block">No measurement linked</span>
                          <Link
                            href={`/stitching/measurements`}
                            className="inline-flex items-center gap-1 text-[10.5px] text-[#720156] font-bold hover:underline mt-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Link Measurement</span>
                          </Link>
                        </div>
                      )}
                    </td>

                    {/* Column 5: Est. Dispatch Date */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-xs text-[#2B1726]">
                          <Clock className="w-3.5 h-3.5 text-[#E2BF71]" />
                          <span>{order.estimatedDispatchDate}</span>
                        </div>

                        <div>{getDateNotice(order.estimatedDispatchDate, order.status)}</div>

                        {order.actualDispatchDate && (
                          <span className="text-[10px] text-emerald-800 font-medium block">
                            Shipped: {order.actualDispatchDate}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Column 6: Workflow Status */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1.5">
                        <div className="relative inline-block w-full">
                          <select
                            value={order.status}
                            onChange={(e) => updateDispatchStatus(order._id, e.target.value as any)}
                            className={`w-full text-xs font-sans font-bold pl-7 pr-7 py-1.5 rounded-full border cursor-pointer focus:outline-none appearance-none transition-all ${statusInfo.bg}`}
                          >
                            {STATUS_PIPELINE.map((st) => (
                              <option key={st} value={st} className="bg-white text-[#2B1726]">
                                {st}
                              </option>
                            ))}
                          </select>
                          <span
                            className={`w-2 h-2 rounded-full absolute left-3 top-1/2 -translate-y-1/2 ${statusInfo.dot}`}
                          />
                          <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-60" />
                        </div>

                        {order.trackingNumber && (
                          <div className="flex items-center gap-1 text-[10.5px] font-mono text-[#5B4152] bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#E8DCC8]">
                            <Truck className="w-3 h-3 text-[#E2BF71] shrink-0" />
                            <span className="truncate">{order.trackingNumber}</span>
                            <button
                              onClick={() => copyToClipboard(order.trackingNumber!, 'AWB Tracking')}
                              className="text-[#9B6D1B] hover:text-[#8A6020] ml-auto p-0.5"
                              title="Copy Tracking #"
                            >
                              <Copy className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Column 7: Tailor & Billing */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1">
                        <div className="text-xs font-sans font-bold text-[#2B1726] flex items-center gap-1">
                          <Scissors className="w-3 h-3 text-[#E2BF71]" />
                          <span>{order.assignedTailor || 'Unassigned'}</span>
                        </div>

                        <div className="text-xs font-semibold text-[#5B4152]">
                          Total: <strong className="text-[#2B1726]">{formatCurrency(order.stitchingCharge)}</strong>
                        </div>
                        {(order.advancePaid || 0) > 0 && (
                          <div className="text-[10.5px] font-semibold text-emerald-700">
                            Adv: {formatCurrency(order.advancePaid)}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1">
                          {order.status === 'Dispatched' || order.status === 'Delivered' ? (
                            <Link
                              href="/billing"
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FAF0DD] text-[#720156] border border-[#E2BF71] hover:bg-[#720156] hover:text-[#FCE8A8] transition-colors"
                            >
                              Ready in POS • Bal: ₹{order.balanceDue}
                            </Link>
                          ) : order.balanceDue > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[10.5px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                              Bal: ₹{order.balanceDue}
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded text-[10.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                              Fully Paid ✓
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Column 8: Actions */}
                    <td className="py-4 px-5 align-top text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewingOrder(order)}
                          title="View Atelier Job Card"
                          className="p-2 rounded-xl text-[#8A6020] hover:bg-[#FFE59E]/50 hover:text-[#2B1726] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(order)}
                          title="Edit Stitching Details"
                          className="p-2 rounded-xl text-[#8A6020] hover:bg-[#FFE59E]/50 hover:text-[#2B1726] transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {getOrderPieces(order) > 1 &&
                          order.status !== 'Dispatched' &&
                          order.status !== 'Delivered' && (
                            <button
                              onClick={() => openSplitModal(order)}
                              title="Split Job (Partial Delivery)"
                              className="p-2 rounded-xl text-sky-700 hover:bg-sky-50 transition-colors"
                            >
                              <Layers className="w-4 h-4" />
                            </button>
                          )}
                        <button
                          onClick={() => setDeleteConfirmId(order._id)}
                          title="Delete Order"
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Empty state */}
        {filteredOrders.length === 0 && (
          <div className="text-center py-20 p-8 space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#FAF0DD] border border-[#E2BF71]/50 flex items-center justify-center mx-auto text-[#E2BF71]">
              <Package className="w-8 h-8 opacity-80" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#2B1726]">No stitching orders matched</h3>
            <p className="text-xs text-[#5B4152] max-w-sm mx-auto leading-relaxed">
              No active records matched your filter criteria. Try resetting filters or book a new stitching order.
            </p>
            <div className="pt-2">
              <button
                onClick={openCreateModal}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#FFF6D6] via-[#FFE59E] to-[#E2BF71] text-[#2B1726] text-xs font-sans font-black uppercase tracking-wider shadow-md hover:scale-105 transition-all"
              >
                + Book New Stitching Order
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View Order Detail / Atelier Job Sheet Modal */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-2xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold bg-[#FFE59E] text-[#4A0D3F] px-2.5 py-0.5 rounded-md">
                    {viewingOrder.stitchingOrderNumber}
                  </span>
                  <span className="text-xs text-[#FFE59E]/80">Booked on {viewingOrder.date}</span>
                </div>
                <h2 className="text-xl font-serif font-bold text-white mt-1">
                  {viewingOrder.customerName} — {viewingOrder.categoryName}
                </h2>
              </div>
              <button
                onClick={() => setViewingOrder(null)}
                className="p-1.5 rounded-xl text-[#FFE59E] hover:bg-[#FFE59E]/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs overflow-y-auto flex-1">
              {/* Status Banner */}
              <div className="p-4 rounded-2xl bg-[#FAF0DD]/70 border border-[#E2BF71]/50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020]">Current Progress Stage</span>
                  <p className="font-sans font-black text-lg text-[#2B1726] mt-0.5">
                    {viewingOrder.status}
                  </p>
                  <p className="text-[11px] text-[#5B4152]">
                    Est. Dispatch Deadline: <strong>{viewingOrder.estimatedDispatchDate}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020]">Priority Tier</span>
                  <div className="mt-1">{renderPriorityBadge(viewingOrder.priority)}</div>
                </div>
              </div>

              {/* Customer & Tailor Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#E8DCC8] shadow-2xs">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020] block mb-1">
                    Customer Information
                  </span>
                  <p className="font-bold text-sm text-[#2B1726]">{viewingOrder.customerName}</p>
                  <p className="text-xs text-[#5B4152] mt-0.5">
                    Phone: {viewingOrder.customerPhone || 'Not provided'}
                  </p>
                  {viewingOrder.customerAddress && (
                    <p className="text-[11px] text-[#8A6020] mt-1">{viewingOrder.customerAddress}</p>
                  )}
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E8DCC8] shadow-2xs">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020] block mb-1">
                    Atelier Workshop Details
                  </span>
                  <p className="font-bold text-sm text-[#2B1726]">
                    Master: {viewingOrder.assignedTailor || 'General Atelier'}
                  </p>
                  <p className="text-xs text-[#5B4152] mt-0.5">
                    Fabric: <strong>{viewingOrder.fabricProvidedBy}</strong>
                  </p>
                  <p className="text-xs text-[#8A6020] mt-0.5">
                    Lining: {viewingOrder.liningType}
                  </p>
                </div>
              </div>

              {/* Linked Measurement Highlight */}
              <div className="bg-[#FAF0DD]/50 p-4 rounded-2xl border border-[#E2BF71] flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020]">
                    Linked Body Measurement Card
                  </span>
                  <p className="font-sans font-bold text-sm text-[#2B1726] mt-0.5">
                    {viewingOrder.measurementCode ? `${viewingOrder.measurementCode} (${viewingOrder.categoryName})` : 'No measurement attached'}
                  </p>
                  {viewingOrder.measurementSummary && (
                    <p className="text-xs text-[#5B4152] mt-0.5">{viewingOrder.measurementSummary}</p>
                  )}
                </div>
                {viewingOrder.measurementId && (
                  <Link
                    href={`/stitching/measurements?id=${viewingOrder.measurementId}`}
                    target="_blank"
                    className="px-4 py-2 rounded-xl bg-[#2B1726] text-[#FCE8A8] border border-[#E2BF71] font-sans font-bold text-xs flex items-center gap-1.5 hover:bg-[#3D0A26] shadow-sm transition-colors"
                  >
                    <span>Inspect Measurements</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              {/* Additional Information */}
              {viewingOrder.additionalInformation && (
                <div className="bg-white p-4 rounded-2xl border border-[#E8DCC8]">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020] block mb-1">
                    Additional Styling & Atelier Instructions
                  </span>
                  <p className="text-xs text-[#2B1726] leading-relaxed whitespace-pre-wrap">
                    {viewingOrder.additionalInformation}
                  </p>
                </div>
              )}

              {/* Design Reference Photos */}
              {viewingOrder.referenceImages && viewingOrder.referenceImages.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-[#E2BF71]/80">
                  <ReferencePhotoStrip
                    images={viewingOrder.referenceImages}
                    title="Customer Design Reference Photos"
                    onPreview={(images, index) =>
                      setLightboxState({
                        images,
                        index,
                        label: `${viewingOrder.customerName} • ${viewingOrder.stitchingOrderNumber}`,
                      })
                    }
                  />
                </div>
              )}

              {/* Financials & Courier */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#E8DCC8]">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020] block mb-1">
                    Payment & Fees
                  </span>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Stitching Charge:</span>
                      <strong>{formatCurrency(viewingOrder.stitchingCharge)}</strong>
                    </div>
                    <div className="flex justify-between text-emerald-800">
                      <span>Advance Paid:</span>
                      <strong>{formatCurrency(viewingOrder.advancePaid)}</strong>
                    </div>
                    <div className="flex justify-between border-t border-[#E8DCC8] pt-1.5 text-rose-800 font-bold">
                      <span>Balance Due:</span>
                      <strong>{formatCurrency(viewingOrder.balanceDue)}</strong>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E8DCC8]">
                  <span className="text-[10px] uppercase font-sans font-bold text-[#8A6020] block mb-1">
                    Courier &amp; Dispatch
                  </span>
                  {viewingOrder.deliveryMode === 'Delivery' ||
                  viewingOrder.courierPartner ||
                  viewingOrder.trackingNumber ? (
                    <>
                      <p className="text-xs text-[#2B1726]">
                        Courier: <strong>{viewingOrder.courierPartner || 'Not Dispatched Yet'}</strong>
                      </p>
                      <p className="text-xs font-mono text-[#8A6020] mt-1">
                        Tracking AWB: {viewingOrder.trackingNumber || 'Pending'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-bold text-emerald-800">Store Pickup</p>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-4 border-t border-[#E8DCC8] flex flex-wrap items-center justify-between gap-3">
                {viewingOrder.customerPhone ? (
                  <a
                    href={`https://wa.me/${viewingOrder.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `Namaste ${viewingOrder.customerName}, this is Nalmara Fashion Atelier Thoothukudi regarding your ${viewingOrder.categoryName} order (${viewingOrder.stitchingOrderNumber}). Status: ${viewingOrder.status}. Estimated dispatch date: ${viewingOrder.estimatedDispatchDate}. Thank you!`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-2 shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Notify via WhatsApp</span>
                  </a>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const printWin = window.open('', '_blank');
                      if (printWin) {
                        printWin.document.write(`
                          <html>
                            <head>
                              <title>${sanitizeFileName(viewingOrder.customerName, viewingOrder.stitchingOrderNumber)}</title>
                              <style>
                                body { font-family: sans-serif; padding: 25px; color: #2B1726; }
                                h1 { margin: 0; color: #2B1726; font-size: 22px; }
                                .border-box { border: 2px solid #E2BF71; padding: 15px; border-radius: 8px; margin-top: 15px; }
                                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                                th, td { border: 1px solid #ddd; padding: 8px; font-size: 13px; }
                                th { background: #FAF0DD; text-align: left; }
                              </style>
                            </head>
                            <body>
                              <h1>NALMARA FASHION • Atelier Workshop Job Card</h1>
                              <p style="margin: 3px 0 10px 0; font-size: 11px; color: #555;">Store &amp; Atelier: Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi, 628008</p>
                              <p>Job #: <strong>${viewingOrder.stitchingOrderNumber}</strong> | Date: <strong>${viewingOrder.date}</strong> | Priority: <strong>${viewingOrder.priority}</strong></p>
                              <div class="border-box">
                                <p>Client: <strong>${viewingOrder.customerName}</strong>${viewingOrder.customerPhone ? ` (${viewingOrder.customerPhone})` : ''}</p>
                                <p>Garment: <strong>${viewingOrder.categoryName}</strong> | Master: <strong>${viewingOrder.assignedTailor}</strong></p>
                                <p>Est. Dispatch Deadline: <strong>${viewingOrder.estimatedDispatchDate}</strong></p>
                                <p>Measurement Code: <strong>${viewingOrder.measurementCode || 'N/A'}</strong></p>
                                <p>Lining: <strong>${viewingOrder.liningType}</strong> | Fabric: <strong>${viewingOrder.fabricProvidedBy}</strong></p>
                              </div>
                              <h3>Instructions:</h3>
                              <p>${viewingOrder.additionalInformation || 'None'}</p>
                              ${
                                viewingOrder.referenceImages && viewingOrder.referenceImages.length > 0
                                  ? `<h3>Design Reference Photos:</h3><div style="display:flex;flex-wrap:wrap;gap:10px;">${viewingOrder.referenceImages
                                      .map(
                                        (src) =>
                                          `<img src="${src}" style="width:140px;height:140px;object-fit:cover;border:1px solid #E2BF71;border-radius:8px;" />`
                                      )
                                      .join('')}</div>`
                                  : ''
                              }
                              <h3>Financials:</h3>
                              <p>Stitching Fee: ₹${viewingOrder.stitchingCharge} | Advance: ₹${viewingOrder.advancePaid} | Balance Due: <strong>₹${viewingOrder.balanceDue}</strong></p>
                            </body>
                          </html>
                        `);
                        printWin.document.close();
                        printWin.print();
                      }
                    }}
                    className="px-4 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-sans font-bold text-[#8A6020] hover:bg-[#FAF0DD] flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Atelier Card</span>
                  </button>

                  <button
                    onClick={() => {
                      const toEdit = viewingOrder;
                      setViewingOrder(null);
                      openEditModal(toEdit);
                    }}
                    className="px-4 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6]"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Order Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-3xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-[#FCE8A8]">
                  Haute Couture Atelier
                </span>
                <h2 className="text-xl font-serif font-bold text-white">
                  {editingOrder ? `Edit Job: ${editingOrder.stitchingOrderNumber}` : 'New Stitching Job & Dispatch Order'}
                </h2>
              </div>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-[#FCE8A8]/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
              {/* Row 1: Booking Date & Customer Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Booking / Order Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Kavitha Ramachandran"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
              </div>

              {/* Row 2: Phone & Delivery Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Mobile / WhatsApp Phone
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98421 55678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Delivery / Shipping Address
                  </label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Door No, Street, Landmark, City & PIN code..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>
              </div>

              {/* Row 3: Multi-Garment Categories */}
              <div className="space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <span className="block font-sans font-bold text-[#2B1726]">
                      Garment Categories (Multi-Garment) *
                    </span>
                    <span className="text-[10.5px] text-[#6F4B62]">
                      Add 1 or multiple garments for the same customer
                    </span>
                  </div>
                  <Link
                    href="/stitching/categories"
                    target="_blank"
                    className="text-[10px] font-sans font-bold text-[#8A6020] hover:underline flex items-center gap-0.5 shrink-0"
                  >
                    <span>Category Master</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </Link>
                </div>

                <div className="rounded-2xl bg-[#FAF3E6]/65 border border-[#E2BF71]/80 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#720156]">
                      Garments in This Job ({garmentRows.reduce((s, r) => s + (r.quantity || 1), 0)} pcs)
                    </span>
                    <button
                      type="button"
                      onClick={handleAddGarmentRow}
                      className="px-3 py-1.5 rounded-xl bg-[#720156] hover:bg-[#580142] text-[#FCE8A8] text-[11px] font-bold inline-flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Garment</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {garmentRows.map((row, rIdx) => {
                      const matchedCat = categories.find((c) => c.slug === row.categorySlug);
                      const unitRate = Math.max(0, Number(matchedCat?.basePrice) || 0);
                      const rowTotal = unitRate * Math.max(1, row.quantity || 1);
                      return (
                        <div
                          key={row.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-[#E2BF71]/70"
                        >
                          <div className="sm:col-span-6">
                            <select
                              value={row.categorySlug}
                              required
                              onChange={(e) =>
                                handleUpdateGarmentRow(row.id, 'categorySlug', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] focus:outline-none focus:border-[#720156] cursor-pointer"
                            >
                              {categories.length === 0 ? (
                                <option value="">No categories configured</option>
                              ) : (
                                categories.map((c) => (
                                  <option key={`${row.id}-${c.slug}`} value={c.slug}>
                                    {c.name} (₹{Number(c.basePrice) || 0})
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <div className="sm:col-span-3 flex items-center gap-1.5">
                            <span className="text-[10.5px] font-bold text-[#6F4B62] shrink-0">
                              Qty:
                            </span>
                            <input
                              type="number"
                              min="1"
                              value={row.quantity}
                              onChange={(e) =>
                                handleUpdateGarmentRow(row.id, 'quantity', e.target.value)
                              }
                              aria-label={`Garment ${rIdx + 1} quantity`}
                              className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-center text-[#4A0D3F] focus:outline-none focus:border-[#720156]"
                            />
                          </div>

                          <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2">
                            <span className="font-mono font-bold text-xs text-[#720156]">
                              {formatCurrency(rowTotal)}
                            </span>
                            {garmentRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveGarmentRow(row.id)}
                                title="Remove garment"
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 3: LINK CLIENT MEASUREMENT */}
              <div className="p-4 rounded-2xl bg-[#FAF0DD]/60 border-2 border-[#E2BF71]/60 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-sans font-bold text-xs text-[#2B1726] flex items-center gap-1.5">
                    <Ruler className="w-4 h-4 text-[#E2BF71]" />
                    <span>Attach Customer Measurement Record</span>
                  </label>
                  <Link
                    href="/stitching/measurements"
                    target="_blank"
                    className="text-[10.5px] font-sans font-bold text-[#8A6020] hover:underline flex items-center gap-0.5"
                  >
                    <span>Record New Measurements</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </Link>
                </div>

                <select
                  value={selectedMeasurementId}
                  onChange={(e) => handleMeasurementSelection(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/60 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                >
                  <option value="">-- Select Client Measurement Card (Optional) --</option>
                  {matchedCustomerMeasurements.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.measurementCode} — {m.customerName} ({m.categoryName}) - {m.date}
                    </option>
                  ))}
                </select>

                <p className="text-[10.5px] text-[#5B4152]">
                  When linked, clicking this measurement on the dispatch details list will take you directly to this client&apos;s full measurement values page.
                </p>
              </div>

              {/* Row 4: Estimated Date, Priority & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Est. Dispatch Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={estimatedDispatchDate}
                    onChange={(e) => setEstimatedDispatchDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                  />
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Priority Level
                  </label>
                  <select
                    value={priority}
                    onChange={(e: any) => setPriority(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] cursor-pointer"
                  >
                    <option value="Normal">Normal (Standard Queue)</option>
                    <option value="Express (48h)">Express (48 Hours Priority)</option>
                    <option value="Urgent Wedding VIP">Urgent Wedding VIP (Immediate)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Current Status
                  </label>
                  <select
                    value={status}
                    onChange={(e: any) => setStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-sans font-bold text-[#2B1726] cursor-pointer"
                  >
                    {STATUS_PIPELINE.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 5: Additional Information */}
              <div>
                <label className="block font-sans font-bold text-[#2B1726] mb-1">
                  Additional Information (Fabric, Design & Neckline Specifications)
                </label>
                <textarea
                  rows={2}
                  value={additionalInformation}
                  onChange={(e) => setAdditionalInformation(e.target.value)}
                  placeholder="e.g. Princess cut, boat neck with contrast gold tissue piping, dori latkans, padded cups..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71]"
                />
              </div>

              {/* Design Reference Photos Upload */}
              <ReferencePhotoUploader
                images={referenceImages}
                onChange={setReferenceImages}
                maxImages={4}
              />

              {/* Row 6: Fabric Source, Lining, Master Tailor */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Fabric Sourced From
                  </label>
                  <select
                    value={fabricProvidedBy}
                    onChange={(e: any) => setFabricProvidedBy(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726]"
                  >
                    <option value="Customer Provided">Customer Provided Material</option>
                    <option value="Store Fabric">Store Fabric Collection</option>
                    <option value="Purchased with Saree">Purchased with Saree Bit</option>
                  </select>
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Lining Quality
                  </label>
                  <input
                    type="text"
                    value={liningType}
                    onChange={(e) => setLiningType(e.target.value)}
                    placeholder="e.g. Pure Mulmul Cotton"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726]"
                  />
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Assigned Master Tailor
                  </label>
                  <input
                    type="text"
                    value={assignedTailor}
                    onChange={(e) => setAssignedTailor(e.target.value)}
                    placeholder="e.g. Master Murugan (Atelier 1)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726]"
                  />
                </div>
              </div>

              {/* Row 7: Auto Garments Total & Advance Paid */}
              <div className="space-y-2 bg-[#FAF0DD]/45 p-3.5 rounded-2xl border border-[#E2BF71]/60">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Auto Garments Total (₹)
                    </label>
                    <div className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2BF71]/70 text-xs font-black text-[#4A0D3F]">
                      {formatCurrency(autoStitchingTotal)}
                    </div>
                  </div>

                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Advance Paid (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={advancePaid}
                      onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-bold text-emerald-800 focus:outline-none focus:border-[#720156]"
                    />
                  </div>

                  <div>
                    <label className="block font-sans font-bold text-[#2B1726] mb-1">
                      Balance Due (₹)
                    </label>
                    <div className="px-3.5 py-2 rounded-xl bg-white border border-[#E2BF71] text-xs font-black text-rose-800">
                      {formatCurrency(Math.max(0, autoStitchingTotal - (Number(advancePaid) || 0)))}
                    </div>
                  </div>
                </div>
                <p className="text-[10.5px] text-[#6F4B62]">
                  Garment fee is calculated automatically from Stitching Categories. When status reaches <strong>Dispatched</strong> or <strong>Delivered</strong>, this job appears in POS Billing with the <strong>Advance Paid</strong> automatically deducted from the bill total.
                </p>
              </div>

              {/* Row 8: Delivery / Pickup Mode (+ Conditional Courier Partner) */}
              <div className="space-y-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1">
                    Delivery / Pickup *
                  </label>
                  <select
                    value={deliveryMode}
                    onChange={(e) => {
                      const nextMode = e.target.value === 'Delivery' ? 'Delivery' : 'Pickup';
                      setDeliveryMode(nextMode);
                      if (nextMode === 'Delivery') {
                        if (!courierPartner.trim()) setCourierPartner('ST Courier Express');
                      } else {
                        setCourierPartner('');
                        setTrackingNumber('');
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-bold text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#E2BF71] cursor-pointer"
                  >
                    <option value="Pickup">Store Pickup</option>
                    <option value="Delivery">Courier Delivery</option>
                  </select>
                </div>

                {deliveryMode === 'Delivery' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-sans font-bold text-[#2B1726] mb-1">
                        Courier Partner
                      </label>
                      <input
                        type="text"
                        value={courierPartner}
                        onChange={(e) => setCourierPartner(e.target.value)}
                        placeholder="ST Courier / DTDC / Professional"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs text-[#2B1726]"
                      />
                    </div>
                    <div>
                      <label className="block font-sans font-bold text-[#2B1726] mb-1">
                        Consignment / AWB Tracking Number
                      </label>
                      <input
                        type="text"
                        value={trackingNumber}
                        onChange={(e) => setTrackingNumber(e.target.value)}
                        placeholder="e.g. STC984210982"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] text-xs font-mono text-[#2B1726]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-[#E8DCC8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#FFF6D6] via-[#FFE59E] to-[#E2BF71] text-[#2B1726] text-xs font-sans font-black uppercase tracking-wider shadow-md hover:scale-[1.02] cursor-pointer"
                >
                  {editingOrder ? 'Update Stitching Job' : 'Create Stitching Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">Delete Stitching Job?</h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Are you sure you want to delete this stitching dispatch record? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6]"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
              >
                Delete
              </button>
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

      {/* Split Job (Partial Delivery) Modal */}
      {splitOrder && splitPreview && (
        <div className="fixed inset-0 z-50 bg-[#2B0021]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[92vh] rounded-[24px] bg-[#FFFDF9] border-[1.5px] border-[#E2BF71] shadow-2xl overflow-hidden flex flex-col text-xs">
            <div
              className="px-5 py-4 text-white flex items-center justify-between shrink-0"
              style={{ background: 'linear-gradient(135deg, #3D0231 0%, #580142 58%, #2B0021 100%)' }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
                  Partial Delivery
                </p>
                <h3 className="font-serif font-bold text-lg">
                  Split {splitOrder.stitchingOrderNumber} • {splitOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSplitOrder(null)}
                className="p-1.5 rounded-full hover:bg-white/15 text-[#FCE8A8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <p className="text-[#5B4152]">
                Choose how many blouses the customer will collect <strong>later</strong>. They move to a new
                linked job with its own due date. The rest stay in this job for billing now.
              </p>

              <div className="space-y-2">
                {getOrderGarmentLines(splitOrder).map((g, idx) => {
                  const totalQty = Math.max(1, g.quantity || 1);
                  const laterQty = splitLaterQty[idx] || 0;
                  return (
                    <div
                      key={`split-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#E8DCC8]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#2B1726] truncate">{g.categoryName}</p>
                        <p className="text-[10.5px] text-[#8A6020]">
                          Total {totalQty} • {formatCurrency(g.unitPrice)} each • Now: {totalQty - laterQty}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10.5px] font-bold text-sky-800">Later:</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSplitLaterQty((prev) =>
                              prev.map((q, i) => (i === idx ? Math.max(0, q - 1) : q))
                            )
                          }
                          className="w-7 h-7 rounded-lg border border-[#E2BF71] font-bold text-[#720156] cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-extrabold text-sm text-[#2B1726]">{laterQty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSplitLaterQty((prev) =>
                              prev.map((q, i) => (i === idx ? Math.min(totalQty, q + 1) : q))
                            )
                          }
                          className="w-7 h-7 rounded-lg border border-[#E2BF71] font-bold text-[#720156] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block font-bold text-[#2B1726] mb-1">Due date for later blouse(s) *</label>
                <input
                  type="date"
                  value={splitDueDate}
                  onChange={(e) => setSplitDueDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DCC8] font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Bill Now • {splitOrder.stitchingOrderNumber}
                  </p>
                  <p className="font-bold text-[#2B1726]">{splitPreview.keepPieces} pc(s)</p>
                  <p>Charge: <strong>{formatCurrency(splitPreview.keepCharge)}</strong></p>
                  <p className="text-emerald-800">Advance: −{formatCurrency(splitPreview.keepAdvance)}</p>
                  <p className="font-extrabold text-rose-700">Balance: {formatCurrency(splitPreview.keepBalance)}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">
                    Later • New Linked Job
                  </p>
                  <p className="font-bold text-[#2B1726]">{splitPreview.laterPieces} pc(s)</p>
                  <p>Charge: <strong>{formatCurrency(splitPreview.laterCharge)}</strong></p>
                  <p className="text-emerald-800">Advance: −{formatCurrency(splitPreview.carryAdvance)}</p>
                  <p className="font-extrabold text-rose-700">Balance: {formatCurrency(splitPreview.laterBalance)}</p>
                </div>
              </div>

              <p className="text-[10.5px] text-[#6F4B62] bg-[#FAF3E6] border border-[#E2BF71]/70 rounded-xl px-3 py-2">
                Advance rule: the full advance is deducted from the <strong>first bill</strong>. Only if the
                advance is more than the first bill, the extra amount carries to the later job.
              </p>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E8DCC8] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSplitOrder(null)}
                className="px-5 py-2.5 rounded-xl border border-[#E2BF71] font-bold text-[#4A0D3F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSplitting || splitPreview.laterPieces === 0 || splitPreview.keepPieces === 0}
                onClick={handleConfirmSplit}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#720156] to-[#4A0238] text-[#FCE8A8] font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {isSplitting ? 'Splitting...' : 'Confirm Split'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StitchingDispatchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center p-6">
          <PremiumLoader
            title="Loading Stitching Product Dispatch Details..."
            subtitle="Fetching client measurements, artisan allocations, priority deadlines and courier logistics..."
          />
        </div>
      }
    >
      <DispatchContent />
    </Suspense>
  );
}
