import { invoiceIdentity, orderFinishLabel, orderServiceLabel } from '@/lib/shared';
import type { Order } from '@/lib/types';

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const money = (value: number | undefined) => `₹${(value ?? 0).toFixed(2)}`;
const day = (value: string | null | undefined) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '');

// The invoice is built only from values saved on the order when it was placed (rates, tax, business
// and customer identity), so a later price or settings change never alters an old invoice.
export function invoiceHtml(order: Order) {
  // Missing legacy identity stays "not recorded"; it is never filled in from today's settings.
  const billing: { businessName: string; gstin: string; sacCode: string; supportPhone: string; supportEmail: string; businessAddress: string; gstPercentage: number | null } = invoiceIdentity(order);
  const customer = order.customerSnapshot ?? {};
  const totals = order.pricingBreakdown ?? {};
  const address = order.pickupAddress;
  const rate = billing.gstPercentage;
  const half = typeof rate === 'number' ? rate / 2 : null;
  const tax = totals.taxAmount ?? 0;
  // The two halves always add up to the tax charged, even when it is an odd number of paise.
  const taxPaise = Math.round(tax * 100);
  const cgst = Math.floor(taxPaise / 2) / 100;
  const sgst = (taxPaise - Math.floor(taxPaise / 2)) / 100;
  const payment = order.payment ?? {};
  const paymentLabel = payment.status === 'PAID' ? 'Paid and settled' : payment.status === 'REFUNDED' ? 'Refunded' : payment.method === 'COD' ? 'Pay on delivery · due at delivery' : 'Online payment · pending';
  const row = (label: string, value: string, strong = false) =>
    `<tr${strong ? ' class="total"' : ''}><td>${escape(label)}</td><td class="num">${escape(value)}</td></tr>`;
  const items = order.items
    .map(
      (item, index) => `<tr>
        <td>${index + 1}</td>
        <td>${escape(item.customDescription || item.garmentName || 'Garment')}<div class="muted">${escape([item.categoryName, orderServiceLabel(item), orderFinishLabel(item)].filter(Boolean).join(' · '))}</div></td>
        <td class="num">${item.quantity}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${money(item.lineTotal)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #1e293b; font-size: 12px; margin: 32px; }
  h1 { font-size: 20px; margin: 0; color: #5030ef; } h2 { font-size: 11px; letter-spacing: 1.5px; color: #64748b; margin: 0 0 4px; }
  .head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #5030ef; padding-bottom: 14px; }
  .cols { display: flex; justify-content: space-between; gap: 24px; margin: 18px 0; } .cols > div { flex: 1; }
  .muted { color: #64748b; font-size: 11px; } .right { text-align: right; }
  table { width: 100%; border-collapse: collapse; } th { text-align: left; font-size: 10px; letter-spacing: 1px; color: #64748b; border-bottom: 1px solid #cbd5e1; padding: 6px 4px; }
  td { padding: 7px 4px; border-bottom: 1px solid #e2e8f0; vertical-align: top; } .num { text-align: right; white-space: nowrap; }
  .sums { width: 55%; margin: 14px 0 0 auto; } .sums td { border: 0; padding: 4px; } .sums .total td { border-top: 2px solid #1e293b; font-weight: 700; font-size: 14px; padding-top: 8px; }
  .foot { margin-top: 28px; color: #64748b; font-size: 10px; }
</style></head><body>
  <div class="head">
    <div><h1>${escape(billing.businessName)}</h1>
      <div class="muted">${escape(billing.businessAddress)}</div>
      <div class="muted">GSTIN: ${escape(billing.gstin)} · SAC: ${escape(billing.sacCode)} (Laundry &amp; Cleaning Services)</div></div>
    <div class="right"><h2>TAX INVOICE</h2><div><strong>INV-${escape(order.orderNumber ?? order._id)}</strong></div><div class="muted">Order ${escape(order.orderNumber ?? order._id)}</div><div class="muted">${escape(day(order.createdAt))}</div>${order.logistics?.bagTagId ? `<div class="muted">Bag tag: ${escape(order.logistics.bagTagId)}</div>` : ''}</div>
  </div>
  <div class="cols">
    <div><h2>BILLED TO</h2><div><strong>${escape(customer.name || 'Customer')}</strong></div>
      <div class="muted">${escape(customer.phone || address?.contactPhone)}${customer.email ? ` · ${escape(customer.email)}` : ''}</div>
      ${address ? `<div class="muted">${escape(`${address.flatAndBuilding}, ${address.streetAndLandmark}, ${address.city} ${address.pincode}`)}</div>` : ''}</div>
    <div class="right"><h2>PAYMENT</h2><div>${escape(paymentLabel)}</div>
      ${order.payment?.razorpayPaymentId ? `<div class="muted">Ref: ${escape(order.payment.razorpayPaymentId)}</div>` : ''}
      ${order.payment?.paidAt ? `<div class="muted">Paid ${escape(day(order.payment.paidAt))}</div>` : ''}</div>
  </div>
  <table><thead><tr><th>#</th><th>ITEM</th><th class="num">QTY</th><th class="num">RATE</th><th class="num">AMOUNT</th></tr></thead><tbody>${items}</tbody></table>
  <table class="sums">
    ${row('Subtotal', money(totals.subtotal))}
    ${row('Pickup and delivery', totals.pickupDeliveryFee ? money(totals.pickupDeliveryFee) : 'Free')}
    ${totals.expressSurcharge ? row('Express service', money(totals.expressSurcharge)) : ''}
    ${totals.extraPreferenceFee ? row('Care preferences', money(totals.extraPreferenceFee)) : ''}
    ${totals.discountAmount ? row(`Coupon ${totals.couponCode ?? ''}`, `−${money(totals.discountAmount)}`) : ''}
    ${row(`CGST${half !== null ? ` @ ${half}%` : ' (rate not recorded)'}`, money(cgst))}
    ${row(`SGST${half !== null ? ` @ ${half}%` : ' (rate not recorded)'}`, money(sgst))}
    ${row('Total', money(totals.grandTotal), true)}
  </table>
  <div class="foot">This is a computer-generated invoice. Support: ${escape([billing.supportPhone, billing.supportEmail].filter(Boolean).join(' · '))}</div>
</body></html>`;
}
