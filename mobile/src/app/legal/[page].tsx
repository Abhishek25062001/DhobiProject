import { Stack, useLocalSearchParams } from 'expo-router';
import { FileText, Shield } from 'lucide-react-native';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { TextBlocks } from '@/components/content-sections';
import { Rise } from '@/components/motion';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { usePageCopy, usePublicConfig } from '@/hooks/queries';
import { LEGAL_PAGES, type LegalBlock } from '@/lib/legal';

// Privacy Policy and Terms of Service. The layout follows the website; every word comes from the admin-managed copy.
export default function LegalScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const key = page === 'terms' ? 'terms' : 'privacy';
  const copy = usePageCopy(key);
  const config = usePublicConfig();
  const title = key === 'terms' ? 'Terms of Service' : 'Privacy Policy';
  const blocks = LEGAL_PAGES[key];
  // Section numbers, counted over the headings in order.
  const numbers = blocks.map((block, index) => blocks.slice(0, index + 1).filter(item => item.kind === 'heading').length);

  const runs = (block: LegalBlock) =>
    block.runs.map((run, index) => {
      const value = copy.t(run.key);
      if (!value) return null;
      const address = run.link ? (config.data?.[run.link] as string | undefined) : undefined;
      return (
        // Plain text runs take the size and colour of the block they sit in.
        <Text
          key={index}
          onPress={address ? () => void Linking.openURL(`mailto:${address}`) : undefined}
          accessibilityRole={address ? 'link' : undefined}
          style={[run.bold && styles.bold, run.italic && { fontStyle: 'italic' }, !!address && styles.link]}>
          {value}{index < block.runs.length - 1 && !/\s$/.test(value) ? ' ' : ''}
        </Text>
      );
    });

  return (
    <Screen stack>
      <Stack.Screen options={{ title }} />
      {copy.isPending ? (
        <SkeletonCards count={4} label={`Loading ${title}`} />
      ) : copy.error ? (
        <ErrorState message={copy.error.message} onRetry={() => void copy.refetch()} />
      ) : (
        <>
          <Rise style={styles.card}>
            <View style={styles.icon}>{key === 'terms' ? <FileText size={24} color={Colors.brand} /> : <Shield size={24} color={Colors.brand} />}</View>
            {blocks.map((block, index) => {
              const content = runs(block);
              if (content.every(item => item === null)) return null;
              if (block.kind === 'title') return <AppText key={index} variant="title" accessibilityRole="header">{content}</AppText>;
              if (block.kind === 'heading') {
                return (
                  <View key={index} style={styles.heading}>
                    <View style={styles.number}><AppText style={styles.numberText}>{numbers[index]}</AppText></View>
                    <AppText variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{content}</AppText>
                  </View>
                );
              }
              if (block.kind === 'bullet') {
                return (
                  <View key={index} style={styles.bullet}>
                    <View style={styles.dot} />
                    <AppText color={Colors.slate[600]} style={{ flex: 1 }}>{content}</AppText>
                  </View>
                );
              }
              return <AppText key={index} color={index === 0 ? Colors.brand : Colors.slate[block.kind === 'line' ? 700 : 600]} variant={index === 0 ? 'eyebrow' : 'body'}>{content}</AppText>;
            })}
          </Rise>
          <TextBlocks content={copy.section('blocks')} text={copy.text} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  icon: { width: 48, height: 48, borderRadius: Radius.lg, backgroundColor: Colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.md },
  number: { width: 24, height: 24, borderRadius: Radius.sm, backgroundColor: Colors.slate[100], alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16, color: Colors.slate[800] },
  bullet: { flexDirection: 'row', gap: Spacing.sm, paddingLeft: Spacing.xs },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.slate[400], marginTop: 9 },
  bold: { fontFamily: Fonts.bold, color: Colors.slate[900] },
  link: { fontFamily: Fonts.bold, color: Colors.brand },
});
