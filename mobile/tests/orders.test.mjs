import assert from 'node:assert/strict';
import test from 'node:test';

import { orderRef, rupees } from '@/lib/content';
import { invoiceHtml } from '@/lib/invoice';
import { addDays, dateLabel, deliveryAllowed, slotTime, upcomingDates } from '@/lib/schedule';
import { trackingState } from '@/lib/tracking';

const order = (orderStatus, extra = {}) => ({ _id: 'abcdef123456', orderNumber: 'IDB-2026-104921', orderStatus, createdAt: '2026-12-14T10:00:00.000Z', items: [{ quantity: 2 }, { quantity: 1 }], verificationCodes: { pickupOtp: '1111', deliveryOtp: '2222' }, logistics: {}, ...extra });

test('a doorstep code is shown only while it is the one the rider will ask for', () => {
  for (const status of ['BOOKED', 'CONFIRMED', 'PICKUP_ASSIGNED', 'OUT_FOR_PICKUP']) assert.equal(trackingState(order(status)).otp, '1111', status);
  for (const status of ['PICKED_UP', 'IN_WASHING', 'IN_IRONING']) assert.equal(trackingState(order(status)).otp, null, `${status}: no code while the clothes are at the hub`);
  for (const status of ['QUALITY_CHECK', 'READY', 'OUT_FOR_DELIVERY']) assert.equal(trackingState(order(status)).otp, '2222', status);
  assert.equal(trackingState(order('DELIVERED')).otp, null);
  assert.equal(trackingState(order('OUT_FOR_PICKUP', { logistics: { pickedUpAt: '2026-12-14T11:00:00Z' } })).otp, null);
});

test('the customer sees the rider for the current leg', () => {
  const pickup = { name: 'Pickup Rider', phone: '9000000001' };
  const delivery = { name: 'Delivery Rider', phone: '9000000002' };
  assert.equal(trackingState(order('PICKUP_ASSIGNED', { logistics: { pickupRider: pickup, deliveryRider: delivery } })).rider.name, 'Pickup Rider');
  assert.equal(trackingState(order('OUT_FOR_DELIVERY', { logistics: { pickupRider: pickup, deliveryRider: delivery } })).rider.name, 'Delivery Rider');
  assert.equal(trackingState(order('IN_WASHING', { logistics: { pickupRider: pickup } })).rider, null);
  assert.equal(trackingState(order('BOOKED')).rider, null);
});

test('progress: step number, next stage, garment count, cancelled and delivered', () => {
  const state = trackingState(order('IN_WASHING'));
  assert.deepEqual([state.step, state.stage.id, state.next.id, state.totalItems], [6, 'IN_WASH', 'IN_IRONING', 3]);
  assert.equal(trackingState(order('DELIVERED')).delivered, true);
  assert.equal(trackingState(order('DELIVERED')).next, null);
  const cancelled = trackingState(order('CANCELLED'));
  assert.deepEqual([cancelled.cancelled, cancelled.stage, cancelled.otp], [true, null, null]);
});

test('booking dates follow India time, whatever the phone clock says', () => {
  // 20:00 UTC on 31 December is already 1 January in India.
  assert.deepEqual(upcomingDates(3, new Date('2026-12-31T20:00:00Z')), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(upcomingDates(14).length, 14);
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(slotTime('2026-12-15', 8), Date.parse('2026-12-15T02:30:00Z'));
  assert.match(dateLabel('2026-12-14', ['2026-12-14', '2026-12-15']), /^Today/);
  assert.match(dateLabel('2026-12-15', ['2026-12-14', '2026-12-15']), /^Tomorrow/);
});

test('delivery must start a full turnaround after the pickup window ends', () => {
  const morning = { label: '08-10', startHour: 8, endHour: 10 };
  const evening = { label: '18-20', startHour: 18, endHour: 20 };
  const pickup = { date: '2026-12-15', slot: morning };
  assert.equal(deliveryAllowed(pickup, { date: '2026-12-16', slot: morning }, 24), false, '22 hours is too soon for a 24-hour turnaround');
  assert.equal(deliveryAllowed(pickup, { date: '2026-12-16', slot: evening }, 24), true);
  assert.equal(deliveryAllowed(pickup, { date: '2026-12-17', slot: morning }, 48), false);
  assert.equal(deliveryAllowed(pickup, { date: '2026-12-17', slot: evening }, 48), true);
  assert.equal(deliveryAllowed(pickup, { date: '2026-12-15', slot: morning }, 0), false, 'never before the pickup itself');
});

test('money and order references read the same as on the website', () => {
  assert.equal(rupees(120), '₹120');
  assert.equal(rupees(119.7), '₹119.70');
  assert.equal(orderRef({ _id: 'x', orderNumber: 'IDB-2026-104921' }), '#104921');
  assert.equal(orderRef({ _id: 'abcdef123456' }), '#123456');
});

test('the invoice is built only from what the order recorded', async t => {
  const base = order('DELIVERED', {
    items: [{ garmentName: 'Shirt <b>', quantity: 3, unitPrice: 50, lineTotal: 150, serviceLabel: 'Wash & Iron', ironingLabel: 'Standard Steam' }],
    pricingBreakdown: { subtotal: 150, pickupDeliveryFee: 49, taxAmount: 9.95, grandTotal: 208.95 },
    payment: { method: 'COD', status: 'PAID' },
    billingSnapshot: { businessName: 'IndoDhobi Laundry Pvt Ltd', gstin: '07AAAAA0000A1Z5', sacCode: '999712', gstPercentage: 5 },
    customerSnapshot: { name: 'Rohan & Co', phone: '9876543210' },
    pickupAddress: { flatAndBuilding: 'Flat 1', streetAndLandmark: 'Road', city: 'New Delhi', pincode: '110001' },
  });
  await t.test('an odd-paise tax splits so the two halves add up exactly', () => {
    const html = invoiceHtml(base);
    assert.match(html, /CGST @ 2\.5%<\/td><td class="num">₹4\.97</);
    assert.match(html, /SGST @ 2\.5%<\/td><td class="num">₹4\.98</);
  });
  await t.test('customer and garment text cannot inject markup', () => {
    const html = invoiceHtml(base);
    assert.ok(html.includes('Shirt &lt;b&gt;') && html.includes('Rohan &amp; Co'));
    assert.ok(!html.includes('Shirt <b>'));
  });
  await t.test('missing business identity is stated, never invented', () => {
    const html = invoiceHtml({ ...base, billingSnapshot: undefined });
    assert.match(html, /Business identity not recorded/);
    assert.match(html, /GSTIN: Not recorded/);
    assert.ok(!html.includes('IndoDhobi Laundry'));
  });
  await t.test('invoice number, payment state and legacy labels', () => {
    assert.match(invoiceHtml(base), /INV-IDB-2026-104921/);
    assert.match(invoiceHtml(base), /Paid and settled/);
    const legacy = invoiceHtml({ ...base, payment: { method: 'COD', status: 'PENDING' }, items: [{ garmentName: 'Kurta', quantity: 1, unitPrice: 50, lineTotal: 50, serviceType: 'DRY_CLEAN', ironingType: 'NONE' }] });
    assert.match(legacy, /due at delivery/);
    assert.match(legacy, /DRY CLEAN/);
  });
});
