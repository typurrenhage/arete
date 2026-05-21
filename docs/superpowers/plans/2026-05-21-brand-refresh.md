# Brand Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin the entire app from dark mode + purple/pink accents to light mode (warm cream + a single warm-orange accent), swap the system font for Geist, replace every emoji with Lucide line icons, rebuild the match-success and match-limit screens with the new tone, and update tab labels.

**Architecture:** All visual tokens live in `src/constants/theme.ts`. Because the rename (`textPrimary → ink`, `textSecondary → inkSoft`, `accentSecondary → warning`, `tagBackground`/`tagText` removed) breaks TypeScript everywhere consumers import them, the theme rewrite plus every consumer's token usage update lands in **one coordinated commit (Task 1)**. After that, each follow-up task touches a single component or screen and ends with a typecheck + commit.

**Tech Stack:** Expo SDK 54, React Native 0.81, TypeScript, expo-font + `@expo-google-fonts/geist` and `@expo-google-fonts/geist-mono`, `lucide-react-native` + `react-native-svg` for icons.

**Reference spec:** Provided in the brainstorming message dated 2026-05-21. Key constraints repeated inline below.

---

## Palette mapping (token rename + values)

The current `src/constants/theme.ts` exports:
```typescript
{
  background, surface, surface2, accent, accentSecondary, success,
  textPrimary, textSecondary, tagBackground, tagText
}
```

After Task 1 it will export:
```typescript
{
  background, surface, surface2, accent, ink, inkSoft, success, warning, divider
}
```

Rename map for global search-and-replace:
| Old | New | Notes |
|---|---|---|
| `Colors.textPrimary` | `Colors.ink` | Primary text |
| `Colors.textSecondary` | `Colors.inkSoft` | Secondary text |
| `Colors.accentSecondary` | `Colors.warning` | All destructive / error / warning uses |
| `Colors.tagBackground` | (use literal `Colors.surface2`) | `TagChip` is rewritten in Task 7 |
| `Colors.tagText` | (use literal `Colors.ink`) | Same |
| `Colors.accent` | `Colors.accent` | Name unchanged; value goes purple → orange |
| `Colors.background` | `Colors.background` | Name unchanged; value goes black → cream |
| `Colors.surface`, `Colors.surface2` | unchanged names | Values go dark → light |
| `Colors.success` | `Colors.success` | Name unchanged; value goes mint → deep green |

Hardcoded literals that also need updating (not tokenized currently):
- `'rgba(108, 99, 255, 0.15)'` (cap banner bg, Avatar fallback bg) → `'rgba(255, 106, 26, 0.10)'`
- `'rgba(108, 99, 255, 0.25)'` (Avatar fallback bg) → `'rgba(255, 106, 26, 0.10)'`
- `'#43D9A2'` (SwipeDeck CONNECT label) → `Colors.accent`
- `'#FF6584'` (SwipeDeck PASS label) → `Colors.inkSoft`
- `'#FFFFFF'` (PrimaryButton filled text) → keep — white on orange has enough contrast

---

## File Map

| File | Action | Why |
|---|---|---|
| `src/constants/theme.ts` | Rewrite | New palette + radii + Type helpers wired to Geist. Drops `accentSecondary`/`textPrimary`/`textSecondary`/`tagBackground`/`tagText`. Adds `ink`/`inkSoft`/`warning`/`divider`. |
| `src/components/TagChip.tsx` | Rewrite | New light look + `shared` variant. |
| `src/components/PrimaryButton.tsx` | Modify | Add `destructive` variant (warning color) and pick up new `Radius.button = 10`. |
| `src/components/Avatar.tsx` | Modify | Orange-tint fallback bg. |
| `src/features/discover/SwipeDeck.tsx` | Modify | Replace pink/green PASS/CONNECT label colors. |
| `src/features/discover/DiscoverCard.tsx` | Modify | Receive current user via `useServices` and highlight tags shared with that user. |
| `src/features/discover/MatchSuccessOverlay.tsx` | Rewrite | Cream sheet, two avatars no symbol between, "You and X." copy, orange CTA. |
| `src/features/discover/MatchLimitView.tsx` | Rewrite | No padlock, plain warm sheet, mono countdown. |
| `src/features/conversations/ConversationRow.tsx` | Modify | Token rename only (handled in Task 1). |
| `src/features/onboarding/OnboardingProgress.tsx` | Modify | Token rename only (handled in Task 1). |
| `app/(tabs)/_layout.tsx` | Modify | Rename labels (Connections→Friends, Profile→You), swap emoji icons for Lucide. |
| `app/(tabs)/discover.tsx` | Modify | Swipe buttons → Lucide Check + X line icons; remove padlock from cap banner. |
| `app/(tabs)/connections.tsx` | Modify | Remove 💬 emoji from empty state. |
| `app/(tabs)/profile.tsx` | Modify | Token rename only (handled in Task 1). |
| `app/_layout.tsx` | Modify | Load Geist font family at boot (delay splash until loaded). |
| All remaining `app/**/*.tsx` and `src/**/*.tsx` that reference renamed tokens | Modify | Token rename only (handled in Task 1). |
| `app.json` | Modify | `userInterfaceStyle: "light"`, `backgroundColor: "#F8F5EF"`, splash background. |
| `assets/images/icon.png` | Replace | Wordmark "arete" on cream. (User-provided file — instructions only.) |
| `assets/images/splash-icon.png` | Replace | Same wordmark, larger. (User-provided file — instructions only.) |
| `package.json` (via expo install) | Modify | Add `@expo-google-fonts/geist`, `@expo-google-fonts/geist-mono`, `lucide-react-native`, `react-native-svg`. |

