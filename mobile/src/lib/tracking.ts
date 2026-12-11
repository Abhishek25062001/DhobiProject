import { TRACKING_STAGES } from '@/lib/shared';
import type { Order } from '@/lib/types';

// Same reading of an order as the website's tracker (client/src/utils/orderTracking.mjs):
// which step it is on, which rider is on the way, and which doorstep code is still needed.
export function trackingState(order: Order) {
  const status = String(order.orderStatus || '').toUpperCase();
  const index: number = TRACKING_STAGES.findIndex((stage: { aliases: readonly string[] }) => stage.aliases.includes(status));
  const pickup = index >= 0 && index < 4;
  const delivery = index >= 7 && index < 9;
  const logistics = order.logistics ?? {};
  const rider = pickup ? logistics.pickupRider || logistics.assignedRider : logistics.deliveryRider || (delivery ? logistics.assignedRider : null);
  const otpType: 'pickup' | 'delivery' | null = pickup && !logistics.pickedUpAt ? 'pickup' : delivery && !logistics.deliveredAt ? 'delivery' : null;
  return {
    cancelled: status === 'CANCELLED',
    delivered: status === 'DELIVERED',
    index,
    step: index + 1,
    stage: (TRACKING_STAGES[index] ?? null) as { id: string; label: string; icon: string } | null,
    next: (TRACKING_STAGES[index + 1] ?? null) as { id: string; label: string } | null,
    pickup,
    rider: rider && typeof rider === 'object' && rider.name ? rider : null,
    otpType,
    otp: otpType ? order.verificationCodes?.[`${otpType}Otp`] ?? null : null,
    totalItems: order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
  };
}
