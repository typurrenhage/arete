import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Name() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const isValid = state.name.trim().length >= 2;
  const photos = state.profileImageURLs;
  const canAddMore = photos.length < ProfileConfig.maxPhotos;

  const addPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 5],
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      update({ profileImageURLs: [...photos, result.assets[0].uri] });
    }
  };

  const removePhoto = (idx: number) => {
    update({ profileImageURLs: photos.filter((_, i) => i !== idx) });
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={1} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.title}>What&apos;s your name?</Text>

        <View style={styles.photoSection}>
          <Text style={styles.sectionLabel}>Photos ({photos.length}/{ProfileConfig.maxPhotos})</Text>
          <View style={styles.grid}>
            {photos.map((uri, i) => (
              <View key={`${uri}-${i}`} style={styles.slot}>
                <Image source={{ uri }} style={styles.slotImage} />
                <Pressable onPress={() => removePhoto(i)} style={styles.removeBadge} hitSlop={6}>
                  <Text style={styles.removeBadgeText}>×</Text>
                </Pressable>
              </View>
            ))}
            {canAddMore && (
              <Pressable onPress={addPhoto} style={[styles.slot, styles.slotEmpty]}>
                <Text style={styles.addIcon}>+</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.micro}>
            Tap a slot to add a photo. Long-press the × to remove. People are 4x more likely to connect when they can see you.
          </Text>
        </View>

        <TextInput
          value={state.name}
          onChangeText={(t) => update({ name: t.slice(0, ProfileConfig.maxNameLength) })}
          placeholder="First name"
          placeholderTextColor={Colors.textSecondary}
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={Keyboard.dismiss}
        />
      </ScrollView>

      <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/tags')} disabled={!isValid} />
    </SafeAreaView>
  );
}

const SLOT_GAP = 8;
// 4 columns, centered in the screen-padded area
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  scroll: { paddingBottom: Spacing.lg },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.md },
  photoSection: { marginTop: Spacing.md, gap: Spacing.xs },
  sectionLabel: { ...Type.label(), color: Colors.textSecondary },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SLOT_GAP,
  },
  slot: {
    width: `${(100 - 3 * 2) / 4}%`, // ~23.5% so 4 fit per row with gaps
    aspectRatio: 4 / 5,
    borderRadius: Radius.input,
    overflow: 'hidden',
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  slotEmpty: {
    borderWidth: 1,
    borderColor: Colors.surface2,
    borderStyle: 'dashed',
  },
  addIcon: { color: Colors.accent, fontSize: 28, fontWeight: '300' },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBadgeText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', lineHeight: 18 },
  micro: { ...Type.micro(), color: Colors.textSecondary, marginTop: 4 },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    marginTop: Spacing.md,
  },
});