---

## Task 1: Rewrite the theme + global token migration

**Goal:** New palette + radii + Type helpers in `theme.ts`, and every consumer file updated to the new token names. ONE coordinated commit because TypeScript won't compile any intermediate state.

**Files:**
- Rewrite: `src/constants/theme.ts`
- Modify (token rename only): every file in the list below.

- [ ] **Step 1: Establish typecheck baseline**

Run:
```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0 (no output).

- [ ] **Step 2: Rewrite `src/constants/theme.ts`**

Replace the entire file contents with:

```typescript
import { StyleSheet } from 'react-native';

export const Colors = {
  background: '#F8F5EF',
  surface: '#FFFFFF',
  surface2: '#F1ECE3',
  accent: '#FF6A1A',
  ink: '#1A1614',
  inkSoft: '#6B645C',
  success: '#2E7A4F',
  warning: '#B8551A',
  divider: 'rgba(26, 22, 20, 0.08)',
} as const;

export const Spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

export const Radius = {
  card: 12,
  button: 10,
  chip: 6,
  input: 8,
} as const;

export const Shadow = {
  card: {
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;

// Geist font family. Loaded at app boot in app/_layout.tsx; until that fires,
// React Native falls back to the system font for one frame. That's acceptable.
export const Type = {
  headline: (size = 28) => ({
    fontFamily: 'Geist_700Bold',
    fontSize: size,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  }),
  body: (size = 16) => ({
    fontFamily: 'Geist_400Regular',
    fontSize: size,
    fontWeight: '400' as const,
  }),
  micro: () => ({
    fontFamily: 'Geist_400Regular',
    fontSize: 12,
    fontWeight: '400' as const,
  }),
  label: () => ({
    fontFamily: 'Geist_500Medium',
    fontSize: 14,
    fontWeight: '600' as const,
  }),
  mono: (size = 28) => ({
    fontFamily: 'GeistMono_400Regular',
    fontSize: size,
    fontWeight: '400' as const,
  }),
};

export const screen = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  padded: {
    paddingHorizontal: Spacing.sm,
  },
});
```

- [ ] **Step 3: Run a global rename `Colors.textPrimary` → `Colors.ink`**

These 21 files contain the symbol. Open each in the Edit tool with `replace_all: true` and rename `Colors.textPrimary` to `Colors.ink`:

```
app/(tabs)/connections.tsx
app/(tabs)/discover.tsx
app/(tabs)/profile.tsx
app/blocked.tsx
app/chat/[id].tsx
app/edit-profile.tsx
app/index.tsx
app/onboarding/bio.tsx
app/onboarding/name.tsx
app/onboarding/preview.tsx
app/onboarding/tags.tsx
app/onboarding/welcome.tsx
app/profile/[id].tsx
app/report/[id].tsx
app/signin.tsx
src/components/Avatar.tsx
src/components/PrimaryButton.tsx
src/components/TagChip.tsx
src/features/conversations/ConversationRow.tsx
src/features/discover/DiscoverCard.tsx
src/features/discover/MatchLimitView.tsx
src/features/discover/MatchSuccessOverlay.tsx
src/features/onboarding/OnboardingProgress.tsx
```

- [ ] **Step 4: Global rename `Colors.textSecondary` → `Colors.inkSoft`**

Same file list as Step 3. Use Edit with `replace_all: true`.

- [ ] **Step 5: Global rename `Colors.accentSecondary` → `Colors.warning`**

These files contain it (from the earlier grep):
```
app/(tabs)/discover.tsx           (CircleBtn pass color + shadowColor)
app/(tabs)/profile.tsx            (delete account link color)
app/blocked.tsx                   (error text)
app/chat/[id].tsx                 (error text)
app/edit-profile.tsx              (error text)
app/onboarding/bio.tsx            (warn text + counter color)
app/onboarding/preview.tsx        (error text)
app/profile/[id].tsx              (report link)
app/report/[id].tsx               (button)
app/signin.tsx                    (error text)
src/features/discover/MatchSuccessOverlay.tsx  (heart color — will be removed in Task 12)
```

Use Edit with `replace_all: true` on each file.

- [ ] **Step 6: Replace `Colors.tagBackground` and `Colors.tagText` literals**

These appear only in `src/components/TagChip.tsx`. That file is fully rewritten in Task 7 — but Task 1 must also compile, so do a temporary mechanical rename:
- `Colors.tagBackground` → `Colors.surface2`
- `Colors.tagText` → `Colors.ink`

Use Edit with `replace_all: true` on `src/components/TagChip.tsx`.

- [ ] **Step 7: Replace stray purple/pink hardcoded rgba colors**

Edit `src/components/Avatar.tsx` — replace:
```typescript
backgroundColor: 'rgba(108, 99, 255, 0.25)',
```
with:
```typescript
backgroundColor: 'rgba(255, 106, 26, 0.10)',
```

Edit `app/(tabs)/discover.tsx` — replace:
```typescript
backgroundColor: 'rgba(108, 99, 255, 0.15)',
```
with:
```typescript
backgroundColor: 'rgba(255, 106, 26, 0.10)',
```

(The SwipeDeck PASS/CONNECT label colors — `#FF6584` and `#43D9A2` — are handled in Task 8.)

