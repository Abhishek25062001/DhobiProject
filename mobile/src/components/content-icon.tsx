import { Clock3, Leaf, ShieldCheck, Sparkles, Truck, type LucideIcon } from 'lucide-react-native';

import { Colors } from '@/constants/theme';

// Icon names come from the admin-managed content, using the same Lucide set as the website.
const ICONS: Record<string, LucideIcon> = { Truck, Clock3, ShieldCheck, Leaf, Sparkles };

export function ContentIcon({ name, size = 22, color = Colors.brand }: { name?: string; size?: number; color?: string }) {
  const Icon = ICONS[name ?? ''] ?? Sparkles;
  return <Icon size={size} color={color} strokeWidth={2} />;
}
