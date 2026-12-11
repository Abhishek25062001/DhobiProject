import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/field';
import { Rise } from '@/components/motion';
import { LoadingState, Screen } from '@/components/screen';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { orderRef } from '@/lib/content';
import { razorpayPage, type CheckoutMessage, type RazorpaySession } from '@/lib/razorpay-page';
import type { Order } from '@/lib/types';

export default function PayScreen() {
  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [verifying, setVerifying] = useState(false);
  const [pageProblem, setPageProblem] = useState<string | null>(null);
  const finished = useRef(false);

  const leave = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['order', id] });
    void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    // A booking that was just placed keeps its confirmation once the payment goes through.
    router.replace(placed === '1' ? `/order/${id}?placed=1` : `/order/${id}`);
  }, [id, placed, queryClient]);

  // The server owns the payment session. Asking again returns the existing session; it never opens a second one.
  const session = useQuery({
    queryKey: ['payment-session', id],
    queryFn: () => api<{ order: Order; razorpay: RazorpaySession | null }>(`/orders/${id}/retry-payment`, { method: 'POST' }),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  const payment = session.data?.razorpay ? { order: session.data.order, session: session.data.razorpay } : null;
  const settled = !!session.data && !session.data.razorpay; // already paid or refunded

  useEffect(() => {
    if (settled) leave();
  }, [settled, leave]);

  const html = useMemo(
    () =>
      payment &&
      razorpayPage({
        session: payment.session,
        businessName: payment.order.billingSnapshot?.businessName || 'IndoDhobi',
        description: `Order ${orderRef(payment.order)}`,
        prefill: { name: user?.name ?? '', email: user?.email ?? '', contact: payment.order.pickupAddress?.contactPhone || user?.phone || '' },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.data, user],
  );

  const onMessage = async (event: WebViewMessageEvent) => {
    let message: CheckoutMessage;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (finished.current) return;

    if (message.type === 'returned') {
      finished.current = true;
      setVerifying(true);
      try {
        if (message.paid) {
          // The server checks the signature with Razorpay's secret; the app never decides a payment succeeded.
          await api('/orders/verify-payment', {
            method: 'POST',
            body: { orderId: id, razorpay_order_id: message.razorpay_order_id, razorpay_payment_id: message.razorpay_payment_id, razorpay_signature: message.razorpay_signature, onlineSubMethod: 'RAZORPAY_CHECKOUT' },
          });
        } else {
          await api(`/orders/${id}/payment-failed`, { method: 'POST', body: { reason: message.reason, errorCode: message.errorCode } });
        }
      } catch {
        // The payment may still be captured. The order screen re-checks with the server instead of charging again.
      }
      leave();
    } else if (message.type === 'dismissed') {
      finished.current = true;
      void api(`/orders/${id}/payment-failed`, { method: 'POST', body: { reason: 'User dismissed checkout', errorCode: 'MODAL_DISMISSED' } }).catch(() => {});
      leave();
    } else {
      setPageProblem('The payment page could not load. Check your connection and try again.');
    }
  };

  const problem = pageProblem ?? (session.error ? session.error.message : null);
  const retry = () => {
    setPageProblem(null);
    void session.refetch();
  };

  if (problem) {
    return (
      <Screen stack>
        <Rise><Card title="Payment not started">
          <AppText variant="small">{problem}</AppText>
          <AppText variant="small">Your booking is saved. You have not been charged.</AppText>
          <Button label="Try again" onPress={retry} />
          <Button label="View order" variant="secondary" onPress={leave} />
        </Card></Rise>
      </Screen>
    );
  }

  if (verifying || session.isFetching || !html) {
    return <Screen stack><LoadingState label={verifying ? 'Confirming your payment' : 'Preparing secure payment'} /></Screen>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
        onMessage={onMessage}
        startInLoadingState
        renderLoading={() => (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', backgroundColor: Colors.background }}>
            <LoadingState label="Opening secure payment" />
          </View>
        )}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        // UPI apps and bank apps are opened by the phone, not inside the page.
        onShouldStartLoadWithRequest={request => {
          if (/^(https?:|about:|data:|blob:)/i.test(request.url)) return true;
          void Linking.openURL(request.url).catch(() => {});
          return false;
        }}
        onError={() => setPageProblem('The payment page could not load. Check your connection and try again.')}
      />
    </View>
  );
}
