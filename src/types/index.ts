export type UserRole = 'customer' | 'admin' | 'manager' | 'cashier' | 'tailor';

export interface User {
  _id?: string;
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive?: boolean;
  avatar?: string;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface Brand {
  _id: string;
  name: string;
  slug: string;
  logo?: string;
  description?: string;
}

export interface ProductVariant {
  _id?: string;
  sku: string;
  price: number;
  stock: number;
  images?: string[];
  attributes?: {
    size?: string;
    color?: string;
    colorHex?: string;
    material?: string;
    [key: string]: any;
  };
}

export interface ProductImage {
  url: string;
  alt?: string;
  isMain?: boolean;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  brand?: Brand | string;
  category: Category | string;
  images: ProductImage[];
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  variants: ProductVariant[];
  attributes?: Record<string, string[]>;
  tags: string[];
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  hasBespokeTailoring?: boolean;
  rating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  product: string | Product;
  variantId?: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  sku: string;
  attributes?: Record<string, any>;
}

export interface OrderTimeline {
  status: string;
  timestamp: string;
  note?: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  user?: string | User;
  isGuest?: boolean;
  guestEmail?: string;
  items: OrderItem[];
  shippingAddress: {
    fullName: string;
    phone: string;
    email?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  subtotal: number;
  discount: number;
  couponCode?: string;
  shippingFee: number;
  tax: number;
  total: number;
  paymentMethod: string;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  orderStatus: 'Pending' | 'Confirmed' | 'Processing' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';
  stripePaymentIntentId?: string;
  stripeSessionId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  trackingNumber?: string;
  notes?: string;
  timeline: OrderTimeline[];
  createdAt: string;
}

export interface Coupon {
  _id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  startDate?: string;
  expiryDate: string;
  usageLimit?: number;
  usedCount: number;
  perUserLimit?: number;
  isActive: boolean;
  createdAt?: string;
}

export interface Review {
  _id: string;
  product: Product;
  user: User;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  isVerifiedPurchase: boolean;
  helpfulVotes: number;
  createdAt: string;
}

// =========================================================================
// STITCHING & TAILORING ATELIER TYPES
// =========================================================================
export interface MeasurementFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  hint?: string;
}

export interface StitchingCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  basePrice: number;
  estimatedTurnaroundDays: number;
  iconName?: string;
  fields: MeasurementFieldDef[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StitchingMeasurement {
  _id: string;
  measurementCode: string; // e.g. "MEAS-1001"
  date: string; // YYYY-MM-DD
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCity?: string;
  categorySlug: string;
  categoryName: string;
  measurements: Record<string, string>; // e.g. { bust: "36", length: "14.5" }
  specialInstructions?: string;
  fitPreference?: 'Comfort Fit' | 'Snug / Tight Fit' | 'Standard Fit';
  unit: 'inches' | 'cm';
  createdAt?: string;
  updatedAt?: string;
}

export interface StitchingOrderGarment {
  categorySlug: string;
  categoryName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface StitchingDispatchOrder {
  _id: string;
  stitchingOrderNumber: string; // e.g. "STITCH-1001"
  date: string; // Booking / Order date
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  categorySlug: string;
  categoryName: string;
  garments?: StitchingOrderGarment[];
  measurementId?: string; // Reference to StitchingMeasurement._id
  measurementCode?: string; // e.g. "MEAS-1001"
  measurementSummary?: string; // e.g. "Bust: 36\", Length: 14.5\""
  estimatedDispatchDate: string; // Target delivery/dispatch date
  actualDispatchDate?: string;
  additionalInformation?: string; // Fabric details, styling, neck pattern, etc.
  liningType?: string; // e.g. "Pure Mulmul Cotton", "Crepe", "No Lining"
  fabricProvidedBy?: 'Customer Provided' | 'Store Fabric' | 'Purchased with Saree';
  assignedTailor?: string; // Master tailor name
  priority: 'Normal' | 'Express (48h)' | 'Urgent Wedding VIP';
  status:
    | 'Order Confirmed'
    | 'Fabric Received'
    | 'Pattern Cutting'
    | 'Embroidery / Aari'
    | 'Stitching In Progress'
    | 'Trial / Alteration'
    | 'Ironing & Packed'
    | 'Ready for Dispatch'
    | 'Dispatched'
    | 'Delivered';
  stitchingCharge: number;
  advancePaid: number;
  balanceDue: number;
  deliveryMode?: 'Pickup' | 'Delivery';
  splitFromOrderNumber?: string;
  splitToOrderNumber?: string;
  courierPartner?: string;
  trackingNumber?: string;
  referenceImages?: string[];
  posInvoiceId?: string;
  posInvoiceNumber?: string;
  posBilledAt?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BillItemType = 'product' | 'stitching' | 'custom';
export type BillDiscountType = 'flat' | 'percent';
export type BillPaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Split';
export type BillPaymentStatus = 'Paid' | 'Pending' | 'Voided';

export interface BillItem {
  itemType: BillItemType;
  productId?: string;
  resellerPurchaseId?: string;
  resellerItemIndex?: number;
  sku?: string;
  variantId?: string;
  variantSku?: string;
  variantLabel?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  costPrice?: number;
  lineTotal: number;
}

export interface BillInvoice {
  _id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerGstin?: string;
  items: BillItem[];
  subtotal: number;
  discountType: BillDiscountType;
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  advancePaid?: number;
  grandTotal: number;
  stitchingOrderId?: string;
  stitchingOrderNumber?: string;
  paymentMethod: BillPaymentMethod;
  amountReceived: number;
  changeDue: number;
  paymentStatus: BillPaymentStatus;
  notes?: string;
  cashier?: string;
  cashierName: string;
  cashierRole: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface BillingSummary {
  todayTotal: number;
  todayCount: number;
  cashTotal: number;
  upiCardTotal: number;
  allTimeTotal: number;
  totalInvoices: number;
}

export type ExpenseCategory =
  | 'Rent & Utilities'
  | 'Raw Materials & Fabrics'
  | 'Tailor & Staff Wages'
  | 'Packaging & Courier'
  | 'Marketing & Ads'
  | 'Maintenance & Repairs'
  | 'Tea, Snacks & Petty Cash'
  | 'Water Can'
  | 'Food'
  | 'Other';

export type ExpensePaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';

export interface ExpenseItem {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  paymentMethod: ExpensePaymentMethod;
  paidTo?: string;
  referenceNumber?: string;
  notes?: string;
  recordedBy?: string;
  recordedByName: string;
  recordedByRole: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface ExpenseSummary {
  todayTotal: number;
  thisMonthTotal: number;
  allTimeTotal: number;
  totalCount: number;
  cashTotal: number;
  digitalTotal: number;
  topCategory: string;
}

export type SareePurchasePaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Card'
  | 'Bank Transfer'
  | 'Credit';

export type SareePurchaseType = 'Wholesale' | 'Reseller';

export type SareePurchasePaymentStatus = 'Paid' | 'Partial' | 'Pending';

export interface SareePurchaseItem {
  sareeName: string;
  unitPrice: number;
  quantity: number;
  soldQuantity?: number;
  lineTotal: number;
}

export interface SareePurchaseRecord {
  _id: string;
  purchaseDate: string;
  purchaseType?: SareePurchaseType;
  dealerName: string;
  dealerPhone?: string;
  dealerLocation?: string;
  billNumber?: string;
  items: SareePurchaseItem[];
  totalQuantity: number;
  subtotal: number;
  transportCharge: number;
  gstAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: SareePurchasePaymentMethod;
  paymentStatus: SareePurchasePaymentStatus;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  recordedBy?: string;
  recordedByName: string;
  recordedByRole: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface SareePurchaseSummary {
  thisMonthTotal: number;
  allTimeTotal: number;
  totalSareesCount: number;
  totalBalanceDue: number;
  totalBillsCount: number;
}

export interface ProfitReportOrderItem {
  productId?: string;
  itemType: 'product' | 'stitching' | 'custom';
  name: string;
  sku: string;
  image: string;
  quantity: number;
  unitSalePrice: number;
  unitPurchaseCost: number;
  lineSaleTotal: number;
  linePurchaseCost: number;
  lineProfit: number;
  marginPercent: number;
  costMissing: boolean;
}

export interface ProfitReportOrder {
  _id: string;
  channel: 'online' | 'pos';
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  isCancelled: boolean;
  itemsCount: number;
  items: ProfitReportOrderItem[];
  grossSaleAmount: number;
  discountAmount: number;
  netSaleAmount: number;
  taxAmount: number;
  shippingFee: number;
  grandTotal: number;
  totalPurchaseCost: number;
  profit: number;
  marginPercent: number;
  hasMissingCost: boolean;
}

export interface ProfitReportProduct {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  categoryName: string;
  image: string;
  sellingPrice: number;
  compareAtPrice: number;
  costPrice: number;
  unitProfit: number;
  marginPercent: number;
  hasCost: boolean;
  stock: number;
  isActive: boolean;
}

export interface ProfitReportSummary {
  totalOrdersCount: number;
  activeOrdersCount: number;
  cancelledOrdersCount: number;
  onlineOrdersCount: number;
  posBillsCount: number;
  totalSaleAmount: number;
  totalPurchaseCost: number;
  totalProfit: number;
  overallMarginPercent: number;
  profitableOrdersCount: number;
  lossOrdersCount: number;
  ordersMissingCostCount: number;
  productsTotalCount: number;
  productsWithCostCount: number;
  productsMissingCostCount: number;
}

export type TailorCostWorkerType =
  | 'Blouse Tailor'
  | 'Aari Designer'
  | 'Saree Pre-Pleating'
  | 'Own Tailor';

export type TailorCostPaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card';

export type TailorCostPaymentStatus = 'Paid' | 'Partial' | 'Pending';

export interface TailorCostItem {
  itemName: string;
  workDescription?: string;
  customerRef?: string;
  stitchingOrderNumber?: string;
  quantity: number;
  rate: number;
  lineTotal: number;
}

export interface TailorCostRecord {
  _id: string;
  entryDate: string;
  workerType: TailorCostWorkerType;
  workerName: string;
  workerPhone?: string;
  stitchingOrderNumber?: string;
  customerName?: string;
  items: TailorCostItem[];
  totalPieces: number;
  totalAmount: number;
  paymentMethod: TailorCostPaymentMethod;
  paymentStatus: TailorCostPaymentStatus;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  recordedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TailorCostSummary {
  thisMonthTotal: number;
  allTimeTotal: number;
  blouseTailorTotal: number;
  aariDesignerTotal: number;
  sareePrePleatingTotal?: number;
  ownTailorTotal: number;
  totalBalanceDue: number;
  totalPieces: number;
  totalCount: number;
}