- [ ] **Step 8: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0. If anything errors, the most likely cause is a stray old-name reference somewhere not in the list. Grep for it: `Colors\.(textPrimary|textSecondary|accentSecondary|tagBackground|tagText)` and rename.

- [ ] **Step 9: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/constants/theme.ts src/components src/features app
git commit -m "refactor(theme): rewrite palette to light/cream + warm orange; rename tokens (ink, inkSoft, warning)"
```

> ⚠️ At this checkpoint the app will visually look broken (white-on-cream contrast issues, leftover hex colors in SwipeDeck, padlock emojis still present). That's expected — Task 1 only normalizes the token system. Subsequent tasks restore polish.

---

## Task 2: Update app.json (light mode + splash)

**Goal:** Tell Expo + the native iOS shell that the app is light-themed and the background is cream.

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Confirm current values**

Read `app.json`. Confirm `userInterfaceStyle` is `"dark"` and `backgroundColor` is not set at the top level.

- [ ] **Step 2: Change `userInterfaceStyle`**

In `app.json`, change:
```json
"userInterfaceStyle": "dark",
```
to:
```json
"userInterfaceStyle": "light",
```

- [ ] **Step 3: Update the splash plugin background**

In `app.json`, find the `expo-splash-screen` plugin entry. Change:
```json
"backgroundColor": "#0A0A0A"
```
to:
```json
"backgroundColor": "#F8F5EF"
```

- [ ] **Step 4: Update the Android adaptive icon background to match**

In `app.json`, find `android.adaptiveIcon.backgroundColor`. Change:
```json
"backgroundColor": "#0A0A0A"
```
to:
```json
"backgroundColor": "#F8F5EF"
```

- [ ] **Step 5: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add app.json
git commit -m "chore(app): switch app to light mode; cream background everywhere"
```

---

## Task 3: Install Geist font packages

**Goal:** Add `Geist` (sans) and `Geist Mono` to `package.json` so they can be loaded at app boot.

**Files:**
- Modify: `package.json` (via `npx expo install`)

- [ ] **Step 1: Install**

```powershell
Set-Location C:\Users\typur\arete_rn
npx expo install @expo-google-fonts/geist @expo-google-fonts/geist-mono
```

Expected: command finishes, adds two dependencies to `package.json`.

- [ ] **Step 2: Sanity check**

```powershell
Get-Content C:\Users\typur\arete_rn\package.json | Select-String "geist"
```
Expected: two lines, one for each package.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add package.json package-lock.json
git commit -m "chore(deps): add Geist + Geist Mono font packages"
```

---

## Task 4: Load Geist at app boot

**Goal:** Wait until the font is loaded before rendering anything. Until then, hold the splash screen.

**Files:**
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Read the current `_layout.tsx`**

```powershell
Get-Content C:\Users\typur\arete_rn\app\_layout.tsx
```

- [ ] **Step 2: Add the font loading hook**

In `app/_layout.tsx`:

(a) Add these imports at the top of the file (near the other expo-router / react-native imports):
```typescript
import { useFonts } from 'expo-font';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';
```

(b) Inside the root layout component (the default export), add this at the top of the function body BEFORE any other hooks or early returns:

```typescript
const [fontsLoaded] = useFonts({
  Geist_400Regular,
  Geist_500Medium,
  Geist_700Bold,
  GeistMono_400Regular,
});

