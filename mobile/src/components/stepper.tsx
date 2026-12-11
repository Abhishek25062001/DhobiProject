import { Minus, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Fonts, Radius } from '@/constants/theme';

type Props = { quantity: number; onChange: (quantity: number) => void; label: string };

export function Stepper({ quantity, onChange, label }: Props) {
  if (quantity <= 0) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Add ${label}`} onPress={() => onChange(1)} style={styles.add} hitSlop={6}>
        <AppText style={styles.addLabel}>Add</AppText>
      </Pressable>
    );
  }
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${label}`} onPress={() => onChange(quantity - 1)} style={styles.button} hitSlop={6}>
        <Minus size={16} color={Colors.brand} strokeWidth={2.5} />
      </Pressable>
      <AppText style={styles.quantity} accessibilityLabel={`${quantity} ${label}`}>{quantity}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`Add one ${label}`} onPress={() => onChange(quantity + 1)} style={styles.button} hitSlop={6}>
        <Plus size={16} color={Colors.brand} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  add: { height: 34, paddingHorizontal: 18, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.primary[200], backgroundColor: Colors.primary[50], justifyContent: 'center' },
  addLabel: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.brand },
  stepper: { flexDirection: 'row', alignItems: 'center', height: 34, borderRadius: Radius.pill, backgroundColor: Colors.primary[50], borderWidth: 1, borderColor: Colors.primary[200] },
  button: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 22, textAlign: 'center', fontFamily: Fonts.bold, fontSize: 14, color: Colors.slate[900] },
});
