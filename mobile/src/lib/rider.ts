import { orderStage } from '@/lib/shared';
import type { RiderTask } from '@/lib/types';

export type RiderTab = 'pickups' | 'plant' | 'deliveries' | 'completed' | 'all';

const PICKUP_STAGES = ['ORDER_PLACED', 'CONFIRMED', 'PICKUP_SCHEDULED', 'OUT_FOR_PICKUP'];
const PLANT_STAGES = ['PICKED_UP', 'IN_WASH', 'IN_IRONING'];
const DELIVERY_STAGES = ['READY', 'OUT_FOR_DELIVERY'];

export const stageId = (task: RiderTask): string => orderStage(task.orderStatus)?.id ?? '';
export const pieces = (task: RiderTask) => task.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
// What the rider collects at the door for an unpaid pay-on-delivery order. The server charges this same figure.
export const amountDue = (task: RiderTask) => task.payment?.codAmount || task.pricingBreakdown?.grandTotal || 0;
export const codDue = (task: RiderTask) => task.payment?.method === 'COD' && task.payment?.status !== 'PAID';
export const isPickupStage = (task: RiderTask) => PICKUP_STAGES.includes(stageId(task));

// The website's tabs. Counts use this same rule, so a tab's number always matches its list.
export function inTab(task: RiderTask, tab: RiderTab) {
  const stage = stageId(task);
  const closed = ['DELIVERED', 'CANCELLED'].includes(task.orderStatus);
  if (tab === 'all') return true;
  if (tab === 'completed') return task.orderStatus === 'DELIVERED';
  if (tab === 'pickups') return !closed && (PICKUP_STAGES.includes(stage) || (task.currentRiderLeg === 'PICKUP' && !PLANT_STAGES.includes(stage) && !DELIVERY_STAGES.includes(stage)));
  if (tab === 'plant') return PLANT_STAGES.includes(stage);
  return !closed && (DELIVERY_STAGES.includes(stage) || (task.currentRiderLeg === 'DELIVERY' && !PLANT_STAGES.includes(stage)));
}

export type RiderAction =
  | { kind: 'accept'; leg: 'pickup' | 'delivery'; label: string }
  | { kind: 'verify-pickup'; label: string }
  | { kind: 'verify-delivery'; label: string }
  | { kind: 'none'; note: string };

// What the rider can do with a task right now. This follows the server's rules exactly, so a button
// is only offered when the server will accept it.
export function nextAction(task: RiderTask, riderId: string | undefined): RiderAction {
  const status = task.orderStatus;
  const mine = (rider: { _id?: string } | null | undefined) => !!rider?._id && rider._id === riderId;
  const pickupRider = task.logistics?.pickupRider;
  const deliveryRider = task.logistics?.deliveryRider;
  if (status === 'DELIVERED') return { kind: 'none', note: 'Delivered. Nothing more to do.' };
  if (status === 'CANCELLED') return { kind: 'none', note: 'This order was cancelled.' };
  if (task.payment?.method === 'ONLINE' && task.payment?.status !== 'PAID') return { kind: 'none', note: 'The customer’s online payment is not confirmed yet. The hub will release this task once it is.' };

  if (['BOOKED', 'ORDER_PLACED', 'CONFIRMED'].includes(status)) {
    return !pickupRider || mine(pickupRider) ? { kind: 'accept', leg: 'pickup', label: 'Accept pickup task' } : { kind: 'none', note: 'This pickup is assigned to another rider.' };
  }
  if (status === 'PICKUP_SCHEDULED') return { kind: 'none', note: 'Waiting for the hub to release this pickup.' };
  if (['PICKUP_ASSIGNED', 'OUT_FOR_PICKUP'].includes(status)) {
    if (mine(pickupRider)) return { kind: 'verify-pickup', label: 'Verify pickup and bag tag' };
    return !pickupRider ? { kind: 'accept', leg: 'pickup', label: 'Accept pickup task' } : { kind: 'none', note: 'This pickup is assigned to another rider.' };
  }
  if (['READY', 'QUALITY_CHECK'].includes(status)) {
    return !deliveryRider || mine(deliveryRider) ? { kind: 'accept', leg: 'delivery', label: 'Accept delivery task' } : { kind: 'none', note: 'This delivery is assigned to another rider.' };
  }
  if (status === 'OUT_FOR_DELIVERY') {
    if (mine(deliveryRider)) return { kind: 'verify-delivery', label: codDue(task) ? 'Verify delivery and collect payment' : 'Verify delivery' };
    return !deliveryRider ? { kind: 'accept', leg: 'delivery', label: 'Accept delivery task' } : { kind: 'none', note: 'This delivery is assigned to another rider.' };
  }
  return { kind: 'none', note: 'With the laundry hub. You will see it here when it is ready for delivery.' };
}

// A photo from the phone as the data URI the server accepts (JPEG, PNG or WebP only).
export function photoDataUri(base64: string): string | null {
  const type = base64.startsWith('/9j/') ? 'jpeg' : base64.startsWith('iVBOR') ? 'png' : base64.startsWith('UklGR') ? 'webp' : null;
  return type ? `data:image/${type};base64,${base64}` : null;
}

export const defaultBagTag = (task: RiderTask) => `BAG-${(task.orderNumber ?? task._id).replace(/^IDB-/, '').slice(-6).toUpperCase()}`;