if (!fontsLoaded) {
  // Splash screen is still showing at this point; rendering null keeps it visible.
  return null;
}
```

The exact insertion point: place it immediately after the function declaration line (e.g., `export default function RootLayout() {`) and before any existing logic.

- [ ] **Step 3: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 4: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add app/_layout.tsx
git commit -m "feat(fonts): load Geist + Geist Mono before first render"
```

---

## Task 5: Install Lucide icons

**Goal:** Add `lucide-react-native` (and its peer `react-native-svg`) so we can use line icons.

**Files:**
- Modify: `package.json` (via `npx expo install`)

- [ ] **Step 1: Install**

```powershell
Set-Location C:\Users\typur\arete_rn
npx expo install react-native-svg lucide-react-native
```

Expected: both packages added.

- [ ] **Step 2: Sanity check the install resolved the right native SVG version**

```powershell
Get-Content C:\Users\typur\arete_rn\package.json | Select-String "react-native-svg|lucide"
```
Expected: two lines.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add package.json package-lock.json
git commit -m "chore(deps): add lucide-react-native and react-native-svg for line icons"
```

---

## Task 6: Tab bar — rename labels + Lucide icons

**Goal:** `Discover / Friends / You` with line icons instead of emoji.

**Files:**
- Modify: `app/(tabs)/_layout.tsx`
- Rename file: `app/(tabs)/connections.tsx` stays (route name stays `connections` — only the title label changes; renaming the file would break links elsewhere)
- Rename file: `app/(tabs)/profile.tsx` stays (same reason)

- [ ] **Step 1: Replace `app/(tabs)/_layout.tsx`**

Replace the entire file contents with:

```typescript
import { Tabs } from 'expo-router';
import { Compass, User, Users } from 'lucide-react-native';
import { Colors } from '@/src/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.inkSoft,
        tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.divider },
      }}>
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <Compass color={color} size={22} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="connections"
        options={{
          title: 'Friends',
          tabBarIcon: ({ color }) => <Users color={color} size={22} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'You',
          tabBarIcon: ({ color }) => <User color={color} size={22} strokeWidth={1.75} />,
        }}
      />
    </Tabs>
  );
}
```

Note: the file paths and route names (`connections`, `profile`) are unchanged so internal `router.push('/connections')` calls keep working. Only the user-facing titles change.

- [ ] **Step 2: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add "app/(tabs)/_layout.tsx"
git commit -m "feat(nav): tab labels Discover/Friends/You with Lucide icons"
```

---

## Task 7: TagChip — light look + shared variant

**Goal:** Light cream background with ink text by default; orange-tinted variant for tags shared between viewer and profile.

**Files:**
- Rewrite: `src/components/TagChip.tsx`

- [ ] **Step 1: Replace `src/components/TagChip.tsx`**

Replace the entire file contents with:

```typescript
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
  shared?: boolean;
}

export function TagChip({ tag, onRemove, shared = false }: Props) {
  return (
    <View style={[styles.chip, shared && styles.chipShared]}>
      <Text style={[styles.tag, shared && styles.tagShared]}>{tag}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={6} style={styles.removeBtn}>
          <Text style={styles.removeTxt}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.chip,
    gap: 4,
  },
  chipShared: {
    backgroundColor: 'rgba(255, 106, 26, 0.10)',
  },
  tag: { ...Type.micro(), color: Colors.ink },
  tagShared: { color: Colors.warning },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.inkSoft, fontSize: 14, fontWeight: '700' },
});
```

- [ ] **Step 2: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/components/TagChip.tsx
git commit -m "feat(tagchip): light look with shared-tag variant"
```

---

## Task 8: SwipeDeck — fix PASS/CONNECT label colors

**Goal:** Replace the hardcoded green (`#43D9A2`) and pink (`#FF6584`) borders/text in the swipe overlay labels.

**Files:**
- Modify: `src/features/discover/SwipeDeck.tsx`

- [ ] **Step 1: Replace the connect/pass styles**

In `src/features/discover/SwipeDeck.tsx`, find:

```typescript
  connectBox: { borderWidth: 3, borderColor: '#43D9A2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  connectText: { color: '#43D9A2', fontSize: 22, fontWeight: '900' },
  passBox: { borderWidth: 3, borderColor: '#FF6584', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  passText: { color: '#FF6584', fontSize: 22, fontWeight: '900' },
```

Replace with:

```typescript
  connectBox: { borderWidth: 3, borderColor: Colors.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  connectText: { color: Colors.accent, fontSize: 22, fontWeight: '900' },
  passBox: { borderWidth: 3, borderColor: Colors.inkSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  passText: { color: Colors.inkSoft, fontSize: 22, fontWeight: '900' },
```

And add `Colors` to the imports at the top if it isn't already there:

```typescript
import { Colors } from '@/src/constants/theme';
```

(Check the top of the file first — if the import already exists, leave it alone.)

- [ ] **Step 2: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/features/discover/SwipeDeck.tsx
git commit -m "fix(swipe): no red anywhere; PASS uses inkSoft, CONNECT uses accent"
```

---

## Task 9: Discover swipe buttons — Lucide Check + X, no heart

**Goal:** Replace the `×` glyph and `♥` glyph in the bottom-of-deck action buttons with Lucide Check (right) and X (left) line icons.

**Files:**
- Modify: `app/(tabs)/discover.tsx`

- [ ] **Step 1: Add Lucide imports**

In `app/(tabs)/discover.tsx`, add to the imports at the top of the file:

```typescript
import { Check, X } from 'lucide-react-native';
```

- [ ] **Step 2: Replace the action buttons block**

Find this block (around lines 71–90):

```tsx
          <View style={styles.actions}>
            <CircleBtn
              icon="×"
              color={Colors.accentSecondary}
              onPress={() => {
                Haptics.impactAsync();
                d.swipeLeft();
              }}
            />
            <CircleBtn
              icon="♥"
              color={Colors.success}
              disabled={d.isAtLimit}
              onPress={() => {
                if (d.isAtLimit) return;
                Haptics.impactAsync();
                d.swipeRight();
              }}
            />
          </View>
