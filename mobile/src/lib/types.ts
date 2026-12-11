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
  companyPaymentConfig?: { allowCashOnDelivery?: boolean; allowCompanyQrOnDelivery?: boolean };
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
};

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

export type OrderItem = { garmentName?: string; serviceLabel?: string; ironingLabel?: string; quantity: number; unitPrice?: number; lineTotal?: number; customDescription?: string; isCustomItem?: boolean };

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
  pickupAddress?: AddressFields;
  preferences?: { detergentTypeLabel?: string; packagingTypeLabel?: string; specialInstructions?: string };
  payment?: { method?: string; status?: string; razorpayOrderId?: string | null; razorpayPaymentId?: string | null; paidAt?: string | null; refundRequired?: boolean };
  billingSnapshot?: { businessName?: string; gstin?: string; sacCode?: string; supportPhone?: string; supportEmail?: string; businessAddress?: string; gstPercentage?: number };
  customerSnapshot?: { name?: string; email?: string; phone?: string };
  verificationCodes?: { pickupOtp?: string | null; deliveryOtp?: string | null };
};

// `key` is the garment id for catalog items (one line per garment) and a unique id for each custom item.
export type BasketLine = { key: string; garmentId: string; quantity: number; serviceType: string; ironingType: string; customDescription?: string };

export type AppNotification = { _id: string; title: string; message: string; type: string; orderId?: string | null; isRead: boolean; createdAt: string };
