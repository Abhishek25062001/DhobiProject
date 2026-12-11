import {
  Award, BadgeCheck, Banknote, Building2, CalendarCheck, CheckCircle2, CircleCheck, CircleHelp, Clock3, Coffee, CreditCard, Droplets, Flower2, Gem, Gift, Hand,
  Headphones, Heart, HeartHandshake, Home, Leaf, Mail, MapPin, Package, Phone, Recycle, Scissors, Shield, ShieldCheck, Shirt, ShoppingBag, Smartphone, Smile,
  Sparkles, Sprout, Star, Sun, ThumbsUp, Timer, Truck, Wallet, WashingMachine, Wind, Zap, type LucideIcon,
} from 'lucide-react-native';

import { ManagedImage } from '@/components/managed-image';
import { Colors } from '@/constants/theme';
import type { MediaRef } from '@/lib/types';

// Icon names come from the admin-managed content: the same list the website offers (shared CONTENT_ICONS).
const ICONS: Record<string, LucideIcon> = {
  Shirt, Wind, Truck, Smartphone, Package, Clock3, ShieldCheck, Leaf, Sparkles, MapPin, CreditCard, Building2, CheckCircle2, HeartHandshake, Droplets,
  WashingMachine, BadgeCheck, Award, Heart, Star, Sun, Zap, Timer, CalendarCheck, CircleCheck, CircleHelp, Recycle, Sprout, Flower2, Wallet, Banknote,
  ShoppingBag, Gift, Home, Phone, Mail, Headphones, Smile, ThumbsUp, Shield, Gem, Hand, Coffee, Scissors,
};

// An admin can pick an icon by name or upload an image to use instead.
export function ContentIcon({ name, size = 22, color = Colors.brand }: { name?: string | MediaRef; size?: number; color?: string }) {
  if (name && typeof name === 'object') return <ManagedImage image={name} size={size} style={{ backgroundColor: 'transparent' }} />;
  const Icon = ICONS[name ?? ''] ?? Shirt;
  return <Icon size={size} color={color} strokeWidth={2} />;
}
