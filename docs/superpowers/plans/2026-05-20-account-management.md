# Account Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two essential account-management features: delete-account (App Store requirement for any login app) and profile editing post-onboarding.

**Architecture:** Delete-account uses a server-side Postgres function `delete_my_account()` that cascades through all user data. Storage cleanup is client-side (the user already has delete-own-folder permission). Profile editing reuses the existing `auth.updateCurrentUser()` upsert via a new `app/edit-profile.tsx` screen that mirrors the onboarding fields in a single non-paginated form.

**Tech Stack:** Existing — Supabase RPC, AsyncStorage, expo-router, expo-image-picker. No new dependencies.

---

## File Map

```
arete_rn/
├── supabase/
│   └── 06_delete_account.sql          # NEW: RPC function to delete user
├── app/
│   ├── (tabs)/profile.tsx             # MODIFY: add "Edit profile" + "Delete account" buttons
│   └── edit-profile.tsx               # NEW: editing screen
└── src/services/
    ├── types.ts                       # MODIFY: add deleteAccount to AuthService
    └── supabaseAuth.ts                # MODIFY: implement deleteAccount
```

---

## Task 1 — Delete-Account SQL Function

**Files:**
- Create: `supabase/06_delete_account.sql`

- [ ] **Step 1: Create the SQL file**

```sql
-- Deletes the calling user's profile (cascades to swipes/matches) and their auth.users row.
-- Storage objects must be deleted client-side BEFORE calling this function — once the
-- auth.users row is gone, the user's session is invalid and they can no longer delete
-- their own Storage objects via RLS policies.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Delete profile. ON DELETE CASCADE on swipes/matches FKs handles those automatically.
  delete from public.profiles where id = uid;

  -- Delete the auth user. This invalidates the current session.
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;
```

- [ ] **Step 2: Paste into Supabase SQL Editor and run**

Supabase dashboard → SQL Editor → New query → paste contents of `supabase/06_delete_account.sql` → Run.

Expected: "Success. No rows returned."

- [ ] **Step 3: Commit**

```bash
cd C:\Users\typur\arete_rn
git add supabase/06_delete_account.sql
git commit -m "feat: add delete_my_account RPC function"
```

---

## Task 2 — Add deleteAccount to AuthService Interface

**Files:**
- Modify: `src/services/types.ts`

- [ ] **Step 1: Add method to AuthService interface**

Replace the `AuthService` interface (lines 3-7) with:

```typescript
export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): Promise<void>;
  // Permanently deletes the calling user's profile, all related rows (swipes, matches,
  // messages via cascading FKs), and their auth.users row. After this resolves, the
  // session is invalid — caller should sign out and navigate to /signin.
  deleteAccount(): Promise<void>;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/types.ts
git commit -m "feat: add deleteAccount to AuthService interface"
```

---

## Task 3 — Implement deleteAccount in SupabaseAuth

**Files:**
- Modify: `src/services/supabaseAuth.ts`

- [ ] **Step 1: Add deleteAccount method to SupabaseAuth class**

Add this method to the `SupabaseAuth` class, after the existing `updateCurrentUser` method:

```typescript
  async deleteAccount(): Promise<void> {
    const user = this.current;
    if (!user) {
      throw new Error('No current user to delete');
    }

    // Step 1: delete storage objects owned by this user. RLS lets users delete their
    // own folder, so this works while the session is still valid.
    const { data: files } = await supabase.storage
      .from('profile-photos')
      .list(user.id);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${user.id}/${f.name}`);
      await supabase.storage.from('profile-photos').remove(paths);
    }

    // Step 2: call the RPC which deletes profile (cascades) and auth.users row.
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;

    // Step 3: clear local state. Use scope: 'local' to skip the server-side revoke
    // (the user's auth row no longer exists, so revoke would 401).
    this.current = null;
    await supabase.auth.signOut({ scope: 'local' });
  }
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabaseAuth.ts
git commit -m "feat: implement deleteAccount in SupabaseAuth (storage cleanup + RPC + signout)"
```

---

## Task 4 — Add Delete-Account Button to Profile Tab

**Files:**
- Modify: `app/(tabs)/profile.tsx`

- [ ] **Step 1: Replace the file contents**

```typescript
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { IntentCategoryIcons, IntentCategoryLabels } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { supabase } from '@/src/services/supabase';

