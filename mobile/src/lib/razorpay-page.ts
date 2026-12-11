import { Colors } from '@/constants/theme';
import { API_URL } from '@/lib/config';

export type RazorpaySession = { id: string; amount: number; currency?: string; key_id?: string; keyId?: string };
export type CheckoutDetails = { session: RazorpaySession; businessName: string; description: string; prefill: { name: string; email: string; contact: string } };

export type CheckoutMessage =
  | { type: 'returned'; paid: true; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
  | { type: 'returned'; paid: false; reason: string; errorCode: string }
  | { type: 'dismissed' }
  | { type: 'unavailable' };

// The page that hosts Razorpay's own Standard Checkout inside the app. Card and UPI details are
// typed into Razorpay's form, never into app code.
//
// Redirect mode: bank and 3-D Secure pages load in this same view instead of pop-ups, which an
// in-app web view cannot open. Razorpay then sends the browser to the API's stateless
// /orders/payment-return page, and that page reports the outcome back to the app.
export function razorpayPage({ session, businessName, description, prefill }: CheckoutDetails) {
  const options = {
    key: session.key_id ?? session.keyId,
    amount: session.amount,
    currency: session.currency ?? 'INR',
    order_id: session.id,
    name: businessName,
    description,
    prefill,
    theme: { color: Colors.brand },
    redirect: true,
    callback_url: `${API_URL}/orders/payment-return`,
  };
  // "<" is escaped so no value can close the script tag.
  const json = JSON.stringify(options).replace(/</g, '\\u003c');
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;background:${Colors.background};font-family:-apple-system,Roboto,sans-serif;color:${Colors.slate[500]}}p{padding:32px;text-align:center}</style>
</head>
<body>
<p>Opening secure payment…</p>
<script>
  var send = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };
  var start = function () {
    if (!window.Razorpay) return send({ type: 'unavailable' });
    var options = ${json};
    options.modal = { ondismiss: function () { send({ type: 'dismissed' }); }, escape: false, confirm_close: true };
    var checkout = new window.Razorpay(options);
    checkout.open();
  };
</script>
<script src="https://checkout.razorpay.com/v1/checkout.js" onload="start()" onerror="send({ type: 'unavailable' })"></script>
</body>
</html>`;
}
