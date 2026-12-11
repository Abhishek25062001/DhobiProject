import * as Haptics from 'expo-haptics';

// Touch feedback. Every call is best-effort: phones without a haptic engine simply stay silent.
export const haptic = {
  // Picking between options: chips, radio rows, tabs.
  select: () => void Haptics.selectionAsync().catch(() => {}),
  // A physical action: a button press, adding or removing a piece.
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warning: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};
