import { Redirect } from 'expo-router';

import { RiderTabs } from '@/components/app-tabs';
import { useAuth } from '@/context/auth';

// The rider side of the app. Anyone who is not a signed-in rider goes back to the customer side.
export default function RiderLayout() {
  const { status, user } = useAuth();
  if (status === 'loading') return null;
  if (user?.role !== 'rider') return <Redirect href="/" />;
  return <RiderTabs />;
}
