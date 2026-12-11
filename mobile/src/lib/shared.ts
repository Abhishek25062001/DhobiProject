// Single entry point for the business rules shared with the website and the API (../shared).
export {
  availableFinishes,
  availableServices,
  calculateItemUnitPrice,
  calculateTotals,
  preferredFinish,
  selectionAvailable,
} from '@shared/pricing.mjs';
export { isActiveOrder, orderStage, orderStatusLabel, TRACKING_STAGES } from '@shared/orderStages.mjs';
export { cleanAddress } from '@shared/addressBook.mjs';