```

(Note: `Colors.accentSecondary` was renamed to `Colors.warning` in Task 1; the snippet above shows the post-Task-1 state.)

Replace with:

```tsx
          <View style={styles.actions}>
            <CircleBtn
              Icon={X}
              color={Colors.inkSoft}
              onPress={() => {
                Haptics.impactAsync();
                d.swipeLeft();
              }}
            />
            <CircleBtn
              Icon={Check}
              color={Colors.accent}
              disabled={d.isAtLimit}
              onPress={() => {
                if (d.isAtLimit) return;
                Haptics.impactAsync();
                d.swipeRight();
              }}
            />
          </View>
```

- [ ] **Step 3: Replace the `CircleBtn` helper**

Find the `CircleBtn` function (around lines 106–127):

```tsx
function CircleBtn({
  icon,
  color,
  onPress,
  disabled = false,
}: {
  icon: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.circle, { shadowColor: color }, disabled && styles.circleDisabled]}>
      <Text style={[styles.circleIcon, { color: disabled ? Colors.inkSoft : color }]}>
        {icon}
      </Text>
    </Pressable>
  );
}
```

Replace with:

```tsx
import type { LucideIcon } from 'lucide-react-native';

function CircleBtn({
  Icon,
  color,
  onPress,
  disabled = false,
}: {
  Icon: LucideIcon;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.circle, disabled && styles.circleDisabled]}>
      <Icon color={disabled ? Colors.inkSoft : color} size={28} strokeWidth={1.75} />
    </Pressable>
  );
}
```

Note: move the `import type { LucideIcon } ...` to the top of the file (next to the other lucide import); don't leave it next to the function. After moving, the function body itself should not contain an import statement.

- [ ] **Step 4: Update the `circle` and `circleIcon` styles**

In the `styles` object at the bottom, find:

```typescript
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  circleDisabled: { opacity: 0.4, shadowOpacity: 0 },
  circleIcon: { fontSize: 26, fontWeight: '700' },
```

Replace with:

```typescript
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  circleDisabled: { opacity: 0.4 },
```

(`circleIcon` is no longer used — Lucide draws the icon directly. Delete that style entry.)

- [ ] **Step 5: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 6: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add "app/(tabs)/discover.tsx"
git commit -m "feat(discover): swap heart/× glyphs for Lucide Check/X line icons"
```

---

## Task 10: Discover cap banner — no padlock

**Goal:** Remove `🔒` from the cap-banner text.

**Files:**
- Modify: `app/(tabs)/discover.tsx`

- [ ] **Step 1: Remove the padlock emoji**

In `app/(tabs)/discover.tsx`, find:

```tsx
          <Text style={styles.capBannerText}>
            🔒 {d.pendingCount > 0
              ? `${d.pendingCount} ${d.pendingCount === 1 ? 'person likes' : 'people like'} you — they’ll match when your week resets.`
              : "You're at the cap. New matches reset Wednesday."}
          </Text>
```

Replace with:

```tsx
          <Text style={styles.capBannerText}>
            {d.pendingCount > 0
              ? `${d.pendingCount} ${d.pendingCount === 1 ? 'person likes' : 'people like'} you — they’ll match when your week resets.`
              : "You're at the cap. New matches reset Wednesday."}
          </Text>
```

- [ ] **Step 2: Update `capBannerText` color**

In the `styles` object, find:
```typescript
  capBannerText: { ...Type.micro(), color: Colors.accent, textAlign: 'center' },
```
Replace with:
```typescript
  capBannerText: { ...Type.micro(), color: Colors.warning, textAlign: 'center' },
```

(The warm-orange-tinted banner background paired with the darker `warning` orange text reads as anticipation, not alarm.)

- [ ] **Step 3: Typecheck and commit**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
Set-Location C:\Users\typur\arete_rn
git add "app/(tabs)/discover.tsx"
git commit -m "feat(discover): remove padlock emoji from cap banner; warm tint text"
```

---

## Task 11: DiscoverCard — highlight shared tags

**Goal:** Tags shared between the viewer (current user) and the candidate render in the orange-tinted shared variant.

**Files:**
- Modify: `src/features/discover/DiscoverCard.tsx`

- [ ] **Step 1: Wire current user into the card**

Open `src/features/discover/DiscoverCard.tsx`. The card currently doesn't know who's viewing it. Add the services import + read the current user's tags.

Add to the imports at the top:
```typescript
import { useServices } from '@/src/services/ServicesContext';
```

In the component body, near the top (right after the destructuring of `user` from props), add:
```typescript
  const { currentUser } = useServices();
  const sharedTags = new Set(currentUser?.tags ?? []);
