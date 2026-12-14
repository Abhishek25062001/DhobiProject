export type MediaAsset = {
  url: string;
  defaultAlt?: string;
  version?: number;
  crop?: { position: string; size: string; kind?: string };
};
export type MediaRef = { assetId?: string; decorative?: boolean; asset?: MediaAsset | null } | null;

export type Option = {
  code: string;
  name: string;
  shortName?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
  extraPricePerOrder?: number;
};

export type PublicConfig = {
  businessName: string;
  supportPhone: string;
  supportEmail: string;
  supportHours: string;
  freeDeliveryThreshold: number;
  deliveryFee: number;
  expressSurcharge: number;
  gstPercentage: number;
  minStandardTurnaroundHours: number;
  expressTurnaroundHours: number;
  serviceTypes: Option[];
  ironingTiers: Option[];
  detergentOptions: Option[];
  packagingOptions: Option[];
  companyPaymentConfig?: { allowCashOnDelivery?: boolean; allowCompanyQrOnDelivery?: boolean; merchantUpiId?: string; merchantName?: string; officialQrImageUrl?: string };
  homeCareOptions?: { id?: string; label?: string; shortLabel?: string; icon?: string; description?: string; service?: string; ironing?: string; sortOrder?: number; isActive?: boolean }[];
  [key: string]: unknown;
};

export type TimeSlot = { _id: string; label: string; startHour: number; endHour: number; sortOrder?: number; isActive?: boolean };
export type SlotAvailability = { slot: string; remainingCapacity: number; isPast: boolean; isAvailable: boolean };

export type Category = { _id: string; name: string; shortName?: string; slug: string; sortOrder?: number; isActive?: boolean };

export type Garment = {
  _id: string;
  name: string;
  shortName?: string;
  description?: string;
  categoryId: string;
  sortOrder?: number;
  allowedServices: string[];
  allowedIroningTiers: string[];
  pricing: Record<string, number>;
  isActive?: boolean;
  isCustom?: boolean;
  primaryImage?: MediaRef;
};

export type ServiceArea = {
  _id: string;
  name: string;
  shortName?: string;
  summary?: string;
  badge?: string;
  pincodeRange?: string;
  turnaround?: string;
  hours?: string;
  coverage?: string[];
  pincodes: string[];
};

export type PageSection = { key: string; type: string; isVisible?: boolean; sortOrder?: number; content: Record<string, any> };
export type ContentPage = { pageKey: string; revision: number; sections: PageSection[] };

export type AddressFields = { flatAndBuilding: string; streetAndLandmark: string; city: string; pincode: string; contactPhone: string };
export type Address = AddressFields & { _id: string; label: 'Home' | 'Work' | 'Other'; isDefault?: boolean };

export type User = {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role: 'customer' | 'rider' | 'admin';
  addresses?: Address[];
  profileImage?: { url?: string } | null;
  isPhoneVerified?: boolean;
  alternatePhones?: { _id: string; number: string; label?: string }[];
  createdAt?: string;
  riderDetails?: { vehicleType?: string; vehicleNumber?: string; assignedZone?: string; joiningDate?: string } | null;
};

export type ProfileStats = { totalOrders: number; activeOrders: number; totalSpent: number };

export type Totals = {
  subtotal: number;
  itemCount: number;
  pickupDeliveryFee: number;
  expressSurcharge: number;
  extraPreferenceFee: number;
  discountAmount: number;
  couponCode: string | null;
  taxAmount: number;
  grandTotal: number;
  amountNeededForFreeDelivery: number;
  gstPercentage?: number;
};

export type OrderItem = { garmentName?: string; serviceLabel?: string; ironingLabel?: string; serviceType?: string; ironingType?: string; categoryName?: string; quantity: number; unitPrice?: number; lineTotal?: number; customDescription?: string; isCustomItem?: boolean };

export type Order = {
  _id: string;
  orderNumber?: string;
  orderStatus: string;
  createdAt: string;
  isExpress?: boolean;
  items: OrderItem[];
  pricingBreakdown?: Partial<Totals>;
  pickupSchedule?: { date: string; timeSlot: string };
  deliverySchedule?: { date: string; timeSlot: string };
  pickupAddress?: Partial<AddressFields>;
  preferences?: { detergentTypeLabel?: string; packagingTypeLabel?: string; specialInstructions?: string };
  payment?: { method?: string; status?: string; onlineSubMethod?: string; codAmount?: number; codCollectionMethod?: string; reconciliationStatus?: string; razorpayOrderId?: string | null; razorpayPaymentId?: string | null; paidAt?: string | null; refundRequired?: boolean };
  billingSnapshot?: { businessName?: string; gstin?: string; sacCode?: string; supportPhone?: string; supportEmail?: string; businessAddress?: string; gstPercentage?: number };
  customerSnapshot?: { name?: string; email?: string; phone?: string };
  verificationCodes?: { pickupOtp?: string | null; deliveryOtp?: string | null };
  logistics?: {
    assignedRider?: Rider | null;
    pickupRider?: Rider | null;
    deliveryRider?: Rider | null;
    pickedUpAt?: string | null;
    deliveredAt?: string | null;
    bagTagId?: string;
    verifiedGarmentCount?: number;
    inspectionNotes?: string;
    inspectionPhotos?: (string | { url?: string; imageUrl?: string })[];
  };
  holdExpiresAt?: string | null;
  statusHistory?: { status: string; timestamp: string; note?: string }[];
};

export type Rider = { _id?: string; name?: string; phone?: string };

// An order as a rider sees it. The doorstep codes are never included: the customer reads them out.
export type RiderTask = Order & {
  customer?: { _id?: string; name?: string; phone?: string; email?: string } | null;
  currentRiderLeg?: 'PICKUP' | 'DELIVERY' | 'COMPLETED';
};
export type RiderTasks = { tasks: RiderTask[]; cashInHand: number; pendingHandoversCount: number };

// `key` is the garment id for catalog items (one line per garment) and a unique id for each custom item.
export type BasketLine = { key: string; garmentId: string; quantity: number; serviceType: string; ironingType: string; customDescription?: string; unitPrice?: number };

export type AppNotification = { _id: string; title: string; message: string; type: string; orderId?: string | null; orderNumber?: string | null; link?: string | null; isRead: boolean; createdAt: string };

export type Coupon = { code: string; description?: string; discountType: 'PERCENTAGE' | 'FLAT' | string; discountValue: number; minOrderSubtotal: number; maxDiscountAmount?: number | null; expiresAt: string; isActive?: boolean };
