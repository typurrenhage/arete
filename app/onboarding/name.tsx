import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      update({ profileImageURL: result.assets[0].uri });
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={1} />
      <Text style={styles.title}>What&apos;s your name?</Text>
      <View style={styles.avatarRow}>
        <Pressable onPress={pickPhoto} style={styles.avatarPressable}>
          {state.profileImageURL ? (
            <Image source={{ uri: state.profileImageURL }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.cameraIcon}>📷</Text>
            </View>
          )}
        </Pressable>
      </View>
      <Text style={styles.micro}>
        {state.profileImageURL ? 'Tap to change photo' : 'Tap to add a photo'} — people are 4x more likely to connect when they can see who they&apos;re talking to.
      </Text>
      <TextInput
        value={state.name}
        onChangeText={(t) => update({ name: t.slice(0, ProfileConfig.maxNameLength) })}
        placeholder="First name"
        placeholderTextColor={Colors.textSecondary}
        style={styles.input}
      />
      <View style={styles.spacer} />
      <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/tags')} disabled={!isValid} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.md },
  avatarRow: { alignItems: 'center', marginVertical: Spacing.md },
  avatarPressable: { borderRadius: 50 },
  avatarPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  avatarImage: { width: 100, height: 100, borderRadius: 50 },
  cameraIcon: { fontSize: 32 },
  micro: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'center' },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    marginTop: Spacing.md,
  },
  spacer: { flex: 1 },
});
