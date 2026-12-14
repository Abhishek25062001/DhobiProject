import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { ArrowRight, Bell, Check, Clock3, CreditCard, MapPin, Quote, Star, Truck, X } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ActiveOrderTracker } from '@/components/active-order';
import { AppText } from '@/components/app-text';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/button';
import { ContentIcon } from '@/components/content-icon';
import { CompareSlider, SectionHeading, TextBlocks } from '@/components/content-sections';
import { HomeBasket } from '@/components/home-basket';
import { ManagedImage } from '@/components/managed-image';
import { PressableScale, Rise, Skeleton } from '@/components/motion';
import { ErrorState, Screen } from '@/components/screen';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useGarments, useNotifications, usePage, usePageCopy, usePublicConfig, useServiceAreas } from '@/hooks/queries';
import { mediaUrl, rupees, visibleSorted } from '@/lib/content';
import { serviceFromPrice, visibleContentItems } from '@/lib/shared';
import type { PageSection } from '@/lib/types';

// Website links used in managed content, mapped to their place in the app.
function appRoute(href: unknown): Href {
  const path = typeof href === 'string' ? href.split(/[?#]/)[0] : '';
  if (path === '/book') return '/book';
  if (path === '/pricing') return '/pricing';
  if (path === '/operational-areas' || path === '/service-areas') return '/areas';
  if (path === '/my-orders') return '/orders';
  if (path === '/privacy' || path === '/privacy-policy') return '/legal/privacy';
  if (path === '/terms' || path === '/terms-of-service') return '/legal/terms';
  return '/book';
}

function HomeSkeleton() {
  return (
    <View style={{ gap: Spacing.lg }} accessibilityRole="progressbar" accessibilityLabel="Preparing your fresh load">
      <Skeleton width="40%" height={12} />
      <Skeleton width="90%" height={36} />
      <Skeleton width="70%" height={36} />
      <Skeleton height={300} radius={Radius.xl} />
      <Skeleton height={50} radius={Radius.lg} />
      <View style={{ flexDirection: 'row', gap: Spacing.md }}>
        <Skeleton width="48%" height={110} radius={Radius.lg} />
        <Skeleton width="48%" height={110} radius={Radius.lg} />
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { status } = useAuth();
  const home = usePage('home');
  const copy = usePageCopy('home');
  const global = usePage('global');
  const config = usePublicConfig();
  const garments = useGarments();
  const areas = useServiceAreas();
  const notifications = useNotifications();
  const queries = [home, global, config, garments, areas];
  const refetchAll = () => queries.forEach(query => void query.refetch());
  const text = copy.text;
  const branding = global.data?.sections.find(item => item.key === 'branding')?.content;
  const failed = home.error ?? config.error;
  // Sections appear in the order and visibility the admin set on the website.
  const sections = (home.data?.sections ?? []).filter(section => section.type !== 'copy' && section.isVisible !== false).slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const unread = notifications.data?.unread ?? 0;
  const paymentConfig = config.data?.companyPaymentConfig;
  const cashAvailable = !(paymentConfig?.allowCashOnDelivery === false && paymentConfig?.allowCompanyQrOnDelivery === false);

  const renderSection = (section: PageSection, index: number) => {
    const content = section.content ?? {};
    if (section.key === 'hero') {
      return (
        <View key={section.key} style={{ gap: Spacing.lg }}>
          <Rise style={{ gap: Spacing.sm }}>
            <AppText variant="eyebrow">{text(content.eyebrow)}</AppText>
            <AppText variant="display" accessibilityRole="header">
              {text(content.plain)}{'\n'}<AppText variant="display" color={Colors.brand}>{text(content.accent)}</AppText>
            </AppText>
          </Rise>
          <Rise index={1}>
            <CompareSlider before={content.beforeImage} after={content.afterImage} beforeLabel={text(content.beforeLabel)} afterLabel={text(content.afterLabel)} help={text(content.compareLabel)} />
          </Rise>
          {(!!content.notePlain || !!content.noteAccent) && (
            <Rise index={2}>
              <AppText variant="heading" style={{ textAlign: 'center' }}>{text(content.notePlain)} <AppText variant="heading" color={Colors.brand}>{text(content.noteAccent)}</AppText></AppText>
            </Rise>
          )}
          <Rise index={2} style={{ gap: Spacing.md }}>
            <Button label={text(content.actionLabel) || 'Schedule Pickup'} onPress={() => router.navigate(appRoute(content.actionHref))} />
            <View style={styles.trust}>
              {!!content.pickupText && <View style={styles.trustItem}><Truck size={14} color={Colors.slate[600]} /><AppText variant="small" color={Colors.slate[700]}>{text(content.pickupText)}</AppText></View>}
              {!!content.turnaroundHours && <View style={styles.trustItem}><Clock3 size={14} color={Colors.slate[600]} /><AppText variant="small" color={Colors.slate[700]}>{content.turnaroundHours} hours</AppText></View>}
              <View style={styles.trustItem}><CreditCard size={14} color={Colors.slate[600]} /><AppText variant="small" color={Colors.slate[700]}>{cashAvailable ? text(content.paymentText) : 'UPI'}</AppText></View>
            </View>
            {!!content.coverageLabel && (
              <Pressable accessibilityRole="link" onPress={() => router.push('/areas')} hitSlop={8} style={styles.link}>
                <MapPin size={14} color={Colors.brand} />
                <AppText variant="bodyStrong" color={Colors.brand}>{text(content.coverageLabel)}</AppText>
                <ArrowRight size={14} color={Colors.brand} />
              </Pressable>
            )}
          </Rise>
          <HomeBasket copy={copy.t} />
          <View style={styles.benefits}>
            {visibleContentItems(content.benefits).map((benefit: any, row: number) => (
              <Rise key={benefit.id ?? row} index={row + 3} style={styles.benefit}>
                <View style={styles.benefitIcon}><ContentIcon name={benefit.icon} /></View>
                <AppText variant="heading" style={{ fontSize: 14, lineHeight: 18 }}>{text(benefit.title).replace(/\n/g, ' ')}</AppText>
                <AppText variant="small">{text(benefit.subtitle)}</AppText>
              </Rise>
            ))}
          </View>
        </View>
      );
    }
    if (section.key === 'journey') {
      const stages: any[] = visibleContentItems(content.stages);
      return (
        <View key={section.key} style={{ gap: Spacing.md }}>
          <SectionHeading content={content} text={text} />
          {stages.map((stage, row) => (
            <Rise key={stage.id ?? row} index={row} style={styles.stage}>
              <View style={styles.stageNumber}><AppText style={styles.stageNumberText}>{row + 1}</AppText></View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="heading">{text(stage.title)}</AppText>
                <AppText variant="small">{text(stage.description)}</AppText>
              </View>
              {!!mediaUrl(stage.image) && <ManagedImage image={stage.image} size={90} height={60} style={{ borderRadius: Radius.md, backgroundColor: 'transparent' }} />}
            </Rise>
          ))}
        </View>
      );
    }
    if (section.key === 'services') {
      return (
        <View key={section.key} style={{ gap: Spacing.md }}>
          <SectionHeading content={content} text={text} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={212} style={styles.bleed} contentContainerStyle={styles.bleedContent}>
            {visibleContentItems(content.items).map((item: any, row: number) => {
              const price: number | null = garments.data && config.data ? serviceFromPrice(garments.data, config.data, item.service, item.ironing) : null;
              return (
                <Rise key={item.id ?? row} index={row}>
                  <PressableScale accessibilityRole="button" accessibilityLabel={`${text(item.title)}. ${text(content.actionLabel) || 'Book'}`} onPress={() => router.navigate('/book')} style={styles.serviceCard}>
                    <ManagedImage image={item.image} size={200} height={130} />
                    {!!item.badge && <View style={styles.serviceBadge}><AppText style={styles.serviceBadgeText}>{text(item.badge)}</AppText></View>}
                    <View style={{ padding: Spacing.md, gap: Spacing.xs }}>
                      <AppText variant="heading">{text(item.title)}</AppText>
                      <AppText variant="small" numberOfLines={2}>{text(item.description)}</AppText>
                      <AppText variant="bodyStrong" color={Colors.brand}>
                        {price === null ? text(content.unavailableText) : `${text(content.pricePrefix)} ${rupees(price)} ${text(content.priceUnit)}`}
                      </AppText>
                      <View style={styles.link}><AppText variant="bodyStrong" color={Colors.slate[900]}>{text(content.actionLabel) || 'Book'}</AppText><ArrowRight size={14} color={Colors.slate[900]} /></View>
                    </View>
                  </PressableScale>
                </Rise>
              );
            })}
          </ScrollView>
          <Button label="See the full rate card" variant="secondary" onPress={() => router.push('/pricing')} />
        </View>
      );
    }
    if (section.key === 'comparison') {
      const items: any[] = visibleContentItems(content.items);
      return (
        <View key={section.key} style={{ gap: Spacing.md }}>
          <SectionHeading content={content} text={text} />
          <View style={styles.table}>
            <View style={[styles.tableRow, { backgroundColor: Colors.slate[50] }]}>
              <AppText variant="small" style={styles.tableFeature}>{text(content.firstColumn)}</AppText>
              <AppText variant="small" color={Colors.brand} style={styles.tableCell}>{text(content.ownColumn)}</AppText>
              <AppText variant="small" style={styles.tableCell}>{text(content.otherColumn)}</AppText>
            </View>
            {items.map((item, row) => (
              <Rise key={item.id ?? row} index={row} style={[styles.tableRow, styles.tableDivider]}>
                <View style={[styles.tableFeature, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <ContentIcon name={item.icon} size={16} />
                  <AppText variant="bodyStrong" style={{ fontSize: 13, lineHeight: 17, flex: 1 }}>{text(item.feature)}</AppText>
                </View>
                <View style={[styles.tableCell, { gap: 4 }]}>
                  <Check size={15} color={Colors.teal[600]} strokeWidth={3} />
                  <AppText variant="small" color={Colors.slate[800]} style={{ fontSize: 12, lineHeight: 16 }}>{text(item.own)}</AppText>
                </View>
                <View style={[styles.tableCell, { gap: 4 }]}>
                  <X size={15} color={Colors.slate[400]} strokeWidth={3} />
                  <AppText variant="small" style={{ fontSize: 12, lineHeight: 16 }}>{text(item.other)}</AppText>
                </View>
              </Rise>
            ))}
          </View>
          {!!content.caption && <AppText variant="small" style={{ textAlign: 'center' }}>{text(content.caption)}</AppText>}
          {!!content.actionLabel && <Button label={text(content.actionLabel)} onPress={() => router.navigate(appRoute(content.actionHref))} />}
        </View>
      );
    }
    if (section.key === 'testimonials') {
      const reviews: any[] = visibleContentItems(content.items);
      return (
        <View key={section.key} style={{ gap: Spacing.md }}>
          <SectionHeading content={content} text={text} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={292} style={styles.bleed} contentContainerStyle={styles.bleedContent}>
            {reviews.map((review, row) => (
              <Rise key={review.id ?? row} index={row} style={styles.review}>
                <View style={styles.reviewTop}>
                  <View style={{ flexDirection: 'row', gap: 2 }} accessibilityRole="image" accessibilityLabel={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: Math.round(review.rating ?? 0) }, (_, star) => <Star key={star} size={15} color="#f59e0b" fill="#f59e0b" />)}
                  </View>
                  <Quote size={22} color={Colors.primary[200]} fill={Colors.primary[200]} />
                </View>
                <AppText color={Colors.slate[700]} style={{ flex: 1 }}>{text(review.comment)}</AppText>
                <View style={styles.reviewer}>
                  {mediaUrl(review.avatar) ? (
                    <Image source={mediaUrl(review.avatar)} style={styles.avatar} contentFit="cover" transition={200} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarInitials]}><AppText variant="bodyStrong" color={Colors.brand}>{String(review.name ?? '').split(' ').map((part: string) => part[0]).join('').slice(0, 2)}</AppText></View>
                  )}
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyStrong">{text(review.name)}</AppText>
                    <AppText variant="small">{text(review.role)}</AppText>
                  </View>
                </View>
              </Rise>
            ))}
          </ScrollView>
        </View>
      );
    }
    if (section.key === 'areas') {
      if (!areas.data?.length) return null;
      return (
        <View key={section.key} style={{ gap: Spacing.md }}>
          <SectionHeading content={content} text={text} fallback={{ eyebrow: 'Service areas', plain: 'Where we', accent: 'pick up' }} />
          {visibleSorted(areas.data as any[]).map((area: any, row: number) => (
            <Rise key={area._id} index={row}>
              <PressableScale accessibilityRole="button" onPress={() => router.push('/areas')} style={styles.areaCard}>
                <View style={styles.areaPin}><MapPin size={18} color={Colors.teal[700]} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  {!!(area.homeBadge || area.badge) && <AppText variant="eyebrow" color={Colors.teal[700]}>{area.homeBadge || area.badge}</AppText>}
                  <AppText variant="heading">{area.shortName || area.name}</AppText>
                  <AppText variant="small">{[area.pincodeRange, area.turnaround].filter(Boolean).join('  ·  ')}</AppText>
                </View>
                <ArrowRight size={16} color={Colors.slate[400]} />
              </PressableScale>
            </Rise>
          ))}
          <Button label={text(content.actionLabel) || 'Check your pincode'} variant="secondary" onPress={() => router.push('/areas')} />
        </View>
      );
    }
    if (section.type === 'textBlocks') return <TextBlocks key={section.key} content={content} text={text} />;
    return <View key={`${section.key}-${index}`} />;
  };

  return (
    <Screen refreshing={queries.some(query => query.isRefetching)} onRefresh={refetchAll}>
      <View style={styles.topBar}>
        <BrandLogo name={branding?.name} accent={branding?.accent} />
        {status === 'signedIn' && (
          <PressableScale accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} style={styles.bell}>
            <Bell size={20} color={Colors.slate[700]} />
            {unread > 0 && <View style={styles.bellBadge}><AppText style={styles.bellBadgeText}>{unread > 9 ? '9+' : unread}</AppText></View>}
          </PressableScale>
        )}
      </View>

      <ActiveOrderTracker />

      {home.isPending || config.isPending ? <HomeSkeleton /> : failed ? <ErrorState message={failed.message} onRetry={refetchAll} /> : sections.map(renderSection)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  bellBadge: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.background },
  bellBadgeText: { fontFamily: Fonts.bold, fontSize: 9, lineHeight: 12, color: Colors.white },
  trust: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.md },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'center' },
  benefits: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  benefit: { flexBasis: '47%', flexGrow: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.xs, borderWidth: 1, borderColor: Colors.border },
  benefitIcon: { width: 40, height: 40, borderRadius: Radius.md, backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  stageNumber: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.brand, alignItems: 'center', justifyContent: 'center' },
  stageNumberText: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 18, color: Colors.white },
  bleed: { marginHorizontal: -Spacing.lg },
  bleedContent: { paddingHorizontal: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.sm },
  serviceCard: { width: 200, backgroundColor: Colors.surface, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  serviceBadge: { position: 'absolute', top: Spacing.sm, left: Spacing.sm, backgroundColor: Colors.brand, borderRadius: Radius.pill, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  serviceBadgeText: { fontFamily: Fonts.bold, fontSize: 10, lineHeight: 14, color: Colors.white },
  table: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', alignItems: 'flex-start', padding: Spacing.md, gap: Spacing.sm },
  tableDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  tableFeature: { flex: 1.1 },
  tableCell: { flex: 1 },
  review: { width: 280, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  avatarInitials: { backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  areaCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, ...Shadow.card },
  areaPin: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.teal[50], alignItems: 'center', justifyContent: 'center' },
});
