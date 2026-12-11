// Single entry point for the business rules shared with the website and the API (../shared).
export {
  availableFinishes,
  availableServices,
  calculateItemUnitPrice,
  calculateTotals,
  IRONING_PRICE_KEYS,
  preferredFinish,
  selectionAvailable,
  serviceFromPrice,
} from '@shared/pricing.mjs';
export { invoiceIdentity, orderFinishLabel, orderServiceLabel } from '@shared/orderSnapshot.mjs';
export { couponQuote } from '@shared/coupon.mjs';
export { activeOptions, customTemplate, validPreferences } from '@shared/bookingChoices.mjs';
export { pricingRulesSignature } from '@shared/basketReconciliation.mjs';
export { isActiveOrder, orderStage, orderStatusLabel, TRACKING_STAGES } from '@shared/orderStages.mjs';
export { cleanAddress } from '@shared/addressBook.mjs';
export { bindContentText, safeContentLink, visibleContentItems } from '@shared/contentSchema.mjs';
