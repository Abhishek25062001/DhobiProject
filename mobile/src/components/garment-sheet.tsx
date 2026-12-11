import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { ManagedImage } from '@/components/managed-image';
import { PressableScale, Reveal } from '@/components/motion';
import { Stepper } from '@/components/stepper';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { rupees } from '@/lib/content';
import { availableFinishes, availableServices, calculateItemUnitPrice, preferredFinish, selectionAvailable } from '@/lib/shared';
import type { Garment, Option, PublicConfig } from '@/lib/types';

export const NEEDS_FINISH = ['WASH_AND_IRON', 'IRON_ONLY'];

// The service a garment starts with, as on the website: Wash & Iron when offered, otherwise the first it allows.
export function defaultSelection(garment: Garment, config: PublicConfig, wanted?: { service?: string; finish?: string }) {
  const services: Option[] = availableServices(garment, config);
  const service = services.find(option => option.code === wanted?.service)?.code ?? services.find(option => option.code === 'WASH_AND_IRON')?.code ?? services[0]?.code ?? null;
  if (!service) return null;
  return { service, finish: preferredFinish(garment, config, service, wanted?.finish ?? 'STANDARD_STEAM') as string };
}

export const priceOf = (garment: Garment, config: PublicConfig, service: string, finish: string): number | null =>
  selectionAvailable(garment, config, service, finish) ? (calculateItemUnitPrice(garment, service, finish) as number) : null;

export type SheetResult = { service: string; finish: string; quantity: number; description: string };
type Props = {
  garment: Garment | null;
  config: PublicConfig;
  initial?: { service?: string; finish?: string };
  // A custom item is described by the customer and priced as an estimate the rider confirms.
  custom?: boolean;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (result: SheetResult) => void;
};

function Choice({ title, detail, price, selected, onPress }: { title: string; detail?: string; price: string; selected: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="radio" accessibilityState={{ selected }} feedback="select" scaleTo={0.98} onPress={onPress} style={[styles.choice, selected && styles.choiceSelected]}>
      <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Check size={12} color={Colors.white} strokeWidth={3} />}</View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        {!!detail && <AppText variant="small">{detail}</AppText>}
      </View>
      <AppText variant="bodyStrong" color={Colors.brand}>{price}</AppText>
    </PressableScale>
  );
}

function SheetBody({ garment, config, initial, custom, confirmLabel, onClose, onConfirm }: Props & { garment: Garment }) {
  const start = defaultSelection(garment, config, initial);
  const [service, setService] = useState<string | null>(start?.service ?? null);
  const [finish, setFinish] = useState<string>(start?.finish ?? 'NONE');
  const [quantity, setQuantity] = useState(1);
  const [description, setDescription] = useState('');

  const services: Option[] = availableServices(garment, config);
  const finishes: Option[] = service && NEEDS_FINISH.includes(service) ? availableFinishes(garment, config) : [];
  const price = service ? priceOf(garment, config, service, finish) : null;
  const chooseService = (code: string) => {
    setService(code);
    setFinish(preferredFinish(garment, config, code, finish));
  };
  const ready = !!service && price !== null && (!custom || description.trim().length > 0);

  return (
    <View style={styles.sheet}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <AppText variant="heading" style={{ fontSize: 18, lineHeight: 24 }}>{custom ? 'Add a custom garment' : garment.name}</AppText>
          <AppText variant="small">{custom ? 'For anything not in the list. Confirmed at your doorstep.' : 'Choose how you want it cleaned'}</AppText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={styles.close}>
          <X size={18} color={Colors.slate[600]} />
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.lg }}>
        {!custom && (
          <View style={styles.summary}>
            <ManagedImage image={garment.primaryImage} size={72} style={{ borderRadius: Radius.md }} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="bodyStrong">{garment.name}</AppText>
              {!!garment.description && <AppText variant="small">{garment.description}</AppText>}
            </View>
          </View>
        )}

        {custom && <Field label="Describe the garment" value={description} onChangeText={setDescription} maxLength={200} placeholder="For example: embroidered table runner" autoFocus />}

        {services.length === 0 ? (
          <AppText variant="small" color={Colors.danger}>This garment is not available right now.</AppText>
        ) : (
          <View style={{ gap: Spacing.sm }} accessibilityRole="radiogroup">
            <AppText variant="eyebrow">Service</AppText>
            {services.map(option => {
              const optionPrice = priceOf(garment, config, option.code, preferredFinish(garment, config, option.code, finish));
              return (
                <Choice
                  key={option.code}
                  title={option.name}
                  detail={option.description}
                  price={optionPrice === null ? '—' : `${custom ? 'From ' : ''}${rupees(optionPrice)}`}
                  selected={service === option.code}
                  onPress={() => chooseService(option.code)}
                />
              );
            })}
          </View>
        )}

        {finishes.length > 0 && service && (
          <Reveal style={{ gap: Spacing.sm }}>
            <AppText variant="eyebrow">Ironing finish</AppText>
            {finishes.map(option => {
              const optionPrice = priceOf(garment, config, service, option.code);
              return <Choice key={option.code} title={option.name} detail={option.description} price={optionPrice === null ? '—' : rupees(optionPrice)} selected={finish === option.code} onPress={() => setFinish(option.code)} />;
            })}
          </Reveal>
        )}

        {custom && (
          <>
            <View style={styles.quantity}>
              <AppText variant="bodyStrong" style={{ flex: 1 }}>Quantity</AppText>
              <Stepper label="custom garment" quantity={quantity} onChange={next => setQuantity(Math.min(999, Math.max(1, next)))} />
            </View>
            <View style={styles.estimate}>
              <AppText variant="bodyStrong" color="#78350f">Estimated rate {price === null ? '—' : rupees(price)} per piece · confirmed at doorstep</AppText>
              <AppText variant="small" color="#78350f">Our rider inspects the garment at pickup and confirms the final rate with you before it is taken.</AppText>
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={price === null ? confirmLabel : `${confirmLabel} · ${rupees(Math.round(price * 100) * quantity / 100)}`}
          disabled={!ready}
          onPress={() => service && onConfirm({ service, finish, quantity, description: description.trim() })}
        />
      </View>
    </View>
  );
}

// A native sheet for choosing a garment's service and finish, or describing a custom garment.
export function GarmentSheet(props: Props) {
  return (
    <Modal visible={!!props.garment} animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      {props.garment && <SheetBody key={props.garment._id} {...props} garment={props.garment} />}
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border, backgroundColor: Colors.surface },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.slate[100], alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  choice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  choiceSelected: { borderColor: Colors.brand, backgroundColor: Colors.primary[50] },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.slate[300], alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: Colors.brand, backgroundColor: Colors.brand },
  quantity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  estimate: { gap: 4, backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  footer: { padding: Spacing.lg, paddingBottom: Spacing.xxl, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, backgroundColor: Colors.surface },
});
