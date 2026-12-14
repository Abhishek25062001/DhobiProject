import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Colors, Fonts } from '@/constants/theme';
import { AuthProvider } from '@/context/auth';
import { BasketProvider } from '@/context/basket';

SplashScreen.preventAutoHideAsync();

// Same freshness rule as the website: public data is reused for 30 seconds and refreshed when the app returns to the foreground.
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false, refetchOnReconnect: true } },
});

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: Colors.brand, background: Colors.background, card: Colors.white, text: Colors.text, border: Colors.border },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={theme}>
          <BasketProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerTintColor: Colors.brand,
                headerTitleStyle: { fontFamily: Fonts.bold, color: Colors.slate[900] },
                headerStyle: { backgroundColor: Colors.background },
                headerShadowVisible: false,
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: Colors.background },
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="rider" options={{ headerShown: false }} />
              <Stack.Screen name="rider-task/[id]" options={{ title: 'Task' }} />
              <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
              <Stack.Screen name="order/[id]" options={{ title: 'Order' }} />
              <Stack.Screen name="pay/[id]" options={{ title: 'Secure payment', gestureEnabled: false }} />
              <Stack.Screen name="addresses" options={{ title: 'Saved addresses' }} />
              <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
              <Stack.Screen name="register" options={{ title: 'Create account' }} />
              <Stack.Screen name="pricing" options={{ title: 'Rate card' }} />
              <Stack.Screen name="areas" options={{ title: 'Service areas' }} />
              <Stack.Screen name="legal/[page]" options={{ title: '' }} />
              <Stack.Screen name="profile" options={{ title: 'Profile' }} />
              <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
            </Stack>
          </BasketProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