```

- [ ] **Step 2: Pass `shared` to each TagChip**

Find the `visibleTags.map` block (around line 58):
```tsx
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
```

Replace with:
```tsx
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} shared={sharedTags.has(t)} />
          ))}
```

- [ ] **Step 3: Reorder tags so shared ones come first**

Find:
```typescript
  const visibleTags = user.tags.slice(0, 5);
  const extra = user.tags.length - visibleTags.length;
```

Replace with:
```typescript
  // Show shared tags first so the viewer immediately sees common ground.
  const orderedTags = [
    ...user.tags.filter((t) => sharedTags.has(t)),
    ...user.tags.filter((t) => !sharedTags.has(t)),
  ];
  const visibleTags = orderedTags.slice(0, 5);
  const extra = orderedTags.length - visibleTags.length;
```

- [ ] **Step 4: Update the card shadow**

In `src/features/discover/DiscoverCard.tsx`, find the `card` style entry (around lines 73–82):

```typescript
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
```

Replace with:

```typescript
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
```

- [ ] **Step 5: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 6: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/features/discover/DiscoverCard.tsx
git commit -m "feat(discover): highlight + prioritize shared tags; update card shadow"
```

---

## Task 12: MatchSuccessOverlay rebuild

**Goal:** Replace opaque-black overlay with a cream sheet, drop the 🎉 and ♥, show two avatars side-by-side with no symbol between, single line of display type, and a primary orange CTA.

**Files:**
- Rewrite: `src/features/discover/MatchSuccessOverlay.tsx`

- [ ] **Step 1: Replace the file**

Replace `src/features/discover/MatchSuccessOverlay.tsx` entirely with:

```typescript
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  allUsers: User[];
  currentUserID: string;
  onDismiss: () => void;
}

export function MatchSuccessOverlay({ match, allUsers, currentUserID, onDismiss }: Props) {
  const partnerID = match.userIDs.find((id) => id !== currentUserID);
  const partner = allUsers.find((u) => u.id === partnerID);
  const me = allUsers.find((u) => u.id === currentUserID);

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {partner && (
            <>
              <View style={styles.avatarRow}>
                <Avatar
                  name={me?.name ?? 'You'}
                  size={88}
                  imageURL={me?.profileImageURLs[0] ?? null}
                />
                <Avatar
                  name={partner.name}
                  size={88}
                  imageURL={partner.profileImageURLs[0] ?? null}
                />
              </View>
              <Text style={styles.headline}>You and {partner.name}.</Text>
            </>
          )}
          <View style={{ height: Spacing.sm }} />
          <PrimaryButton title="Say hello" onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  sheet: { width: '100%', gap: Spacing.sm, alignItems: 'center' },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  headline: { ...Type.headline(28), color: Colors.ink, textAlign: 'center', marginTop: Spacing.sm },
});
```

- [ ] **Step 2: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/features/discover/MatchSuccessOverlay.tsx
git commit -m "feat(match-overlay): cream sheet, two avatars, You-and-X copy, orange CTA"
```

---

## Task 13: MatchLimitView rebuild

**Goal:** No padlock. Plain warm sheet. Display headline + body. Mono countdown.

**Files:**
- Rewrite: `src/features/discover/MatchLimitView.tsx`

- [ ] **Step 1: Replace the file**

Replace `src/features/discover/MatchLimitView.tsx` entirely with:

```typescript
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { formatCountdown, nextWednesday7PM } from '@/src/utils/time';

interface Props {
  pendingCount?: number;
}

