import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Camera, ImagePlus, MapPin, Navigation, Phone, Tag, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Card, Field, Row } from '@/components/field';
import { PressableScale, Reveal, Rise, SuccessBadge } from '@/components/motion';
import { ProgressBar, StatusBadge } from '@/components/order-bits';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { usePublicConfig, useRiderTasks } from '@/hooks/queries';
import { api } from '@/lib/api';
import { orderRef, rupees } from '@/lib/content';
import { haptic } from '@/lib/haptics';
import { amountDue, codDue, defaultBagTag, isPickupStage, nextAction, photoDataUri, pieces } from '@/lib/rider';
import { dateLabel } from '@/lib/schedule';
import { orderFinishLabel, orderServiceLabel } from '@/lib/shared';
import type { RiderTask } from '@/lib/types';

type Photo = { url: string; imageUrl: string; publicId?: string };
type Done = { title: string; detail: string } | null;

const message = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

// The four-digit code the customer reads out at the door.
function CodeField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <Field label={label} value={value} onChangeText={text => onChange(text.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} placeholder="4 digits" style={styles.code} hint="Ask the customer for the code shown on their order screen." />;
}

function PickupForm({ task, onDone }: { task: RiderTask; onDone: (done: Done) => void }) {
  const [otp, setOtp] = useState('');
  const [bagTag, setBagTag] = useState(defaultBagTag(task));
  const [count, setCount] = useState(pieces(task));
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addPhoto = async (source: 'camera' | 'library') => {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return Alert.alert('Camera access needed', 'Allow camera access in Settings to photograph garments.');
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true };
    const picked = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const base64 = picked.canceled ? null : picked.assets[0]?.base64;
    if (!base64) return;
    const image = photoDataUri(base64);
    if (!image) return Alert.alert('Photo not supported', 'Use a JPEG or PNG photo.');
    setUploading(true);
    try {
      // Photos are stored first; the pickup record then keeps only their addresses.
      const saved = await api<{ url: string; imageUrl: string; publicId?: string }>('/config/upload-image', { method: 'POST', body: { image, name: `pickup-${task.orderNumber ?? task._id}` } });
      setPhotos(current => [...current, { url: saved.url, imageUrl: saved.imageUrl || saved.url, publicId: saved.publicId }]);
    } catch (reason) {
      Alert.alert('Photo not uploaded', message(reason, 'Please try again.'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (otp.length !== 4) return setError('Enter the 4-digit pickup code from the customer.');
    if (!bagTag.trim()) return setError('Bag tag is required at pickup.');
    setSaving(true);
    setError(null);
    try {
      await api(`/orders/${task._id}/verify-pickup`, { method: 'POST', body: { otp, pickupOtp: otp, bagTagId: bagTag.trim(), verifiedGarmentCount: count, inspectionNotes: notes.trim(), inspectionPhotos: photos } });
      onDone({ title: 'Pickup verified', detail: `Order ${orderRef(task)} is sealed under ${bagTag.trim()}. Take it to the hub.` });
    } catch (reason) {
      haptic.warning();
      setError(message(reason, 'The pickup could not be verified.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Verify pickup">
      <CodeField value={otp} onChange={setOtp} label="Pickup code" />
      <Field label="Bag tag" value={bagTag} onChangeText={setBagTag} autoCapitalize="characters" autoCorrect={false} />
      <View style={styles.inlineBetween}>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong">Garments counted</AppText>
          <AppText variant="small">Booked: {pieces(task)}</AppText>
        </View>
        <Stepper label="garment count" quantity={count} onChange={next => setCount(Math.max(1, next))} />
      </View>
      <Field label="Inspection notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} placeholder="Stains, tears, missing buttons…" />
      <View style={{ gap: Spacing.sm }}>
        <AppText variant="small" color={Colors.slate[700]}>Inspection photos (optional)</AppText>
        <View style={styles.photos}>
          {photos.map((photo, index) => (
            <View key={photo.url} style={styles.photo}>
              <Image source={photo.url} style={{ flex: 1 }} contentFit="cover" transition={200} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`} onPress={() => setPhotos(current => current.filter(item => item.url !== photo.url))} hitSlop={8} style={styles.photoRemove}>
                <X size={12} color={Colors.white} />
              </Pressable>
            </View>
          ))}
          {uploading && <View style={[styles.photo, styles.photoBusy]}><ActivityIndicator color={Colors.brand} /></View>}
        </View>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <PressableScale accessibilityRole="button" disabled={uploading} onPress={() => void addPhoto('camera')} style={styles.photoButton}><Camera size={16} color={Colors.brand} /><AppText variant="bodyStrong" color={Colors.brand} style={{ fontSize: 13 }}>Take photo</AppText></PressableScale>
          <PressableScale accessibilityRole="button" disabled={uploading} onPress={() => void addPhoto('library')} style={styles.photoButton}><ImagePlus size={16} color={Colors.brand} /><AppText variant="bodyStrong" color={Colors.brand} style={{ fontSize: 13 }}>From photos</AppText></PressableScale>
        </View>
      </View>
      {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
      <Button label="Verify and seal laundry bag" loading={saving} disabled={uploading} onPress={submit} />
    </Card>
  );
}

function DeliveryForm({ task, onDone }: { task: RiderTask; onDone: (done: Done) => void }) {
  const config = usePublicConfig();
  const collect = codDue(task);
  const due = amountDue(task);
  const company = config.data?.companyPaymentConfig;
  const qrAvailable = !!(company?.officialQrImageUrl || company?.merchantUpiId);
  const [otp, setOtp] = useState('');
  const [method, setMethod] = useState<'CASH' | 'COMPANY_QR'>('CASH');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upiLink = company?.merchantUpiId
    ? `upi://pay?pa=${encodeURIComponent(company.merchantUpiId)}&pn=${encodeURIComponent(company.merchantName || 'IndoDhobi')}&am=${due.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${task.orderNumber ?? ''}`)}`
    : null;

  const submit = async () => {
    if (otp.length !== 4) return setError('Enter the 4-digit delivery code from the customer.');
    const utr = reference.replace(/\s/g, '');
    if (collect && method === 'COMPANY_QR' && utr.length < 8) return setError('Enter the UPI reference (UTR) from the customer’s payment, at least 8 characters.');
    setSaving(true);
    setError(null);
    try {
      await api(`/orders/${task._id}/verify-delivery`, { method: 'POST', body: { otp, deliveryOtp: otp, ...(collect ? { codCollectionMethod: method, ...(method === 'COMPANY_QR' ? { transactionReferenceId: utr } : {}) } : {}) } });
      onDone({
        title: 'Delivery verified',
        detail: !collect ? `Order ${orderRef(task)} is delivered.` : method === 'CASH' ? `Order ${orderRef(task)} is delivered. ${rupees(due)} cash is now in your hand for hub handover.` : `Order ${orderRef(task)} is delivered. The hub will confirm the UPI payment from its reference.`,
      });
    } catch (reason) {
      haptic.warning();
      setError(message(reason, 'The delivery could not be verified.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title={collect ? 'Verify delivery and collect payment' : 'Verify delivery'}>
      <CodeField value={otp} onChange={setOtp} label="Delivery code" />
      {collect ? (
        <>
          <View style={styles.due}>
            <AppText variant="small" color="#78350f">Payment to collect</AppText>
            <AppText style={styles.dueValue}>{rupees(due)}</AppText>
          </View>
          <Chips wrap value={method} onChange={setMethod} options={[{ value: 'CASH', label: 'Cash collected' }, ...(qrAvailable ? [{ value: 'COMPANY_QR' as const, label: 'Company UPI QR' }] : [])]} />
          {method === 'COMPANY_QR' && (
            <Reveal style={{ gap: Spacing.md, alignItems: 'center' }}>
              <View style={styles.qr}>
                {company?.officialQrImageUrl ? <Image source={company.officialQrImageUrl} style={{ width: 200, height: 200 }} contentFit="contain" /> : upiLink ? <QRCode value={upiLink} size={200} /> : null}
              </View>
              <AppText variant="bodyStrong" style={{ textAlign: 'center' }}>{company?.merchantName || 'IndoDhobi'}</AppText>
              {!!company?.merchantUpiId && <AppText variant="small" selectable>{company.merchantUpiId}</AppText>}
              <AppText variant="small" style={{ textAlign: 'center' }}>Ask the customer to scan and pay {rupees(due)}, then enter the reference from their payment screen.</AppText>
              <View style={{ alignSelf: 'stretch' }}>
                <Field label="UPI reference (UTR)" value={reference} onChangeText={text => setReference(text.replace(/\s/g, '').slice(0, 16))} autoCapitalize="characters" autoCorrect={false} keyboardType="number-pad" />
              </View>
            </Reveal>
          )}
        </>
      ) : (
        <AppText variant="small" color={Colors.teal[700]}>This order is already paid. Nothing to collect.</AppText>
      )}
      {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
      <Button label="Verify delivery and confirm handover" loading={saving} onPress={submit} />
    </Card>
  );
}

export default function RiderTaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const feed = useRiderTasks();
  const [accepting, setAccepting] = useState(false);
  const [done, setDone] = useState<Done>(null);
  const task = feed.data?.tasks.find(item => item._id === id);

  if (feed.isPending) return <Screen stack><SkeletonCards count={4} label="Loading task" /></Screen>;
  if (feed.error) return <Screen stack><ErrorState message={feed.error.message} onRetry={() => void feed.refetch()} /></Screen>;
  if (!task) return <Screen stack><ErrorState message="This task is no longer assigned to you." onRetry={() => void feed.refetch()} /></Screen>;

  const action = nextAction(task, user?._id);
  const address = task.pickupAddress;
  const phone = address?.contactPhone || task.customer?.phone;
  const addressLine = address ? `${address.flatAndBuilding}, ${address.streetAndLandmark}, ${address.city} ${address.pincode}` : '';
  const schedule = isPickupStage(task) ? task.pickupSchedule : task.deliverySchedule;
  const photos = (task.logistics?.inspectionPhotos ?? []).map(photo => (typeof photo === 'string' ? photo : photo?.url || photo?.imageUrl || '')).filter(Boolean);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['rider-tasks'] });

  const finish = (result: Done) => {
    haptic.success();
    setDone(result);
    void refresh();
  };

  const accept = async () => {
    setAccepting(true);
    try {
      await api(`/orders/${task._id}/accept-task`, { method: 'POST' });
      haptic.success();
      await refresh();
    } catch (reason) {
      Alert.alert('Task not accepted', message(reason, 'Please try again.'));
      void refresh();
    } finally {
      setAccepting(false);
    }
  };

  const openMaps = () => {
    const query = encodeURIComponent(addressLine);
    void Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?q=${query}` : `geo:0,0?q=${query}`).catch(() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`));
  };

  return (
    <Screen stack refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()}>
      <Stack.Screen options={{ title: `Order ${orderRef(task)}` }} />

      {done && (
        <Rise style={styles.done}>
          <SuccessBadge size={72} />
          <AppText variant="title" style={{ textAlign: 'center' }}>{done.title}</AppText>
          <AppText variant="small" style={{ textAlign: 'center' }}>{done.detail}</AppText>
        </Rise>
      )}

      <Rise style={{ gap: Spacing.sm }}>
        <View style={styles.inlineBetween}>
          <StatusBadge order={task} />
          {task.currentRiderLeg && task.currentRiderLeg !== 'COMPLETED' && <AppText variant="eyebrow" color={task.currentRiderLeg === 'DELIVERY' ? Colors.teal[700] : Colors.brand}>{task.currentRiderLeg === 'PICKUP' ? 'Pickup leg' : 'Delivery leg'}</AppText>}
        </View>
        <AppText variant="title">{task.customer?.name || 'Customer'}</AppText>
        {schedule && <AppText variant="small">{isPickupStage(task) ? 'Pickup' : 'Delivery'}: {dateLabel(schedule.date)}, {schedule.timeSlot}{task.isExpress ? '  ·  Express' : ''}</AppText>}
      </Rise>

      <Rise index={1}>
        <Card>
          <View style={styles.inline}>
            <MapPin size={18} color={Colors.brand} />
            <AppText variant="body" style={{ flex: 1 }} selectable>{addressLine || 'Address not recorded'}</AppText>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            {!!phone && (
              <PressableScale accessibilityRole="button" accessibilityLabel={`Call ${task.customer?.name ?? 'customer'}`} onPress={() => void Linking.openURL(`tel:${phone}`)} style={[styles.contact, { backgroundColor: Colors.teal[600] }]}>
                <Phone size={16} color={Colors.white} /><AppText variant="bodyStrong" color={Colors.white}>Call {phone}</AppText>
              </PressableScale>
            )}
            {!!addressLine && (
              <PressableScale accessibilityRole="button" accessibilityLabel="Open the address in Maps" onPress={openMaps} style={[styles.contact, styles.contactAlt]}>
                <Navigation size={16} color={Colors.brand} /><AppText variant="bodyStrong" color={Colors.brand}>Directions</AppText>
              </PressableScale>
            )}
          </View>
        </Card>
      </Rise>

      {!done && (
        <Rise index={2}>
          {action.kind === 'accept' ? (
            <Card title={action.leg === 'pickup' ? 'Pickup task' : 'Delivery task'}>
              <AppText variant="small">{action.leg === 'pickup' ? 'Accept this pickup to take it on. You will then verify it at the customer’s door.' : 'Accept this delivery to take the order out. You will verify it at the customer’s door.'}</AppText>
              <Button label={action.label} loading={accepting} onPress={accept} />
            </Card>
          ) : action.kind === 'verify-pickup' ? (
            <PickupForm task={task} onDone={finish} />
          ) : action.kind === 'verify-delivery' ? (
            <DeliveryForm task={task} onDone={finish} />
          ) : (
            <Card><AppText variant="body" color={Colors.slate[600]}>{action.note}</AppText></Card>
          )}
        </Rise>
      )}

      <Rise index={3}>
        <Card title="Progress">
          <ProgressBar order={task} />
        </Card>
      </Rise>

      <Rise index={4}>
        <Card title={`Garments · ${pieces(task)}${task.logistics?.verifiedGarmentCount ? ` (verified ${task.logistics.verifiedGarmentCount})` : ''}`}>
          {task.items.map((item, index) => (
            <View key={index} style={{ gap: 1 }}>
              <AppText variant="bodyStrong">{item.quantity} × {item.customDescription || item.garmentName || 'Garment'}</AppText>
              <AppText variant="small">{[orderServiceLabel(item), orderFinishLabel(item)].filter(Boolean).join(' · ')}{item.isCustomItem ? ' · custom item, confirm the rate at the door' : ''}</AppText>
            </View>
          ))}
          {!!(task.preferences?.detergentTypeLabel || task.preferences?.packagingTypeLabel) && <AppText variant="small">{[task.preferences?.detergentTypeLabel, task.preferences?.packagingTypeLabel].filter(Boolean).join('  ·  ')}</AppText>}
          {!!task.preferences?.specialInstructions && <View style={styles.note}><AppText variant="small" color="#78350f">Customer instructions: {task.preferences.specialInstructions}</AppText></View>}
        </Card>
      </Rise>

      <Rise index={5}>
        <Card title="Payment">
          <Row label="Order total" value={rupees(task.pricingBreakdown?.grandTotal ?? 0)} />
          <Row strong label={task.payment?.status === 'PAID' ? 'Paid' : codDue(task) ? 'Collect at delivery' : 'Payment pending'} value={task.payment?.status === 'PAID' ? (task.payment?.method === 'COD' ? (task.payment?.codCollectionMethod === 'CASH' ? 'Cash' : 'UPI QR') : 'Online') : rupees(amountDue(task))} />
        </Card>
      </Rise>

      <Rise index={6}>
        <Card title="Handling">
          <View style={styles.inline}>
            <Tag size={15} color={Colors.teal[700]} />
            <AppText variant="bodyStrong" selectable>{task.logistics?.bagTagId || 'No bag tag yet'}</AppText>
          </View>
          <AppText variant="small">Pickup rider: {task.logistics?.pickupRider?.name || 'Unassigned'}</AppText>
          <AppText variant="small">Delivery rider: {task.logistics?.deliveryRider?.name || 'Unassigned'}</AppText>
          {!!task.logistics?.inspectionNotes && <View style={styles.note}><AppText variant="small" color="#78350f">Inspection notes: {task.logistics.inspectionNotes}</AppText></View>}
          {photos.length > 0 && (
            <View style={styles.photos}>
              {photos.map((uri, index) => (
                <Pressable key={index} accessibilityRole="imagebutton" accessibilityLabel={`Open inspection photo ${index + 1}`} onPress={() => void Linking.openURL(uri)} style={styles.photo}>
                  <Image source={uri} style={{ flex: 1 }} contentFit="cover" transition={200} />
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  inlineBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  code: { fontFamily: Fonts.bold, fontSize: 24, letterSpacing: 10, textAlign: 'center' },
  contact: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 46, borderRadius: Radius.lg, paddingHorizontal: Spacing.sm },
  contactAlt: { backgroundColor: Colors.primary[50], borderWidth: 1, borderColor: Colors.primary[200] },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  photo: { width: 84, height: 84, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.slate[100] },
  photoBusy: { alignItems: 'center', justifyContent: 'center' },
  photoRemove: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(15,23,42,0.7)', alignItems: 'center', justifyContent: 'center' },
  photoButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: Radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.primary[300], backgroundColor: Colors.primary[50] },
  due: { alignItems: 'center', gap: 2, backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  dueValue: { fontFamily: Fonts.display, fontSize: 28, lineHeight: 34, color: '#78350f' },
  qr: { padding: Spacing.md, backgroundColor: Colors.white, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  note: { backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  done: { alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.xl, borderWidth: 1, borderColor: Colors.border },
});
