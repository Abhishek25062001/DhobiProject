import assert from 'node:assert/strict';
import test from 'node:test';

import { amountDue, codDue, defaultBagTag, inTab, nextAction, photoDataUri } from '@/lib/rider';

const ME = 'rider-1';
const me = { _id: ME, name: 'Me' };
const other = { _id: 'rider-2', name: 'Other' };
const task = (orderStatus, extra = {}) => ({ _id: 'o1', orderNumber: 'IDB-2026-104921', orderStatus, items: [{ quantity: 2 }, { quantity: 3 }], payment: { method: 'COD', status: 'PENDING' }, pricingBreakdown: { grandTotal: 303.45 }, logistics: {}, ...extra });

test('a rider is only offered actions the server accepts', async t => {
  await t.test('new orders: accept the pickup unless another rider has it', () => {
    for (const status of ['BOOKED', 'ORDER_PLACED', 'CONFIRMED']) {
      assert.equal(nextAction(task(status), ME).kind, 'accept');
      assert.equal(nextAction(task(status, { logistics: { pickupRider: me } }), ME).leg, 'pickup');
      assert.equal(nextAction(task(status, { logistics: { pickupRider: other } }), ME).kind, 'none');
    }
  });
  await t.test('assigned pickup: verify only when this rider is the pickup rider', () => {
    for (const status of ['PICKUP_ASSIGNED', 'OUT_FOR_PICKUP']) {
      assert.equal(nextAction(task(status, { logistics: { pickupRider: me } }), ME).kind, 'verify-pickup');
      // Older orders name the rider only in the legacy field: they must accept first, or verification is refused.
      assert.equal(nextAction(task(status, { logistics: { assignedRider: me } }), ME).kind, 'accept');
      assert.equal(nextAction(task(status, { logistics: { pickupRider: other } }), ME).kind, 'none');
    }
  });
  await t.test('PICKUP_SCHEDULED has no rider action, because the server refuses both', () => {
    const action = nextAction(task('PICKUP_SCHEDULED', { logistics: { pickupRider: me } }), ME);
    assert.equal(action.kind, 'none');
    assert.match(action.note, /hub to release/);
  });
  await t.test('hub stages are read-only: there is no "out for delivery" button', () => {
    for (const status of ['PICKED_UP', 'IN_WASHING', 'IN_WASH', 'IN_IRONING']) assert.equal(nextAction(task(status, { logistics: { pickupRider: me, deliveryRider: me } }), ME).kind, 'none');
  });
  await t.test('ready orders: accept the delivery unless another rider has it', () => {
    for (const status of ['READY', 'QUALITY_CHECK']) {
      const action = nextAction(task(status), ME);
      assert.deepEqual([action.kind, action.leg], ['accept', 'delivery']);
      assert.equal(nextAction(task(status, { logistics: { deliveryRider: other } }), ME).kind, 'none');
    }
  });
  await t.test('out for delivery: verify only as the delivery rider', () => {
    assert.equal(nextAction(task('OUT_FOR_DELIVERY', { logistics: { deliveryRider: me } }), ME).kind, 'verify-delivery');
    assert.equal(nextAction(task('OUT_FOR_DELIVERY', { logistics: { pickupRider: me } }), ME).kind, 'accept');
    assert.equal(nextAction(task('OUT_FOR_DELIVERY', { logistics: { pickupRider: me, deliveryRider: other } }), ME).kind, 'none');
  });
  await t.test('an unpaid online order is never actionable', () => {
    const unpaid = { payment: { method: 'ONLINE', status: 'PENDING' }, logistics: { pickupRider: me, deliveryRider: me } };
    for (const status of ['BOOKED', 'PICKUP_ASSIGNED', 'READY', 'OUT_FOR_DELIVERY']) assert.equal(nextAction(task(status, unpaid), ME).kind, 'none');
    assert.equal(nextAction(task('PICKUP_ASSIGNED', { payment: { method: 'ONLINE', status: 'PAID' }, logistics: { pickupRider: me } }), ME).kind, 'verify-pickup');
  });
  await t.test('finished orders offer nothing', () => {
    assert.equal(nextAction(task('DELIVERED', { logistics: { deliveryRider: me } }), ME).kind, 'none');
    assert.equal(nextAction(task('CANCELLED'), ME).kind, 'none');
  });
  await t.test('the delivery button says when payment must be collected', () => {
    assert.match(nextAction(task('OUT_FOR_DELIVERY', { logistics: { deliveryRider: me } }), ME).label, /collect payment/);
    assert.doesNotMatch(nextAction(task('OUT_FOR_DELIVERY', { payment: { method: 'ONLINE', status: 'PAID' }, logistics: { deliveryRider: me } }), ME).label, /collect/);
  });
});

test('every task lands in the right list, and finished ones leave the working lists', () => {
  assert.ok(inTab(task('PICKUP_ASSIGNED'), 'pickups'));
  assert.ok(inTab(task('BOOKED', { currentRiderLeg: 'PICKUP' }), 'pickups'));
  assert.ok(inTab(task('IN_WASHING', { currentRiderLeg: 'PICKUP' }), 'plant'));
  assert.ok(!inTab(task('IN_WASHING', { currentRiderLeg: 'PICKUP' }), 'pickups'), 'an order at the hub is not a pending pickup');
  assert.ok(inTab(task('QUALITY_CHECK'), 'deliveries'));
  assert.ok(inTab(task('OUT_FOR_DELIVERY', { currentRiderLeg: 'DELIVERY' }), 'deliveries'));
  assert.ok(inTab(task('DELIVERED'), 'completed'));
  assert.ok(!inTab(task('DELIVERED', { currentRiderLeg: 'COMPLETED' }), 'deliveries'));
  assert.ok(!inTab(task('CANCELLED', { currentRiderLeg: 'COMPLETED' }), 'pickups'));
  for (const status of ['BOOKED', 'IN_IRONING', 'DELIVERED', 'CANCELLED']) assert.ok(inTab(task(status), 'all'));
});

test('the amount to collect is what the server will charge', () => {
  assert.equal(amountDue(task('OUT_FOR_DELIVERY')), 303.45);
  assert.equal(amountDue(task('OUT_FOR_DELIVERY', { payment: { method: 'COD', status: 'PENDING', codAmount: 250 } })), 250);
  assert.equal(codDue(task('OUT_FOR_DELIVERY')), true);
  assert.equal(codDue(task('OUT_FOR_DELIVERY', { payment: { method: 'COD', status: 'PAID' } })), false);
  assert.equal(codDue(task('OUT_FOR_DELIVERY', { payment: { method: 'ONLINE', status: 'PAID' } })), false);
});

test('photos are sent only in a format the server accepts', () => {
  assert.equal(photoDataUri('/9j/4AAQSkZJRg=='), 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.match(photoDataUri('iVBORw0KGgo='), /^data:image\/png;base64,/);
  assert.match(photoDataUri('UklGRiQAAABXRUJQ'), /^data:image\/webp;base64,/);
  assert.equal(photoDataUri('AAAAIGZ0eXBoZWlj'), null, 'HEIC is refused before upload');
});

test('the bag tag is pre-filled from the order number', () => {
  assert.equal(defaultBagTag(task('PICKUP_ASSIGNED')), 'BAG-104921');
  assert.equal(defaultBagTag(task('PICKUP_ASSIGNED', { orderNumber: 'IDB-8d367cf4-ee0d-486b-a766-e8c71ee85efb' })), 'BAG-E85EFB');
});
