import type { TimeSlot } from '@/lib/types';

const pad = (value: number) => String(value).padStart(2, '0');

// Calendar dates in India, where every pickup happens, regardless of the phone's own time zone.
export function upcomingDates(count: number, from = new Date()): string[] {
  const india = new Date(from.getTime() + 5.5 * 3600000);
  return Array.from({ length: count }, (_, offset) => {
    const day = new Date(Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate() + offset));
    return `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
  });
}

export const slotTime = (date: string, hour: number) => new Date(`${date}T${pad(hour)}:00:00+05:30`).getTime();

export function dateLabel(date: string, today = upcomingDates(2)) {
  const day = new Date(`${date}T12:00:00+05:30`);
  const text = day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  return date === today[0] ? `Today, ${text.split(', ')[1] ?? text}` : date === today[1] ? `Tomorrow, ${text.split(', ')[1] ?? text}` : text;
}

// Same rule the server enforces: delivery must start at least `hours` after the pickup window ends.
export function deliveryAllowed(pickup: { date: string; slot: TimeSlot }, delivery: { date: string; slot: TimeSlot }, hours: number) {
  const gap = slotTime(delivery.date, delivery.slot.startHour) - slotTime(pickup.date, pickup.slot.endHour);
  return gap > 0 && gap >= hours * 3600000;
}

// The calendar date `days` after an India date.
export function addDays(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}
