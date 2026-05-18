import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';

const PROOF = [
  'Joined by founders, writers, and builders',
  'Quality conversations, not endless scrolling',
  'Your people are already here',
];

export default function Welcome() {
  const router = useRouter();
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % PROOF.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top} />
      <Text style={styles.headline}>Find your people.</Text>
      <Text style={styles.sub}>Real conversations. Shared obsessions. No noise.</Text>
      <Text style={styles.proof}>{PROOF[idx]}</Text>
      <View style={styles.spacer} />
      <View style={styles.bullets}>
        <Bullet icon="★" text="Match on what actually matters — your interests and goals" />
        <Bullet icon="◆" text="3 curated matches per week. Quality over quantity." />
        <Bullet icon="●" text="Built to get you to real conversations, not endless scrolling" />
      </View>
      <View style={styles.spacer} />
      <PrimaryButton title="Let's build your profile" onPress={() => router.push('/onboarding/name')} />
    </SafeAreaView>
  );
}

function Bullet({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  top: { flex: 0.5 },
  headline: { ...Type.headline(36), color: Colors.textPrimary, textAlign: 'center' },
  sub: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.xs },
  proof: { ...Type.micro(), color: Colors.accent, textAlign: 'center', marginTop: Spacing.sm },
  spacer: { flex: 1 },
  bullets: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { color: Colors.accent, width: 20, ...Type.body(15) },
  bulletText: { color: Colors.textPrimary, ...Type.body(15), flex: 1 },
});
