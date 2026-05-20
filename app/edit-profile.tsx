import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowWrap } from '@/src/components/FlowWrap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import {
  ALL_INTENT_CATEGORIES,
  IntentCategoryIcons,
  IntentCategoryLabels,
  type IntentCategory,
  type User,
} from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { uploadPhotos } from '@/src/services/photoUpload';

const SUGGESTIONS = [
  'Mindset', 'Philosophy', 'AI', 'Startups', 'Fitness', 'Writing',
  'Investing', 'Meditation', 'Design', 'Marketing', 'Psychology',
  'Productivity', 'Web3', 'Leadership', 'Creativity', 'Reading',
  'Running', 'Coffee', 'Travel', 'Music', 'Engineering', 'Sales',
  'Strategy', 'Data', 'Climate', 'Health', 'Fintech', 'Devtools',
  'Stoicism', 'Self-Improvement', 'Climbing', 'Yoga', 'Sports',
  'Photography', 'Cooking',
];

export default function EditProfile() {
  const router = useRouter();
  const { auth, currentUser, setCurrentUser, refreshAllUsers, authUserID } = useServices();

  const initial = currentUser!;
  const [photos, setPhotos] = useState<string[]>(initial.profileImageURLs);
  const [name, setName] = useState(initial.name);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagInput, setTagInput] = useState('');
  const [intentCategory, setIntentCategory] = useState<IntentCategory>(initial.intentCategory);
  const [intent, setIntent] = useState(initial.intent);
  const [bio, setBio] = useState(initial.bio);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid =
    name.trim().length >= 2 &&
    tags.length >= ProfileConfig.minTags &&
    bio.trim().length >= ProfileConfig.minBioLength;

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
      setPhotos([...photos, result.assets[0].uri]);
    }
  };

  const removePhoto = (idx: number) => setPhotos(photos.filter((_, i) => i !== idx));

  const addTag = (raw: string) => {
    const t = raw.trim();
    if (!t || tags.includes(t) || tags.length >= ProfileConfig.maxTags) return;
    setTags([...tags, t]);
    setTagInput('');
  };
  const removeTag = (t: string) => setTags(tags.filter((x) => x !== t));

  const save = async () => {
    if (!authUserID) {
      setError('Not signed in.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const uploadedURLs = await uploadPhotos(photos, authUserID);
      const updated: User = {
        ...initial,
        name: name.trim(),
        bio: bio.trim(),
        tags,
        intent: intent.trim(),
        intentCategory,
        profileImageURLs: uploadedURLs,
      };
      await auth.updateCurrentUser(updated);
      setCurrentUser(updated);
      await refreshAllUsers();
      router.back();
    } catch (e: any) {
      setError(e?.message ?? 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}><Text style={styles.headerBtn}>Cancel</Text></Pressable>
          <Text style={styles.headerTitle}>Edit profile</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Text style={styles.section}>Photos ({photos.length}/{ProfileConfig.maxPhotos})</Text>
          <View style={styles.grid}>
            {photos.map((uri, i) => (
              <View key={`${uri}-${i}`} style={styles.slot}>
                <Image source={{ uri }} style={styles.slotImage} />
                <Pressable onPress={() => removePhoto(i)} style={styles.removeBadge} hitSlop={6}>
                  <Text style={styles.removeBadgeText}>×</Text>
                </Pressable>
              </View>
            ))}
            {photos.length < ProfileConfig.maxPhotos && (
              <Pressable onPress={addPhoto} style={[styles.slot, styles.slotEmpty]}>
                <Text style={styles.addIcon}>+</Text>
              </Pressable>
            )}
          </View>

          <Text style={styles.section}>Name</Text>
          <TextInput
            value={name}
            onChangeText={(t) => setName(t.slice(0, ProfileConfig.maxNameLength))}
            placeholder="First name"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
          />

          <Text style={styles.section}>Tags ({tags.length}/{ProfileConfig.maxTags})</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={tagInput}
              onChangeText={setTagInput}
              onSubmitEditing={() => addTag(tagInput)}
              placeholder="Add a tag"
              placeholderTextColor={Colors.textSecondary}
              style={styles.tagInput}
              returnKeyType="done"
            />
            <Pressable onPress={() => addTag(tagInput)}>
              <Text style={styles.addBtn}>Add</Text>
            </Pressable>
          </View>
          <FlowWrap>
            {tags.map((t) => <TagChip key={t} tag={t} onRemove={() => removeTag(t)} />)}
          </FlowWrap>
          <Text style={styles.micro}>Popular</Text>
          <FlowWrap>
            {SUGGESTIONS.filter((s) => !tags.includes(s)).map((s) => (
              <Pressable key={s} onPress={() => addTag(s)}><TagChip tag={s} /></Pressable>
            ))}
          </FlowWrap>

          <Text style={styles.section}>What are you here for?</Text>
          {ALL_INTENT_CATEGORIES.map((cat) => {
            const sel = intentCategory === cat;
            return (
              <Pressable key={cat} onPress={() => setIntentCategory(cat)} style={[styles.card, sel && styles.cardSelected]}>
                <Text style={styles.icon}>{IntentCategoryIcons[cat]}</Text>
                <Text style={[styles.cardLabel, sel && { color: '#FFFFFF' }]}>{IntentCategoryLabels[cat]}</Text>
                {sel && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })}

          <Text style={styles.section}>Anything specific? (optional)</Text>
          <TextInput
            value={intent}
            onChangeText={(t) => setIntent(t.slice(0, ProfileConfig.maxIntentLength))}
            placeholder="e.g., a technical cofounder for my health app…"
            placeholderTextColor={Colors.textSecondary}
            style={[styles.input, { minHeight: 80 }]}
            multiline
            textAlignVertical="top"
          />

          <Text style={styles.section}>Bio</Text>
          <TextInput
            value={bio}
            onChangeText={(t) => setBio(t.slice(0, ProfileConfig.maxBioLength))}
            placeholder="Who are you and what are you working on?"
            placeholderTextColor={Colors.textSecondary}
            style={[styles.input, { minHeight: 160 }]}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.micro}>
            {bio.trim().length < ProfileConfig.minBioLength
              ? `${ProfileConfig.minBioLength - bio.trim().length} more characters needed`
              : `${ProfileConfig.maxBioLength - bio.length} characters left`}
          </Text>

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={{ height: Spacing.lg }} />
          {saving ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <PrimaryButton title="Save changes" onPress={save} disabled={!isValid} />
          )}
        </ScrollView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const SLOT_GAP = 8;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: Spacing.sm, justifyContent: 'space-between' },
  headerBtn: { ...Type.label(), color: Colors.accent, width: 60 },
  headerTitle: { ...Type.headline(18), color: Colors.textPrimary },
  scroll: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg, gap: Spacing.xs },
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SLOT_GAP },
  slot: {
    width: `${(100 - 3 * 2) / 4}%`,
    aspectRatio: 4 / 5,
    borderRadius: Radius.input,
    overflow: 'hidden',
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  slotEmpty: { borderWidth: 1, borderColor: Colors.surface2, borderStyle: 'dashed' },
  addIcon: { color: Colors.accent, fontSize: 28, fontWeight: '300' },
  removeBadge: {
    position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.65)', alignItems: 'center', justifyContent: 'center',
  },
  removeBadgeText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', lineHeight: 18 },
  input: {
    ...Type.body(), color: Colors.textPrimary,
    backgroundColor: Colors.surface, borderRadius: Radius.input, padding: 14,
  },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.input, paddingHorizontal: 14,
  },
  tagInput: { flex: 1, ...Type.body(), color: Colors.textPrimary, paddingVertical: 14 },
  addBtn: { ...Type.label(), color: Colors.accent, paddingHorizontal: 8 },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, borderWidth: 1.5, borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  icon: { fontSize: 22 },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
  error: { ...Type.micro(), color: Colors.accentSecondary, textAlign: 'center', marginTop: Spacing.sm },
});