export function MatchLimitView({ pendingCount = 0 }: Props) {
  const [remaining, setRemaining] = useState(nextWednesday7PM().getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(() => setRemaining(nextWednesday7PM().getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <View style={styles.root}>
      <Text style={styles.title}>3 of 3 this week.</Text>
      <Text style={styles.body}>Quality over quantity. Your matches are waiting in Friends.</Text>
      {pendingCount > 0 && (
        <Text style={styles.pending}>
          {pendingCount === 1
            ? '1 person liked you — they’ll match when your week resets.'
            : `${pendingCount} people liked you — they’ll match when your week resets.`}
        </Text>
      )}
      <Text style={styles.micro}>Resets in</Text>
      <Text style={styles.timer}>{formatCountdown(remaining)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Colors.background,
  },
  title: { ...Type.headline(28), color: Colors.ink, textAlign: 'center' },
  body: { ...Type.body(), color: Colors.inkSoft, textAlign: 'center' },
  pending: { ...Type.body(14), color: Colors.warning, textAlign: 'center' },
  micro: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.md },
  timer: { ...Type.mono(32), color: Colors.ink, fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 2: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 3: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add src/features/discover/MatchLimitView.tsx
git commit -m "feat(match-limit): no padlock; mono countdown; anticipation, not punishment"
```

---

## Task 14: Connections — remove 💬 from empty state

**Goal:** Empty state with no emoji.

**Files:**
- Modify: `app/(tabs)/connections.tsx`

- [ ] **Step 1: Delete the emoji line + its style**

In `app/(tabs)/connections.tsx`, find this block (around lines 71–76):

```tsx
      {loaded && convs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>No connections yet</Text>
          <Text style={styles.emptySub}>Start swiping to find your people.</Text>
        </View>
      ) : (
```

Replace with:

```tsx
      {loaded && convs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No friends yet</Text>
          <Text style={styles.emptySub}>Start swiping to find your people.</Text>
        </View>
      ) : (
```

Then in the `styles` object, delete this line:

```typescript
  emptyIcon: { fontSize: 60 },
```

Also update the screen title at the top of the JSX — find:
```tsx
      <Text style={styles.title}>Connections</Text>
```
Replace with:
```tsx
      <Text style={styles.title}>Friends</Text>
```

- [ ] **Step 2: Typecheck and commit**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
Set-Location C:\Users\typur\arete_rn
git add "app/(tabs)/connections.tsx"
git commit -m "feat(connections): rename to Friends; drop the 💬 emoji from empty state"
```

---

## Task 15: Avatar — warm orange fallback, ink initial

**Goal:** Task 1 already changed the fallback bg tint to warm orange. But the initial letter still uses `Colors.accent` (orange) which is monochromatic on the orange-tinted background. Swap to `Colors.ink` for legibility.

**Files:**
- Modify: `src/components/Avatar.tsx`

- [ ] **Step 1: Change the initial letter color**

In `src/components/Avatar.tsx`, find:
```typescript
  initial: { color: Colors.accent, fontWeight: '700' },
```
Replace with:
```typescript
  initial: { color: Colors.ink, fontWeight: '700' },
```

- [ ] **Step 2: Typecheck and commit**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
Set-Location C:\Users\typur\arete_rn
git add src/components/Avatar.tsx
git commit -m "fix(avatar): ink initial on warm fallback for legibility"
```

---

## Task 16: Apply Geist Mono to numeric counters

**Goal:** Spec requires `Geist Mono` for "timers, counters, match-cap counts." The MatchLimitView timer is already mono (Task 13). This task handles the remaining numeric UI: discover header counter, tag counters in onboarding + edit-profile, profile match stats.

**Files:**
- Modify: `app/(tabs)/discover.tsx`
- Modify: `app/onboarding/tags.tsx`
- Modify: `app/edit-profile.tsx`
- Modify: `app/(tabs)/profile.tsx`

- [ ] **Step 1: Discover header counter**

In `app/(tabs)/discover.tsx`, find the `counter` style in the `styles` object:
```typescript
  counter: { ...Type.label(), color: Colors.inkSoft },
```
Replace with:
```typescript
  counter: { ...Type.mono(14), color: Colors.inkSoft },
```

- [ ] **Step 2: Tags onboarding counter**

In `app/onboarding/tags.tsx`, find the `counter` style:
```typescript
  counter: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.xs },
```
Replace with:
```typescript
  counter: { ...Type.mono(12), color: Colors.inkSoft, marginTop: Spacing.xs },
```

- [ ] **Step 3: Edit-profile tag counter**

In `app/edit-profile.tsx`, the tag counter is inline in the JSX:
```tsx
          <Text style={styles.section}>Tags ({tags.length}/{ProfileConfig.maxTags})</Text>
```

Leave this as `section` style (it's a labeled section heading, not a standalone counter — keeping it sans here preserves typographic hierarchy). No change needed.

Same for the photos section:
```tsx
          <Text style={styles.section}>Photos ({photos.length}/{ProfileConfig.maxPhotos})</Text>
```
No change.

But the bio character counter at the bottom IS a standalone counter. Find:
```tsx
          <Text style={styles.micro}>
            {bio.trim().length < ProfileConfig.minBioLength
              ? `${ProfileConfig.minBioLength - bio.trim().length} more characters needed`
              : `${ProfileConfig.maxBioLength - bio.length} characters left`}
          </Text>
```

The `micro` style stays as `Type.micro()` (the counter is mixed with prose — "more characters needed" — so keeping it sans is more readable).

Net for edit-profile: no changes in this task.

- [ ] **Step 4: Profile match stats**

In `app/(tabs)/profile.tsx`, find the `statValue` style:
```typescript
  statValue: { ...Type.headline(22), color: Colors.ink },
```
Replace with:
```typescript
  statValue: { ...Type.mono(22), color: Colors.ink },
```

Also find the existing tab counter usage. (No further change — `statValue` is the only numeric in profile.tsx.)

- [ ] **Step 5: Typecheck and commit**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
Set-Location C:\Users\typur\arete_rn
git add "app/(tabs)/discover.tsx" "app/onboarding/tags.tsx" "app/(tabs)/profile.tsx"
git commit -m "feat(typography): Geist Mono for standalone numeric counters and stats"
```

---

## Task 17: App icon + splash wordmark (manual asset task)

**Goal:** Replace the React-logo placeholder with a wordmark.

**Files (binary, user-provided):**
- Replace: `assets/images/icon.png` (1024×1024)
- Replace: `assets/images/splash-icon.png` (matches icon, same square)

- [ ] **Step 1: Generate the icon**

In any image editor (Figma, Sketch, Photoshop, or even Canva):

Canvas:
- 1024 × 1024 px
- Background: solid `#F8F5EF` (no gradient)

Text:
- Word: `arete` (all lowercase)
- Font: Geist (any black/extra-bold weight; download from https://vercel.com/font/sans or Google Fonts)
- Color: `#1A1614`
- Size: ~360pt — centered both axes
- Letter-spacing: roughly -3% (tight, in keeping with the headline spec)

No glyph. No icon mark. No gradient.

Export PNG, no transparency, no rounded corners (iOS rounds them at the OS level).

- [ ] **Step 2: Place the file**

Save the exported PNG as `C:\Users\typur\arete_rn\assets\images\icon.png` (replacing the existing one).

Also save a copy as `C:\Users\typur\arete_rn\assets\images\splash-icon.png`. (Same file is fine; the splash plugin scales it.)

- [ ] **Step 3: Verify Expo picks it up**

Restart Metro:
```powershell
Set-Location C:\Users\typur\arete_rn
npx expo start --clear
```

The Expo Go splash screen will still show the Expo logo (Expo Go is a separate app). The custom splash + icon only appear on a built app (TestFlight or production). To preview the icon today, look at the Expo dev tools dashboard once Metro starts — it shows the configured icon.

- [ ] **Step 4: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add assets/images/icon.png assets/images/splash-icon.png
git commit -m "chore(brand): wordmark icon + splash on cream"
```

---

## Task 18: Acceptance verification

**Goal:** Confirm the refresh is complete and the codebase is clean.

- [ ] **Step 1: Grep for residual old-token references**

```powershell
Set-Location C:\Users\typur\arete_rn
& "C:\Users\typur\arete_rn\node_modules\.bin\rg.exe" "Colors\.(textPrimary|textSecondary|accentSecondary|tagBackground|tagText)" -g "!node_modules/**" -g "!docs/**"
```
Expected: zero hits. (If `rg` isn't on PATH, use the Grep tool with the same pattern.)

- [ ] **Step 2: Grep for residual emoji in app/src code**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\rg.exe" "(🎉|♥|🔒|💬|🔥|👤)" -g "!node_modules/**" -g "!docs/**" -g "!*.md"
```
Expected: zero hits.

- [ ] **Step 3: Grep for residual purple/pink hex literals**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\rg.exe" "(#6C63FF|#FF6584|#43D9A2|rgba\(108, 99, 255)" -g "!node_modules/**" -g "!docs/**"
```
Expected: zero hits.

- [ ] **Step 4: Final typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```
Expected: exit 0.

- [ ] **Step 5: Visual smoke test on device**

Tell the user:

> 1. Stop Metro, then `npx expo start --clear`.
> 2. Re-scan the QR code in Expo Go (your phone needs the new bundle).
> 3. Walk through every screen: sign-in → onboarding (name → tags → bio → preview → submit) → Discover deck → tap a card → match overlay → Friends tab → chat → You tab → edit profile → blocked → report.
> 4. Verify: nothing is dark mode, no emoji visible, no purple/pink/green anywhere except inside photos, swipe buttons show a check (orange) and an X (gray), the bottom tabs say Discover/Friends/You with line icons, the match overlay is a cream sheet with two avatars and "You and X." text, the cap screen has no padlock and shows a mono countdown.

This step is read-only — no commit.

---

## Risks and watch-outs

- **Existing photos look different on cream.** Profile photos rendered against the new cream background may look different. This is expected; the photos themselves don't need editing.
- **iOS dark mode override.** With `userInterfaceStyle: "light"` the OS will force light mode even when the device is in dark mode. This is intentional per the spec — no dark-mode option in v1.
- **Geist font loading flash.** On first launch after install, there's a brief moment where the splash screen holds while `useFonts` resolves. After that the fonts are cached in the JS bundle and load instantly. Acceptable.
- **Lucide tree-shaking.** `lucide-react-native` exports many icons but Metro tree-shakes imports — bundle impact for the four icons used (Compass, Users, User, Check, X) is small.
- **Tabs route names unchanged.** `connections` and `profile` files stay where they are; only the user-facing titles change. Any code that does `router.push('/connections')` continues to work.
- **The Avatar fallback color in the match overlay.** Two `Avatar` components placed next to each other will both render the same orange-tinted fallback if neither user has a photo. That's intentional and reads fine, but worth verifying once on device.
