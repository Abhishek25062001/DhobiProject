import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useAuth } from '@/context/auth';

// Customers get these tabs; a signed-in rider is sent to the rider side of the app.
export default function TabsLayout() {
  const { user } = useAuth();
  if (user?.role === 'rider') return <Redirect href="/rider" />;
  return <AppTabs />;
}
