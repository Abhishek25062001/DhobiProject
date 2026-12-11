import { randomBytes } from 'node:crypto';

// Razorpay sends the customer's browser here after a redirect-mode checkout (used by the mobile
// app, where bank pop-ups cannot open). This page changes nothing on the server: it only hands the
// values back to the app, which then calls the authenticated /orders/verify-payment endpoint, where
// the signature is checked as usual.
const SAFE = /^[A-Za-z0-9_]{1,80}$/;
const text = (value, max) => (typeof value === 'string' ? value.replace(/[^\w .,:;()'-]/g, ' ').slice(0, max) : '');

export function paymentReturnMessage(body = {}) {
  const ids = ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature'];
  if (ids.every(key => typeof body[key] === 'string' && SAFE.test(body[key]))) {
    return { type: 'returned', paid: true, ...Object.fromEntries(ids.map(key => [key, body[key]])) };
  }
  const error = body.error && typeof body.error === 'object' ? body.error : {};
  return { type: 'returned', paid: false, errorCode: text(error.code, 60) || 'PAYMENT_FAILED', reason: text(error.description, 200) || 'Payment was not completed.' };
}

export function paymentReturnPage(body) {
  const nonce = randomBytes(16).toString('base64');
  const message = paymentReturnMessage(body);
  // "<" is escaped so no value can close the script tag.
  const json = JSON.stringify(JSON.stringify(message)).replace(/</g, '\\u003c');
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Returning to IndoDhobi</title></head>
<body style="font-family:-apple-system,Roboto,sans-serif;color:#64748b;text-align:center;padding:48px 24px">
<p>${message.paid ? 'Payment received. Confirming with IndoDhobi…' : 'Payment was not completed.'}</p>
<p>You can return to the IndoDhobi app.</p>
<script nonce="${nonce}">if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(${json});</script>
</body></html>`;
  return { html, nonce };
}

export function paymentReturn(req, res) {
  const { html, nonce } = paymentReturnPage(req.method === 'POST' ? req.body : req.query);
  res
    .set('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'`)
    .set('Cache-Control', 'no-store')
    .type('html')
    .send(html);
}