export default function Profile() {
  const router = useRouter();
  const { auth, currentUser, setCurrentUser } = useServices();
  const [deleting, setDeleting] = useState(false);
  if (!currentUser) return null;

  const confirmSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in any time with the same email.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    router.replace('/');
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your profile, photos, swipes, matches, and conversations. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete forever', style: 'destructive', onPress: deleteAccount },
      ],
    );
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await auth.deleteAccount();
      setCurrentUser(null);
      router.replace('/');
    } catch (e: any) {
      setDeleting(false);
      Alert.alert('Could not delete account', e?.message ?? 'Try again.');
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => router.push('/edit-profile')}>
            <Text style={styles.editLink}>Edit</Text>
          </Pressable>
        </View>
        <Avatar name={currentUser.name} size={100} imageURL={currentUser.profileImageURLs[0] ?? null} />
        <Text style={styles.name}>{currentUser.name}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {IntentCategoryIcons[currentUser.intentCategory]} {IntentCategoryLabels[currentUser.intentCategory]}
          </Text>
        </View>
        <Text style={styles.bio}>{currentUser.bio}</Text>
        <FlowWrap>
          {currentUser.tags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </FlowWrap>
        <View style={styles.stats}>
          <Stat label="Matches" value={String(currentUser.matchedUserIDs.length)} />
          <Stat label="This week" value={`${currentUser.weeklyMatchCount}/3`} />
        </View>
        <View style={styles.footer}>
          <PrimaryButton title="Sign out" onPress={confirmSignOut} variant="outlined" />
          {deleting ? (
            <ActivityIndicator color={Colors.accentSecondary} />
          ) : (
            <Pressable onPress={confirmDelete} hitSlop={8}>
              <Text style={styles.deleteLink}>Delete account</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, alignItems: 'center', gap: Spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: Spacing.xs },
  editLink: { ...Type.label(), color: Colors.accent },
  name: { ...Type.headline(28), color: Colors.textPrimary, marginTop: Spacing.sm },
  badge: { backgroundColor: 'rgba(108, 99, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.chip },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.md },
  stat: { alignItems: 'center', gap: 4 },
  statValue: { ...Type.headline(22), color: Colors.textPrimary },
  statLabel: { ...Type.micro(), color: Colors.textSecondary },
  footer: { width: '100%', marginTop: Spacing.lg, gap: Spacing.md, alignItems: 'center' },
  deleteLink: { ...Type.micro(), color: Colors.accentSecondary, textDecorationLine: 'underline' },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: `EXIT=0`.

- [ ] **Step 3: Commit**

```bash
git add app/(tabs)/profile.tsx
git commit -m "feat: add delete-account button + edit link to profile tab"
```

---

## Task 5 — Edit-Profile Screen

**Files:**
- Create: `app/edit-profile.tsx`

- [ ] **Step 1: Create the file**

```typescript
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
      // Any photos still as file:// URIs need to be uploaded; existing https:// URLs are kept.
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
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: `EXIT=0`.

- [ ] **Step 3: Commit**

```bash
git add app/edit-profile.tsx
git commit -m "feat: add edit-profile screen for post-onboarding profile changes"
```

---

## Task 6 — End-to-End Test

- [ ] **Step 1: Reload Expo Go**

Shake your iPhone → Reload. The app reloads the JS bundle with the new screens.

- [ ] **Step 2: Test profile editing**

1. Open the Profile tab. You'll see an **"Edit"** link in the top-right corner.
2. Tap it → the edit-profile screen opens with all your current data populated.
3. Change your name (e.g., add an emoji). Add one more tag. Add a new photo. Tweak your bio.
4. Tap **"Save changes"** → wait ~3-5 seconds → screen closes, you're back on the Profile tab with the updates visible.
5. Verify in Supabase: dashboard → Table Editor → `profiles` → your row should have the new name, the new tag in `tags`, and a new URL in `photo_urls`.

- [ ] **Step 3: Test delete-account flow**

> ⚠️ Use a throwaway test account for this, not your main account.

1. Sign out → sign in with a fresh email → quickly complete onboarding.
2. Once on Discover, tap **Profile** tab → scroll down → tap **"Delete account"**.
3. Confirmation alert appears. Tap **"Delete forever"**.
4. Spinner shows for 1-3 sec → app navigates back to the sign-in screen.
5. Verify in Supabase: dashboard → Table Editor → `profiles` → that user's row is gone. Authentication → Users → that user is also gone. Storage → `profile-photos` → that user's folder is gone.
6. Try signing in with the same email again → you should land on onboarding (treated as a new signup), not your old profile.

If both work end-to-end, this plan is complete.

- [ ] **Step 4: If anything errors**

Common issues:
- **"Could not delete account: function delete_my_account does not exist"** → Task 1 SQL didn't run. Re-paste it into the Supabase SQL Editor.
- **Photos don't upload on edit-profile save** → check that `uploadPhotos` is correctly imported; same flow as preview.tsx, which we know works.
- **Edit screen shows stale data after save** → `refreshAllUsers` should re-fetch all profiles; ensure `setCurrentUser(updated)` runs before navigation.

---

## What's Done When This Plan Completes

- [ ] Profile tab has an "Edit" link that opens a full edit screen
- [ ] All onboarding fields (photos, name, tags, intent, bio) are editable after onboarding
- [ ] Profile tab has a "Delete account" button that wipes profile + storage + auth user + all related data
- [ ] App Store's delete-account requirement is satisfied
