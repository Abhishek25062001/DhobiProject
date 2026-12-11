import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentReturnMessage, paymentReturnPage } from '../services/paymentReturn.js';

test('payment return relays the three Razorpay values when all are well formed', () => {
  const message = paymentReturnMessage({ razorpay_payment_id: 'pay_Abc123', razorpay_order_id: 'order_Xyz789', razorpay_signature: 'a'.repeat(64) });
  assert.deepEqual(message, { type: 'returned', paid: true, razorpay_payment_id: 'pay_Abc123', razorpay_order_id: 'order_Xyz789', razorpay_signature: 'a'.repeat(64) });
});

test('payment return reports failure and never echoes malformed values', () => {
  const message = paymentReturnMessage({ razorpay_payment_id: 'pay_1"</script><script>alert(1)</script>', razorpay_order_id: 'order_1', razorpay_signature: 'sig', error: { code: 'BAD_REQUEST_ERROR', description: 'Payment failed <b>now</b>' } });
  assert.equal(message.paid, false);
  assert.equal(message.errorCode, 'BAD_REQUEST_ERROR');
  assert.ok(!JSON.stringify(message).includes('<'));
  assert.equal(message.razorpay_payment_id, undefined);
});

test('payment return page runs only its own nonce-marked script', () => {
  const { html, nonce } = paymentReturnPage({ error: { description: '</script><script>alert(1)</script>' } });
  assert.equal(html.match(/<script/g).length, 1);
  assert.ok(html.includes(`<script nonce="${nonce}">`));
  assert.ok(nonce.length >= 16);
});
