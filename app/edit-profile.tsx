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
import { ProfileConfig, SavedAnswerConfig } from '@/src/constants/config';
import { type User } from '@/src/models/types';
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
  const { auth, currentUser, setCurrentUser, refreshAllUsers, authUserID, standingQuestion } = useServices();

  const initial = currentUser!;
  const [photos, setPhotos] = useState<string[]>(initial.profileImageURLs);
  const [name, setName] = useState(initial.name);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagInput, setTagInput] = useState('');
  const [bio, setBio] = useState(initial.bio);
  const [savedAnswer, setSavedAnswer] = useState(initial.savedAnswer ?? '');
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
        profileImageURLs: uploadedURLs,
        savedAnswer: savedAnswer.trim().length > 0 ? savedAnswer.trim() : null,
        savedAnswerQuestionID:
          savedAnswer.trim().length > 0
            ? (standingQuestion?.id ?? initial.savedAnswerQuestionID ?? null)
            : null,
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
            placeholderTextColor={Colors.inkSoft}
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
              placeholderTextColor={Colors.inkSoft}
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

          <Text style={styles.section}>Bio</Text>
          <TextInput
            value={bio}
            onChangeText={(t) => setBio(t.slice(0, ProfileConfig.maxBioLength))}
            placeholder="Who are you and what are you working on?"
            placeholderTextColor={Colors.inkSoft}
            style={[styles.input, { minHeight: 160 }]}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.micro}>
            {bio.trim().length < ProfileConfig.minBioLength
              ? `${ProfileConfig.minBioLength - bio.trim().length} more characters needed`
              : `${ProfileConfig.maxBioLength - bio.length} characters left`}
          </Text>

          <Text style={styles.section}>Your answer</Text>
          {standingQuestion && (
            <Text style={styles.micro}>{standingQuestion.text}</Text>
          )}
          <TextInput
            value={savedAnswer}
            onChangeText={(t) => setSavedAnswer(t.slice(0, SavedAnswerConfig.maxLength))}
            placeholder="What you're building, what you can't stop thinking about…"
            placeholderTextColor={Colors.inkSoft}
            style={[styles.input, { minHeight: 120 }]}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.micro}>
            {SavedAnswerConfig.maxLength - savedAnswer.length} characters left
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
  headerTitle: { ...Type.headline(18), color: Colors.ink },
  scroll: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg, gap: Spacing.xs },
  section: { ...Type.label(), color: Colors.inkSoft, marginTop: Spacing.sm },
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
    ...Type.body(), color: Colors.ink,
    backgroundColor: Colors.surface, borderRadius: Radius.input, padding: 14,
  },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.input, paddingHorizontal: 14,
  },
  tagInput: { flex: 1, ...Type.body(), color: Colors.ink, paddingVertical: 14 },
  addBtn: { ...Type.label(), color: Colors.accent, paddingHorizontal: 8 },
  micro: { ...Type.micro(), color: Colors.inkSoft },
  error: { ...Type.micro(), color: Colors.warning, textAlign: 'center', marginTop: Spacing.sm },
});
