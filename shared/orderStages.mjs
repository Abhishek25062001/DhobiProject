// Authoritative booking journey. Alternate stored names are aliases, never extra steps.
export const TRACKING_STAGES = Object.freeze([
  { id: 'ORDER_PLACED', status: 'BOOKED', label: 'Order Placed', icon: 'Package', aliases: ['BOOKED', 'ORDER_PLACED'] },
  { id: 'CONFIRMED', status: 'CONFIRMED', label: 'Confirmed', icon: 'CheckCircle2', aliases: ['CONFIRMED'] },
  { id: 'PICKUP_SCHEDULED', status: 'PICKUP_ASSIGNED', label: 'Pickup Scheduled', icon: 'Calendar', aliases: ['PICKUP_SCHEDULED', 'PICKUP_ASSIGNED'] },
  { id: 'OUT_FOR_PICKUP', status: 'OUT_FOR_PICKUP', label: 'Out for Pickup', icon: 'Truck', aliases: ['OUT_FOR_PICKUP'] },
  { id: 'PICKED_UP', status: 'PICKED_UP', label: 'Picked Up', icon: 'PackageCheck', aliases: ['PICKED_UP'] },
  { id: 'IN_WASH', status: 'IN_WASHING', label: 'In Wash', icon: 'WashingMachine', aliases: ['IN_WASH', 'IN_WASHING'] },
  { id: 'IN_IRONING', status: 'IN_IRONING', label: 'Steam Press', icon: 'Sparkles', aliases: ['IN_IRONING'] },
  { id: 'READY', status: 'QUALITY_CHECK', label: 'Ready & QC', icon: 'ShieldCheck', aliases: ['READY', 'QUALITY_CHECK'] },
  { id: 'OUT_FOR_DELIVERY', status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: 'Truck', aliases: ['OUT_FOR_DELIVERY'] },
  { id: 'DELIVERED', status: 'DELIVERED', label: 'Delivered', icon: 'CheckCircle2', aliases: ['DELIVERED'] },
].map(stage => Object.freeze({ ...stage, aliases: Object.freeze(stage.aliases) })));

export const ORDER_STATUS_VALUES = Object.freeze([...TRACKING_STAGES.flatMap(stage => stage.aliases), 'CANCELLED']);
export const ORDER_STATUS_OPTIONS = Object.freeze([...TRACKING_STAGES.map(stage => stage.status), 'CANCELLED']);
export const orderStage = status => TRACKING_STAGES.find(stage => stage.aliases.includes(String(status || '').toUpperCase())) || null;
export const orderStatusLabel = status => orderStage(status)?.label || (status === 'CANCELLED' ? 'Cancelled' : 'Status unavailable');
export const preferredOrderStatus = status => orderStage(status)?.status || status;
export const isActiveOrder = order => !['DELIVERED', 'CANCELLED'].includes(order.orderStatus);

// Stages an admin may not set from the status control: each has its own action
// (the rider's doorstep code for pickup and delivery, the cancel action for cancelling).
export const ADMIN_LOCKED_STATUSES = Object.freeze(['PICKED_UP', 'DELIVERED', 'CANCELLED']);

// Why an order's processing stage cannot be changed right now, or null when it can.
export function adminStatusBlock(order) {
  const status = String(order?.orderStatus || '').toUpperCase();
  if (status === 'CANCELLED' || status === 'DELIVERED') return 'This order is closed.';
  if (order?.payment?.method === 'ONLINE' && order?.payment?.status !== 'PAID') return 'Waiting for the online payment to be confirmed.';
  return null;
}

// One rule for the admin status control and the API: stay on the current stage (an alias
// switch is allowed) or move exactly one stage forward, never into a locked status.
export function adminStatusAllowed(order, nextStatus) {
  if (adminStatusBlock(order)) return false;
  const next = String(nextStatus || '').toUpperCase();
  if (ADMIN_LOCKED_STATUSES.includes(next)) return false;
  const from = TRACKING_STAGES.indexOf(orderStage(order?.orderStatus));
  const to = TRACKING_STAGES.indexOf(orderStage(next));
  return to >= 0 && from >= 0 && to >= from && to <= from + 1;
}

// The statuses to offer for an order: its current one, then the next stage if the admin may set it.
export function adminStatusChoices(order) {
  const current = preferredOrderStatus(order?.orderStatus);
  const stage = orderStage(order?.orderStatus);
  const next = stage ? TRACKING_STAGES[TRACKING_STAGES.indexOf(stage) + 1] : null;
  return next && adminStatusAllowed(order, next.status) ? [current, next.status] : [current];
}
