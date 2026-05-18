# Arete RN MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the Arete MVP from SwiftUI to React Native (Expo) so the user can develop on Windows and ship to App Store via EAS Build with zero Mac dependency.

**Architecture:** Expo Router file-based navigation. Mock-first service layer exposed via a React Context (`ServicesProvider`) — same protocol pattern as the iOS version, just `interface` + class instead of `protocol`. Onboarding state persisted with `AsyncStorage`. ViewModels reimplemented as custom hooks (`useDiscover`, `useChat`). No tests in MVP — speed over rigor; we can add Jest later.

**Tech Stack:** React Native 0.81 + Expo SDK 54, TypeScript, expo-router, react-native-reanimated 4, react-native-gesture-handler, @react-native-async-storage/async-storage, expo-haptics.

**Carry-over from iOS spec:** All design, copy, colors, mock data (10 seed users + 1 seed conversation), 20-prompt bank, matching algorithm, weekly limit logic, intent categories. See [`docs/superpowers/specs/2026-05-18-arete-mvp-design.md`](../specs/2026-05-18-arete-mvp-design.md).

---

## Template Reset Strategy

The Expo `default` template ships with a demo home + explore tab and several `Themed*` components we don't need. We'll **not** run `npm run reset-project` (which deletes too much). Instead:
- Delete the default tab screens (`app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx`, `app/modal.tsx`).
- Delete demo components (`hello-wave`, `parallax-scroll-view`, `themed-text`, `themed-view`, `external-link`, `ui/collapsible`).
- Replace `constants/theme.ts` and the `hooks/use-color-scheme*` with our own dark-only design system.
- Keep `expo-router`, gesture-handler, reanimated, haptics — all already installed.

---

## File Map

```
arete_rn/
├── app/                          # expo-router routes
│   ├── _layout.tsx               # Root: GestureHandler + Services + onboarding gate
│   ├── index.tsx                 # Splash that redirects to onboarding or tabs
│   ├── onboarding/
│   │   ├── _layout.tsx           # Stack with progress bar header
│   │   ├── welcome.tsx
│   │   ├── name.tsx
│   │   ├── tags.tsx
│   │   ├── intent.tsx
│   │   ├── bio.tsx
│   │   └── preview.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx           # 3 tabs: Discover, Connections, Profile
│   │   ├── discover.tsx
│   │   ├── connections.tsx
│   │   └── profile.tsx
│   └── chat/
│       └── [id].tsx              # Chat screen, conversation id in URL
├── src/
│   ├── models/
│   │   └── types.ts              # User, Match, Message, Conversation, IntentCategory
│   ├── constants/
│   │   ├── theme.ts              # Colors, spacing, radius, font helpers
│   │   ├── prompts.ts            # 20-prompt bank + random3()
│   │   └── config.ts             # Match limits, profile validation rules
│   ├── services/
│   │   ├── types.ts              # AuthService / MatchingService / MessagingService interfaces
│   │   ├── mockData.ts           # 10 seed users + seed conversation/messages
│   │   ├── mockAuth.ts
│   │   ├── mockMatching.ts
│   │   ├── mockMessaging.ts
│   │   └── ServicesContext.tsx   # Provider + useServices() hook
│   ├── components/
│   │   ├── TagChip.tsx
│   │   ├── Avatar.tsx
│   │   ├── PrimaryButton.tsx
│   │   └── FlowWrap.tsx          # Wrap children onto multiple rows
│   ├── features/
│   │   ├── discover/
│   │   │   ├── DiscoverCard.tsx
│   │   │   ├── SwipeDeck.tsx
│   │   │   ├── MatchSuccessOverlay.tsx
│   │   │   ├── MatchLimitView.tsx
│   │   │   └── useDiscover.ts
│   │   ├── conversations/
│   │   │   ├── ConversationRow.tsx
│   │   │   └── useChat.ts
│   │   └── onboarding/
│   │       └── useOnboarding.ts  # AsyncStorage-backed form state
│   └── utils/
│       └── time.ts               # timeAgo, nextWednesday7PM, formatCountdown
└── (existing Expo files: app.json, tsconfig.json, eslint.config.js, etc.)
```

---

## Task 1 — Install Extra Dependencies + Clean Up Template

**Files:**
- Modify: `package.json`
- Delete: `app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx`, `app/modal.tsx`
- Delete: `components/hello-wave.tsx`, `components/parallax-scroll-view.tsx`, `components/themed-text.tsx`, `components/themed-view.tsx`, `components/external-link.tsx`, `components/haptic-tab.tsx`, `components/ui/collapsible.tsx`, `components/ui/icon-symbol.ios.tsx`, `components/ui/icon-symbol.tsx`
- Delete: `constants/theme.ts`, `hooks/use-color-scheme.ts`, `hooks/use-color-scheme.web.ts`, `hooks/use-theme-color.ts`

- [ ] **Step 1: Install AsyncStorage**

Run from project root:
```bash
cd arete_rn
npx expo install @react-native-async-storage/async-storage
```

Expected: `@react-native-async-storage/async-storage` appears in `package.json` dependencies.

- [ ] **Step 2: Delete template demo files**

PowerShell:
```powershell
Remove-Item -Recurse -Force `
  arete_rn/app/(tabs)/index.tsx, `
  arete_rn/app/(tabs)/explore.tsx, `
  arete_rn/app/modal.tsx, `
  arete_rn/components/hello-wave.tsx, `
  arete_rn/components/parallax-scroll-view.tsx, `
  arete_rn/components/themed-text.tsx, `
  arete_rn/components/themed-view.tsx, `
  arete_rn/components/external-link.tsx, `
  arete_rn/components/haptic-tab.tsx, `
  arete_rn/components/ui/collapsible.tsx, `
  arete_rn/components/ui/icon-symbol.ios.tsx, `
  arete_rn/components/ui/icon-symbol.tsx, `
  arete_rn/constants/theme.ts, `
  arete_rn/hooks/use-color-scheme.ts, `
  arete_rn/hooks/use-color-scheme.web.ts, `
  arete_rn/hooks/use-theme-color.ts
```

- [ ] **Step 3: Update `app.json`**

Replace contents:
```json
{
  "expo": {
    "name": "Arete",
    "slug": "arete",
    "version": "0.1.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "arete",
    "userInterfaceStyle": "dark",
    "newArchEnabled": true,
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.arete.app"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#0A0A0A"
      },
      "package": "com.arete.app",
      "edgeToEdgeEnabled": true
    },
    "web": {
      "bundler": "metro",
      "output": "static"
    },
    "plugins": [
      "expo-router",
      "expo-font",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 200,
          "resizeMode": "contain",
          "backgroundColor": "#0A0A0A"
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    }
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: strip Expo template demo and update app.json for Arete"
```

---

## Task 2 — Theme + Constants

**Files:**
- Create: `src/constants/theme.ts`
- Create: `src/constants/prompts.ts`
- Create: `src/constants/config.ts`

- [ ] **Step 1: Create `src/constants/theme.ts`**

```typescript
import { StyleSheet } from 'react-native';

export const Colors = {
  background: '#0A0A0A',
  surface: '#141414',
  surface2: '#1E1E1E',
  accent: '#6C63FF',
  accentSecondary: '#FF6584',
  success: '#43D9A2',
  textPrimary: '#FFFFFF',
  textSecondary: '#8A8A8A',
  tagBackground: '#2A2A2A',
  tagText: '#E0E0E0',
} as const;

export const Spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

export const Radius = {
  card: 20,
  button: 14,
  chip: 8,
  input: 12,
} as const;

export const Type = {
  headline: (size = 28) => ({
    fontSize: size,
    fontWeight: '700' as const,
  }),
  body: (size = 16) => ({
    fontSize: size,
    fontWeight: '400' as const,
  }),
  micro: () => ({
    fontSize: 12,
    fontWeight: '400' as const,
  }),
  label: () => ({
    fontSize: 14,
    fontWeight: '600' as const,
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

- [ ] **Step 2: Create `src/constants/prompts.ts`**

```typescript
export const ALL_PROMPTS: string[] = [
  "What's the most contrarian belief you hold that most people would disagree with?",
  "What's the thing you're working on that you can't stop thinking about?",
  "What's one thing you've changed your mind on in the last year?",
  "What does your ideal collaboration look like day-to-day?",
  "What problem are you most obsessed with solving right now?",
  "What's the best thing you've read or listened to recently?",
  "What's something you're trying to get better at?",
  "What's the project or idea you keep coming back to but haven't started yet?",
  "What would you work on if you knew it couldn't fail?",
  "How do you like to structure your work — are you a sprinter or a marathoner?",
  "What's your biggest current bottleneck?",
  "What's a skill you have that most people don't know about?",
  "What does success look like for you in the next 12 months?",
  "What kind of people bring out the best in you?",
  "What's the most useful framework you use to make decisions?",
  "What rabbit hole have you gone down recently?",
  "What's something you believe about your industry that most insiders wouldn't say out loud?",
  "What's your current morning/work routine?",
  "What are you trying to figure out right now?",
  "What's the conversation you wish someone would start with you?",
];

export function random3Prompts(): string[] {
  return [...ALL_PROMPTS].sort(() => Math.random() - 0.5).slice(0, 3);
}
```

- [ ] **Step 3: Create `src/constants/config.ts`**

```typescript
export const MatchingConfig = {
  weeklyLimit: 3,
  swipeThreshold: 100,
  maxRotationDeg: 15,
} as const;

export const ProfileConfig = {
  maxTags: 10,
  minTags: 3,
  maxBioLength: 300,
  minBioLength: 50,
  maxIntentLength: 200,
  maxNameLength: 30,
} as const;
```

- [ ] **Step 4: Commit**

```bash
git add src/constants
git commit -m "feat: add theme, prompts, and config constants"
```

---

## Task 3 — Models

**Files:**
- Create: `src/models/types.ts`

- [ ] **Step 1: Create `src/models/types.ts`**

```typescript
export type IntentCategory =
  | 'cofounder'
  | 'brainstorm'
  | 'accountability'
  | 'justChat'
  | 'mentorship'
  | 'collaboration';

export const IntentCategoryLabels: Record<IntentCategory, string> = {
  cofounder: 'Looking for a Cofounder',
  brainstorm: 'Brainstorming Partner',
  accountability: 'Accountability Partner',
  justChat: 'Just Chatting',
  mentorship: 'Mentorship',
  collaboration: 'Collaboration',
};

export const IntentCategoryIcons: Record<IntentCategory, string> = {
  cofounder: '🚀',
  brainstorm: '💡',
  accountability: '🎯',
  justChat: '💬',
  mentorship: '🌱',
  collaboration: '🤝',
};

export const ALL_INTENT_CATEGORIES: IntentCategory[] = [
  'cofounder',
  'brainstorm',
  'accountability',
  'justChat',
  'mentorship',
  'collaboration',
];

export interface User {
  id: string;
  name: string;
  profileImageURL: string | null;
  bio: string;
  tags: string[];
  intent: string;
  intentCategory: IntentCategory;
  weeklyMatchCount: number;
  matchedUserIDs: string[];
  passedUserIDs: string[];
  isActive: boolean;
}

export interface Match {
  id: string;
  userIDs: string[];
  createdAt: number; // epoch ms
  conversationID: string;
}

export interface Message {
  id: string;
  senderID: string;
  text: string;
  timestamp: number;
  isPrompt: boolean;
}

export interface Conversation {
  id: string;
  participantIDs: string[];
  lastMessage: string;
  lastMessageTimestamp: number;
  assignedPrompts: string[];
}
```

- [ ] **Step 2: Commit**

```bash
git add src/models
git commit -m "feat: add data model types"
```

---

## Task 4 — Utils

**Files:**
- Create: `src/utils/time.ts`

- [ ] **Step 1: Create `src/utils/time.ts`**

```typescript
export function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// Returns Date object for the next Wednesday at 7pm local time.
// If today is Wednesday and it's before 7pm, returns today at 7pm.
export function nextWednesday7PM(): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 3=Wed
  let daysUntil = (3 - day + 7) % 7;
  if (daysUntil === 0 && now.getHours() >= 19) daysUntil = 7;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntil);
  target.setHours(19, 0, 0, 0);
  return target;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/utils
git commit -m "feat: add time utilities"
```

---

## Task 5 — Service Interfaces + Mock Data

**Files:**
- Create: `src/services/types.ts`
- Create: `src/services/mockData.ts`

- [ ] **Step 1: Create `src/services/types.ts`**

```typescript
import type { Conversation, Match, Message, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): void;
}

export interface MatchingService {
  fetchCandidates(forUser: User): Promise<User[]>;
  // Returns a Match if mutual, null otherwise. Increments the current user's weeklyMatchCount.
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  addConversation(conversation: Conversation): void;
}
```

- [ ] **Step 2: Create `src/services/mockData.ts`**

```typescript
import type { Conversation, Message, User } from '@/src/models/types';
import { ALL_PROMPTS } from '@/src/constants/prompts';

export const seedUsers: User[] = [
  {
    id: 'user_0',
    name: 'Alex',
    profileImageURL: null,
    bio: "Designer turned founder building a mental health app. Obsessed with behavioral psychology and long-distance running. Previously led design at a Series B startup.",
    tags: ['Design', 'Startups', 'Psychology', 'Fitness', 'Mindset'],
    intent: 'Looking for a technical cofounder with backend experience',
    intentCategory: 'cofounder',
    weeklyMatchCount: 0,
    matchedUserIDs: ['user_2'],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_1',
    name: 'Jordan',
    profileImageURL: null,
    bio: 'ML engineer at a Series A. Building a tool to make legal contracts understandable to non-lawyers. Big believer in compound learning.',
    tags: ['AI', 'Startups', 'Writing', 'Productivity', 'Psychology'],
    intent: 'Looking for a design-minded cofounder or early advisor',
    intentCategory: 'cofounder',
    weeklyMatchCount: 1,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_2',
    name: 'Sam',
    profileImageURL: null,
    bio: 'Indie hacker, 3 profitable products. Currently working on an AI writing tool. Distribution matters more than product 90% of the time.',
    tags: ['AI', 'Marketing', 'Writing', 'Startups', 'Productivity'],
    intent: 'Want to trade notes weekly with another operator',
    intentCategory: 'accountability',
    weeklyMatchCount: 0,
    matchedUserIDs: ['user_0'],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_3',
    name: 'Riley',
    profileImageURL: null,
    bio: 'VC-backed founder, first company failed, second getting traction. Philosophy major who somehow ended up in tech.',
    tags: ['Philosophy', 'Startups', 'Leadership', 'Mindset', 'Investing'],
    intent: 'Brainstorming partner for a new category in B2B SaaS',
    intentCategory: 'brainstorm',
    weeklyMatchCount: 2,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_4',
    name: 'Morgan',
    profileImageURL: null,
    bio: 'Growth lead at a unicorn, thinking about going independent. Obsessed with retention mechanics and community-led growth.',
    tags: ['Marketing', 'Startups', 'Meditation', 'Psychology', 'Leadership'],
    intent: 'Just want interesting conversations with interesting people',
    intentCategory: 'justChat',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_5',
    name: 'Casey',
    profileImageURL: null,
    bio: '10 years in product, now advising early-stage startups. Happy to mentor founders trying to figure out product-market fit.',
    tags: ['Startups', 'Leadership', 'Productivity', 'Design', 'Mindset'],
    intent: 'Open to mentoring 1-2 early founders',
    intentCategory: 'mentorship',
    weeklyMatchCount: 1,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_6',
    name: 'Drew',
    profileImageURL: null,
    bio: 'Full-stack engineer, previously CTO at an acquired startup. Now consulting and building small tools. Into Web3 infrastructure.',
    tags: ['Web3', 'AI', 'Startups', 'Investing', 'Creativity'],
    intent: 'Looking for a product-minded cofounder for a Web3 idea',
    intentCategory: 'cofounder',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_7',
    name: 'Taylor',
    profileImageURL: null,
    bio: 'Researcher turned entrepreneur. Working on biotech + AI intersection. Think often about how incentive structures shape behavior.',
    tags: ['AI', 'Writing', 'Philosophy', 'Psychology', 'Investing'],
    intent: 'Collaborate on research or early-stage science startups',
    intentCategory: 'collaboration',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_8',
    name: 'Quinn',
    profileImageURL: null,
    bio: 'Creative director gone rogue. Running a boutique studio. Obsessed with brand strategy and cultural moments.',
    tags: ['Design', 'Marketing', 'Creativity', 'Writing', 'Leadership'],
    intent: 'Brainstorming partner for a creative agency spinoff',
    intentCategory: 'brainstorm',
    weeklyMatchCount: 3,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
  {
    id: 'user_9',
    name: 'Avery',
    profileImageURL: null,
    bio: 'Angel investor, 40+ checks. Mostly pre-seed B2B SaaS. Write a weekly newsletter on startup patterns.',
    tags: ['Investing', 'Startups', 'Leadership', 'Productivity', 'Writing'],
    intent: 'Happy to advise or co-invest with other angels',
    intentCategory: 'mentorship',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  },
];

export const seedConversations: Conversation[] = [
  {
    id: 'conv_0',
    participantIDs: ['user_0', 'user_2'],
    lastMessage: "That's a great point about distribution.",
    lastMessageTimestamp: Date.now() - 3600 * 1000,
    assignedPrompts: ALL_PROMPTS.slice(0, 3),
  },
];

export const seedMessages: Record<string, Message[]> = {
  conv_0: [
    {
      id: 'msg_0',
      senderID: 'user_2',
      text: 'Hey! Excited to connect. Your work on the mental health app sounds fascinating.',
      timestamp: Date.now() - 7200 * 1000,
      isPrompt: false,
    },
    {
      id: 'msg_1',
      senderID: 'user_0',
      text: "Thanks! I've been following the indie hacker space closely. Love what you've built.",
      timestamp: Date.now() - 6000 * 1000,
      isPrompt: false,
    },
    {
      id: 'msg_2',
      senderID: 'user_2',
      text: "That's a great point about distribution.",
      timestamp: Date.now() - 3600 * 1000,
      isPrompt: false,
    },
  ],
};
```

- [ ] **Step 3: Commit**

```bash
git add src/services/types.ts src/services/mockData.ts
git commit -m "feat: add service interfaces and seed mock data"
```

---

## Task 6 — Mock Service Implementations

**Files:**
- Create: `src/services/mockAuth.ts`
- Create: `src/services/mockMatching.ts`
- Create: `src/services/mockMessaging.ts`

- [ ] **Step 1: Create `src/services/mockAuth.ts`**

```typescript
import type { User } from '@/src/models/types';
import type { AuthService } from './types';
import { seedUsers } from './mockData';

export class MockAuth implements AuthService {
  private users: User[];
  private current: User | null = null;

  constructor(users: User[] = seedUsers) {
    this.users = [...users];
  }

  getCurrentUser(): User | null {
    return this.current;
  }

  async signIn(): Promise<User> {
    const user = this.current ?? this.users[0];
    this.current = user;
    return user;
  }

  updateCurrentUser(user: User): void {
    this.current = user;
    const idx = this.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) this.users[idx] = user;
    else this.users.unshift(user);
  }
}
```

- [ ] **Step 2: Create `src/services/mockMatching.ts`**

```typescript
import type { Match, User } from '@/src/models/types';
import { random3Prompts } from '@/src/constants/prompts';
import type { MatchingService } from './types';
import { seedUsers } from './mockData';

type Action = 'like' | 'pass';

export class MockMatching implements MatchingService {
  private users: User[];
  private swipes: Map<string, Map<string, Action>> = new Map();
  private newConversationIDs: string[] = [];

  constructor(users: User[] = seedUsers) {
    this.users = [...users];
    for (const u of this.users) {
      const m = new Map<string, Action>();
      u.matchedUserIDs.forEach((id) => m.set(id, 'like'));
      u.passedUserIDs.forEach((id) => m.set(id, 'pass'));
      this.swipes.set(u.id, m);
    }
  }

  async fetchCandidates(forUser: User): Promise<User[]> {
    const excluded = new Set<string>([forUser.id, ...forUser.matchedUserIDs, ...forUser.passedUserIDs]);
    return this.users
      .filter((u) => !excluded.has(u.id) && u.isActive)
      .sort((a, b) => this.score(b, forUser) - this.score(a, forUser));
  }

  async swipeRight(candidateID: string, currentUserID: string): Promise<Match | null> {
    this.recordSwipe(currentUserID, candidateID, 'like');
    this.bumpMatchCount(currentUserID);

    const candidateLikedMe = this.swipes.get(candidateID)?.get(currentUserID) === 'like';
    if (!candidateLikedMe) return null;

    const convID = `conv_${Math.random().toString(36).slice(2, 10)}`;
    this.newConversationIDs.push(convID);
    return {
      id: `match_${Math.random().toString(36).slice(2, 10)}`,
      userIDs: [currentUserID, candidateID],
      createdAt: Date.now(),
      conversationID: convID,
    };
  }

  async swipeLeft(candidateID: string, currentUserID: string): Promise<void> {
    this.recordSwipe(currentUserID, candidateID, 'pass');
    const idx = this.users.findIndex((u) => u.id === currentUserID);
    if (idx >= 0) {
      this.users[idx] = { ...this.users[idx], passedUserIDs: [...this.users[idx].passedUserIDs, candidateID] };
    }
  }

  private recordSwipe(swiperID: string, targetID: string, action: Action) {
    if (!this.swipes.has(swiperID)) this.swipes.set(swiperID, new Map());
    this.swipes.get(swiperID)!.set(targetID, action);
  }

  private bumpMatchCount(userID: string) {
    const idx = this.users.findIndex((u) => u.id === userID);
    if (idx >= 0) {
      this.users[idx] = { ...this.users[idx], weeklyMatchCount: this.users[idx].weeklyMatchCount + 1 };
    }
  }

  private score(candidate: User, current: User): number {
    const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
    let s = shared * 10;
    if (candidate.intentCategory === current.intentCategory) s += 5;
    return s;
  }

  // For ServicesContext to wire conversation creation on mutual match.
  consumePendingConversationIDs(): string[] {
    const out = [...this.newConversationIDs];
    this.newConversationIDs = [];
    return out;
  }

  generatePrompts(): string[] {
    return random3Prompts();
  }
}
```

- [ ] **Step 3: Create `src/services/mockMessaging.ts`**

```typescript
import type { Conversation, Message } from '@/src/models/types';
import type { MessagingService } from './types';
import { seedConversations, seedMessages } from './mockData';

export class MockMessaging implements MessagingService {
  private conversations: Conversation[];
  private messages: Map<string, Message[]>;

  constructor(
    conversations: Conversation[] = seedConversations,
    messages: Record<string, Message[]> = seedMessages,
  ) {
    this.conversations = [...conversations];
    this.messages = new Map(Object.entries(messages).map(([k, v]) => [k, [...v]]));
  }

  async fetchConversations(userID: string): Promise<Conversation[]> {
    return this.conversations
      .filter((c) => c.participantIDs.includes(userID))
      .sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);
  }

  async fetchMessages(conversationID: string): Promise<Message[]> {
    const msgs = this.messages.get(conversationID) ?? [];
    return [...msgs].sort((a, b) => a.timestamp - b.timestamp);
  }

  async sendMessage(text: string, conversationID: string, senderID: string): Promise<Message> {
    const msg: Message = {
      id: `msg_${Math.random().toString(36).slice(2, 10)}`,
      senderID,
      text,
      timestamp: Date.now(),
      isPrompt: false,
    };
    if (!this.messages.has(conversationID)) this.messages.set(conversationID, []);
    this.messages.get(conversationID)!.push(msg);

    const idx = this.conversations.findIndex((c) => c.id === conversationID);
    if (idx >= 0) {
      this.conversations[idx] = {
        ...this.conversations[idx],
        lastMessage: text,
        lastMessageTimestamp: Date.now(),
      };
    }
    return msg;
  }

  addConversation(conversation: Conversation): void {
    if (this.conversations.some((c) => c.id === conversation.id)) return;
    this.conversations.unshift(conversation);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/services
git commit -m "feat: add mock service implementations"
```

---

## Task 7 — Services Context Provider

**Files:**
- Create: `src/services/ServicesContext.tsx`

- [ ] **Step 1: Create `src/services/ServicesContext.tsx`**

```typescript
import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import type { Conversation, User } from '@/src/models/types';
import type { AuthService, MatchingService, MessagingService } from './types';
import { MockAuth } from './mockAuth';
import { MockMatching } from './mockMatching';
import { MockMessaging } from './mockMessaging';
import { seedConversations, seedMessages, seedUsers } from './mockData';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
  // Helper: when matching service produces a Match, the caller invokes this
  // to seed the conversation in the messaging service.
  createConversationForMatch(participantIDs: string[], conversationID: string, prompts: string[]): void;
  // For the discover screen — exposes the matching service's seed users so
  // overlay can look up partner profile by ID without re-querying.
  allUsers: User[];
}

const ServicesCtx = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const authRef = useRef<MockAuth>(new MockAuth());
  const matchingRef = useRef<MockMatching>(new MockMatching());
  const messagingRef = useRef<MockMessaging>(
    new MockMessaging(seedConversations, seedMessages),
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const value = useMemo<ServicesValue>(
    () => ({
      auth: authRef.current,
      matching: matchingRef.current,
      messaging: messagingRef.current,
      currentUser,
      setCurrentUser,
      createConversationForMatch: (participantIDs, conversationID, prompts) => {
        const conv: Conversation = {
          id: conversationID,
          participantIDs,
          lastMessage: '',
          lastMessageTimestamp: Date.now(),
          assignedPrompts: prompts,
        };
        messagingRef.current.addConversation(conv);
      },
      allUsers: seedUsers,
    }),
    [currentUser],
  );

  return <ServicesCtx.Provider value={value}>{children}</ServicesCtx.Provider>;
}

export function useServices(): ServicesValue {
  const v = useContext(ServicesCtx);
  if (!v) throw new Error('useServices must be used inside <ServicesProvider>');
  return v;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/ServicesContext.tsx
git commit -m "feat: add services context provider"
```

---

## Task 8 — Reusable Components

**Files:**
- Create: `src/components/TagChip.tsx`
- Create: `src/components/Avatar.tsx`
- Create: `src/components/PrimaryButton.tsx`
- Create: `src/components/FlowWrap.tsx`

- [ ] **Step 1: Create `src/components/TagChip.tsx`**

```typescript
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
}

export function TagChip({ tag, onRemove }: Props) {
  return (
    <View style={styles.chip}>
      <Text style={styles.tag}>{tag}</Text>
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
    backgroundColor: Colors.tagBackground,
    borderRadius: Radius.chip,
    gap: 4,
  },
  tag: { ...Type.micro(), color: Colors.tagText },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.textSecondary, fontSize: 14, fontWeight: '700' },
});
```

- [ ] **Step 2: Create `src/components/Avatar.tsx`**

```typescript
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  name: string;
  size?: number;
}

export function Avatar({ name, size = 44 }: Props) {
  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'rgba(108, 99, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: Colors.accent, fontWeight: '700' },
});
```

- [ ] **Step 3: Create `src/components/PrimaryButton.tsx`**

```typescript
import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'filled' | 'outlined';
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  variant = 'filled',
}: Props) {
  const isOutlined = variant === 'outlined';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        isOutlined
          ? styles.outlined
          : disabled
          ? styles.filledDisabled
          : styles.filled,
        pressed && !disabled && { opacity: 0.8 },
      ]}>
      <Text
        style={[
          styles.label,
          { color: isOutlined ? Colors.accent : '#FFFFFF' },
        ]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { backgroundColor: Colors.accent },
  filledDisabled: { backgroundColor: Colors.textSecondary },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.accent,
  },
  label: { ...Type.label() },
});
```

- [ ] **Step 4: Create `src/components/FlowWrap.tsx`**

```typescript
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface Props {
  children: React.ReactNode;
  spacing?: number;
}

// Simple horizontal wrap using flex-wrap. Each child wraps to a new line
// when it overflows the container width.
export function FlowWrap({ children, spacing = 8 }: Props) {
  const items = React.Children.toArray(children);
  return (
    <View style={[styles.wrap, { gap: spacing }]}>
      {items.map((child, i) => (
        <View key={i}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
```

- [ ] **Step 5: Commit**

```bash
git add src/components
git commit -m "feat: add reusable components (TagChip, Avatar, PrimaryButton, FlowWrap)"
```

---

## Task 9 — Onboarding Hook

**Files:**
- Create: `src/features/onboarding/useOnboarding.ts`

- [ ] **Step 1: Create `src/features/onboarding/useOnboarding.ts`**

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { IntentCategory } from '@/src/models/types';

const KEY = 'onboarding_v1';

export interface OnboardingState {
  name: string;
  tags: string[];
  intentCategory: IntentCategory | null;
  intent: string;
  bio: string;
}

const initial: OnboardingState = {
  name: '',
  tags: [],
  intentCategory: null,
  intent: '',
  bio: '',
};

export function useOnboarding() {
  const [state, setState] = useState<OnboardingState>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setState({ ...initial, ...JSON.parse(raw) });
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const update = useCallback((patch: Partial<OnboardingState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const reset = useCallback(async () => {
    setState(initial);
    await AsyncStorage.removeItem(KEY);
  }, []);

  return { state, update, reset, loaded };
}

export const ONBOARDING_DONE_KEY = 'hasCompletedOnboarding_v1';

export async function markOnboardingDone() {
  await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1');
}

export async function readOnboardingDone(): Promise<boolean> {
  const v = await AsyncStorage.getItem(ONBOARDING_DONE_KEY);
  return v === '1';
}
```

- [ ] **Step 2: Commit**

```bash
git add src/features/onboarding
git commit -m "feat: add onboarding state hook with AsyncStorage"
```

---

## Task 10 — Root Layout + Splash Redirect

**Files:**
- Modify: `app/_layout.tsx`
- Create: `app/index.tsx`

- [ ] **Step 1: Replace `app/_layout.tsx`**

```typescript
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { ServicesProvider } from '@/src/services/ServicesContext';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ServicesProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0A0A0A' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" options={{ headerShown: true, headerStyle: { backgroundColor: '#0A0A0A' }, headerTintColor: '#FFFFFF' }} />
        </Stack>
        <StatusBar style="light" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}
```

- [ ] **Step 2: Create `app/index.tsx` (splash redirect)**

```typescript
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/src/constants/theme';
import { readOnboardingDone } from '@/src/features/onboarding/useOnboarding';
import { useServices } from '@/src/services/ServicesContext';

export default function Index() {
  const router = useRouter();
  const { auth, setCurrentUser } = useServices();

  useEffect(() => {
    (async () => {
      const done = await readOnboardingDone();
      if (done) {
        const user = await auth.signIn();
        setCurrentUser(user);
        router.replace('/(tabs)/discover');
      } else {
        router.replace('/onboarding/welcome');
      }
    })();
  }, [auth, router, setCurrentUser]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={Colors.accent} />
    </View>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/_layout.tsx app/index.tsx
git commit -m "feat: add root layout with services provider and splash redirect"
```

---

## Task 11 — Onboarding Routes

**Files:**
- Create: `app/onboarding/_layout.tsx`
- Create: `app/onboarding/welcome.tsx`
- Create: `app/onboarding/name.tsx`
- Create: `app/onboarding/tags.tsx`
- Create: `app/onboarding/intent.tsx`
- Create: `app/onboarding/bio.tsx`
- Create: `app/onboarding/preview.tsx`

- [ ] **Step 1: Create `app/onboarding/_layout.tsx`**

```typescript
import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0A0A0A' },
        animation: 'slide_from_right',
      }}
    />
  );
}
```

- [ ] **Step 2: Create `app/onboarding/welcome.tsx`**

```typescript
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
```

- [ ] **Step 3: Create `app/onboarding/name.tsx`**

```typescript
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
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

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={1} />
      <Text style={styles.title}>What's your name?</Text>
      <View style={styles.avatarRow}>
        <View style={styles.avatarPlaceholder}>
          <Text style={styles.cameraIcon}>📷</Text>
        </View>
      </View>
      <Text style={styles.micro}>People are 4x more likely to connect when they can see who they're talking to.</Text>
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
  avatarPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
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
```

> **Important:** This file references `OnboardingProgress` which is created in Step 4 below. Don't skip ahead.

- [ ] **Step 4: Create `src/features/onboarding/OnboardingProgress.tsx`**

```typescript
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  step: number; // 1..5 — name=1, tags=2, intent=3, bio=4, preview=5
}

const TOTAL = 5;

export function OnboardingProgress({ step }: Props) {
  // Always cap at 95% during onboarding. Submit navigates away before 100% would render.
  const pct = Math.min(step / TOTAL, 0.95);
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 3, backgroundColor: Colors.surface2, marginVertical: 6 },
  fill: { height: 3, backgroundColor: Colors.accent },
});
```

- [ ] **Step 5: Create `app/onboarding/tags.tsx`**

```typescript
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowWrap } from '@/src/components/FlowWrap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

const SUGGESTIONS = [
  'Mindset', 'Philosophy', 'AI', 'Startups', 'Fitness', 'Writing',
  'Investing', 'Meditation', 'Design', 'Marketing', 'Psychology',
  'Productivity', 'Web3', 'Leadership', 'Creativity',
];

export default function Tags() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const [input, setInput] = useState('');
  const isValid = state.tags.length >= ProfileConfig.minTags;

  const addTag = (raw: string) => {
    const t = raw.trim();
    if (!t || state.tags.includes(t) || state.tags.length >= ProfileConfig.maxTags) return;
    update({ tags: [...state.tags, t] });
    setInput('');
  };

  const removeTag = (t: string) => update({ tags: state.tags.filter((x) => x !== t) });

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={2} />
      <ScrollView contentContainerStyle={styles.scrollPad}>
        <Text style={styles.title}>What are you into?</Text>
        <Text style={styles.micro}>Be specific. 'AI x healthcare' beats 'technology'</Text>

        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => addTag(input)}
            placeholder="Add a tag"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            returnKeyType="done"
          />
          <Pressable onPress={() => addTag(input)}>
            <Text style={styles.addBtn}>Add</Text>
          </Pressable>
        </View>

        <Text style={styles.counter}>{state.tags.length}/{ProfileConfig.maxTags} tags</Text>

        <FlowWrap>
          {state.tags.map((t) => (
            <TagChip key={t} tag={t} onRemove={() => removeTag(t)} />
          ))}
        </FlowWrap>

        {state.tags.length >= 3 && (
          <Text style={styles.affirmation}>You're exactly the kind of person this is built for.</Text>
        )}

        <Text style={[styles.micro, { marginTop: Spacing.sm }]}>Popular tags</Text>
        <FlowWrap>
          {SUGGESTIONS.filter((s) => !state.tags.includes(s)).map((s) => (
            <Pressable key={s} onPress={() => addTag(s)}>
              <TagChip tag={s} />
            </Pressable>
          ))}
        </FlowWrap>

        <View style={{ height: Spacing.lg }} />
        <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/intent')} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  scrollPad: { paddingBottom: Spacing.lg, gap: Spacing.xs },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    paddingHorizontal: 14, marginTop: Spacing.sm,
  },
  input: { flex: 1, ...Type.body(), color: Colors.textPrimary, paddingVertical: 14 },
  addBtn: { ...Type.label(), color: Colors.accent, paddingHorizontal: 8 },
  counter: { ...Type.micro(), color: Colors.textSecondary, marginTop: Spacing.xs },
  affirmation: { ...Type.micro(), color: Colors.success, marginTop: Spacing.xs },
});
```

- [ ] **Step 6: Create `app/onboarding/intent.tsx`**

```typescript
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import {
  ALL_INTENT_CATEGORIES,
  IntentCategoryIcons,
  IntentCategoryLabels,
  type IntentCategory,
} from '@/src/models/types';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Intent() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const isValid = !!state.intentCategory;

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={3} />
      <ScrollView contentContainerStyle={styles.scrollPad}>
        <Text style={styles.title}>What are you here for?</Text>
        <Text style={styles.micro}>This sets the tone for your matches. Be honest.</Text>
        {ALL_INTENT_CATEGORIES.map((cat) => (
          <IntentCard key={cat} cat={cat} selected={state.intentCategory === cat} onPress={() => update({ intentCategory: cat })} />
        ))}
        <Text style={[styles.label, { marginTop: Spacing.sm }]}>Anything specific? (optional)</Text>
        <TextInput
          value={state.intent}
          onChangeText={(t) => update({ intent: t.slice(0, ProfileConfig.maxIntentLength) })}
          placeholder="e.g., a technical cofounder for my health app…"
          placeholderTextColor={Colors.textSecondary}
          style={styles.input}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.counterRight}>{state.intent.length}/{ProfileConfig.maxIntentLength}</Text>
        <View style={{ height: Spacing.lg }} />
        <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/bio')} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}

function IntentCard({ cat, selected, onPress }: { cat: IntentCategory; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.card, selected && styles.cardSelected]}>
      <Text style={styles.icon}>{IntentCategoryIcons[cat]}</Text>
      <Text style={[styles.cardLabel, selected && { color: '#FFFFFF' }]}>{IntentCategoryLabels[cat]}</Text>
      {selected && <Text style={styles.check}>✓</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  scrollPad: { paddingBottom: Spacing.lg, gap: Spacing.xs },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  label: { ...Type.label(), color: Colors.textSecondary },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, marginTop: Spacing.xs,
    borderWidth: 1.5, borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  icon: { fontSize: 22 },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
  input: {
    ...Type.body(), color: Colors.textPrimary,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, minHeight: 80,
  },
  counterRight: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'right' },
});
```

- [ ] **Step 7: Create `app/onboarding/bio.tsx`**

```typescript
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Bio() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const isValid = state.bio.trim().length >= ProfileConfig.minBioLength;
  const remaining = ProfileConfig.maxBioLength - state.bio.length;

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={4} />
      <Text style={styles.title}>Who are you and what are you working on?</Text>
      <Text style={styles.urgent}>This is the part most people skip. Don't.</Text>
      <TextInput
        value={state.bio}
        onChangeText={(t) => update({ bio: t.slice(0, ProfileConfig.maxBioLength) })}
        placeholder="e.g., I'm a designer turned founder building a mental health app…"
        placeholderTextColor={Colors.textSecondary}
        style={styles.input}
        multiline
        textAlignVertical="top"
      />
      <View style={styles.row}>
        {state.bio.trim().length < ProfileConfig.minBioLength && (
          <Text style={styles.warn}>Minimum {ProfileConfig.minBioLength} characters</Text>
        )}
        <View style={{ flex: 1 }} />
        <Text style={[styles.micro, remaining < 50 && { color: Colors.accentSecondary }]}>{remaining}</Text>
      </View>
      <Text style={styles.micro}>This is your hook. What would make someone want to match with you?</Text>
      <View style={styles.spacer} />
      <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/preview')} disabled={!isValid} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  urgent: { ...Type.micro(), color: Colors.accentSecondary, marginTop: Spacing.xs },
  input: {
    ...Type.body(), color: Colors.textPrimary,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, minHeight: 180, marginTop: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  warn: { ...Type.micro(), color: Colors.accentSecondary },
  micro: { ...Type.micro(), color: Colors.textSecondary, marginTop: 4 },
  spacer: { flex: 1 },
});
```

- [ ] **Step 8: Create `app/onboarding/preview.tsx`**

```typescript
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import { useOnboarding, markOnboardingDone } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';
import type { User } from '@/src/models/types';

export default function Preview() {
  const router = useRouter();
  const { state, reset } = useOnboarding();
  const { auth, setCurrentUser } = useServices();

  const previewUser: User = {
    id: 'preview',
    name: state.name,
    profileImageURL: null,
    bio: state.bio,
    tags: state.tags,
    intent: state.intent,
    intentCategory: state.intentCategory ?? 'justChat',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  };

  const submit = async () => {
    const real: User = { ...previewUser, id: `user_${Math.random().toString(36).slice(2, 10)}` };
    auth.updateCurrentUser(real);
    setCurrentUser(real);
    await markOnboardingDone();
    await reset();
    router.replace('/(tabs)/discover');
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={5} />
      <Text style={styles.helper}>This is how you'll appear to others</Text>
      <View style={styles.cardWrap}>
        <DiscoverCard user={previewUser} />
      </View>
      <Text style={styles.cue}>People with complete profiles get 3x more matches.</Text>
      <View style={{ flex: 1 }} />
      <View style={{ gap: Spacing.xs }}>
        <PrimaryButton title="Looks good →" onPress={submit} />
        <PrimaryButton title="Edit" onPress={() => router.back()} variant="outlined" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  helper: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'center', marginVertical: Spacing.sm },
  cardWrap: { },
  cue: { ...Type.micro(), color: Colors.accent, textAlign: 'center', marginTop: Spacing.sm },
});
```

- [ ] **Step 9: Commit**

```bash
git add app/onboarding src/features/onboarding/OnboardingProgress.tsx
git commit -m "feat: add onboarding flow (welcome through preview)"
```

---

## Task 12 — DiscoverCard Component

**Files:**
- Create: `src/features/discover/DiscoverCard.tsx`

- [ ] **Step 1: Create `src/features/discover/DiscoverCard.tsx`**

```typescript
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { IntentCategoryLabels, type User } from '@/src/models/types';

interface Props {
  user: User;
}

export function DiscoverCard({ user }: Props) {
  const visibleTags = user.tags.slice(0, 5);
  const extra = user.tags.length - visibleTags.length;

  return (
    <View style={styles.card}>
      <View style={styles.photo}>
        <Avatar name={user.name} size={100} />
      </View>
      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={styles.name}>{user.name}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{IntentCategoryLabels[user.intentCategory]}</Text>
          </View>
        </View>
        <Text style={styles.bio} numberOfLines={3}>
          {user.bio}
        </Text>
        <FlowWrap spacing={6}>
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
          {extra > 0 && <Text style={styles.more}>+{extra} more</Text>}
        </FlowWrap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  photo: {
    height: 320,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: Spacing.sm, gap: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { ...Type.headline(22), color: Colors.textPrimary, flex: 1 },
  badge: {
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.chip,
  },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(14), color: Colors.textSecondary },
  more: { ...Type.micro(), color: Colors.textSecondary, alignSelf: 'center' },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/features/discover/DiscoverCard.tsx
git commit -m "feat: add DiscoverCard component"
```

---

## Task 13 — Swipe Deck (Reanimated + Gesture Handler)

**Files:**
- Create: `src/features/discover/SwipeDeck.tsx`

- [ ] **Step 1: Create `src/features/discover/SwipeDeck.tsx`**

```typescript
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DiscoverCard } from './DiscoverCard';
import { MatchingConfig } from '@/src/constants/config';
import type { User } from '@/src/models/types';

interface Props {
  candidates: User[];
  currentIndex: number;
  onSwipeRight: () => void;
  onSwipeLeft: () => void;
}

export function SwipeDeck({ candidates, currentIndex, onSwipeRight, onSwipeLeft }: Props) {
  const { width: SCREEN_W } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  // Reset shared values when the top card changes (after a swipe).
  useEffect(() => {
    x.value = 0;
    y.value = 0;
  }, [currentIndex, x, y]);

  const top = candidates[currentIndex];
  const next = candidates[currentIndex + 1];
  const third = candidates[currentIndex + 2];

  const animStyle = useAnimatedStyle(() => {
    const rot = interpolate(
      x.value,
      [-SCREEN_W, 0, SCREEN_W],
      [-MatchingConfig.maxRotationDeg, 0, MatchingConfig.maxRotationDeg],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateX: x.value },
        { translateY: y.value },
        { rotate: `${rot}deg` },
      ],
    };
  });

  const connectStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, 80], [0, 1], Extrapolation.CLAMP),
  }));
  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-80, 0], [1, 0], Extrapolation.CLAMP),
  }));

  const flyOff = (right: boolean) => {
    'worklet';
    x.value = withTiming(right ? SCREEN_W * 1.5 : -SCREEN_W * 1.5, { duration: 250 });
    runOnJS(triggerSwipe)(right);
  };

  const triggerSwipe = (right: boolean) => {
    Haptics.impactAsync(right ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    if (right) onSwipeRight();
    else onSwipeLeft();
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    })
    .onEnd(() => {
      if (Math.abs(x.value) > MatchingConfig.swipeThreshold) {
        flyOff(x.value > 0);
      } else {
        x.value = withSpring(0);
        y.value = withSpring(0);
      }
    });

  if (!top) return null;

  return (
    <View style={styles.deck}>
      {third && (
        <View style={[styles.layer, { transform: [{ scale: 0.9 }, { translateY: 24 }] }]}>
          <DiscoverCard user={third} />
        </View>
      )}
      {next && (
        <View style={[styles.layer, { transform: [{ scale: 0.95 }, { translateY: 12 }] }]}>
          <DiscoverCard user={next} />
        </View>
      )}
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.layer, animStyle]}>
          <DiscoverCard user={top} />
          <Animated.View style={[styles.labelLeft, connectStyle]}>
            <View style={styles.connectBox}>
              <Animated.Text style={styles.connectText}>CONNECT</Animated.Text>
            </View>
          </Animated.View>
          <Animated.View style={[styles.labelRight, passStyle]}>
            <View style={styles.passBox}>
              <Animated.Text style={styles.passText}>PASS</Animated.Text>
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1, justifyContent: 'center' },
  layer: { position: 'absolute', left: 16, right: 16 },
  labelLeft: { position: 'absolute', top: 16, left: 16, transform: [{ rotate: '-15deg' }] },
  labelRight: { position: 'absolute', top: 16, right: 16, transform: [{ rotate: '15deg' }] },
  connectBox: { borderWidth: 3, borderColor: '#43D9A2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  connectText: { color: '#43D9A2', fontSize: 22, fontWeight: '900' },
  passBox: { borderWidth: 3, borderColor: '#FF6584', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  passText: { color: '#FF6584', fontSize: 22, fontWeight: '900' },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/features/discover/SwipeDeck.tsx
git commit -m "feat: add swipe deck with reanimated gestures"
```

---

## Task 14 — Discover Hook + Screen + Overlays

**Files:**
- Create: `src/features/discover/useDiscover.ts`
- Create: `src/features/discover/MatchSuccessOverlay.tsx`
- Create: `src/features/discover/MatchLimitView.tsx`
- Create: `app/(tabs)/discover.tsx`

- [ ] **Step 1: Create `src/features/discover/useDiscover.ts`**

```typescript
import { useEffect, useState } from 'react';
import type { Match, User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { random3Prompts } from '@/src/constants/prompts';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser, createConversationForMatch } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    matching.fetchCandidates(currentUser).then((c) => {
      setCandidates(c);
      setLoading(false);
    });
  }, [currentUser, matching]);

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    setWeekly((w) => w + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      createConversationForMatch(match.userIDs, match.conversationID, random3Prompts());
      setNewMatch(match);
    }
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
  };

  return {
    candidates, index, weekly, newMatch, loading,
    isAtLimit, isDeckEmpty,
    swipeRight, swipeLeft,
    dismissMatch: () => setNewMatch(null),
  };
}
```

- [ ] **Step 2: Create `src/features/discover/MatchSuccessOverlay.tsx`**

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

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <Text style={styles.title}>🎉 You matched!</Text>
          {partner && (
            <>
              <View style={styles.avatarRow}>
                <Avatar name="You" size={80} />
                <Text style={styles.heart}>♥</Text>
                <Avatar name={partner.name} size={80} />
              </View>
              <Text style={styles.sub}>You matched with {partner.name}!</Text>
            </>
          )}
          <View style={{ height: Spacing.sm }} />
          <PrimaryButton title="Keep Swiping" onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  content: { width: '100%', gap: Spacing.sm, alignItems: 'center' },
  title: { ...Type.headline(32), color: Colors.textPrimary, textAlign: 'center' },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  heart: { color: Colors.accentSecondary, fontSize: 32 },
  sub: { ...Type.headline(20), color: Colors.textPrimary, textAlign: 'center', marginTop: Spacing.sm },
});
```

- [ ] **Step 3: Create `src/features/discover/MatchLimitView.tsx`**

```typescript
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { formatCountdown, nextWednesday7PM } from '@/src/utils/time';

export function MatchLimitView() {
  const [remaining, setRemaining] = useState(nextWednesday7PM().getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(() => setRemaining(nextWednesday7PM().getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <View style={styles.root}>
      <Text style={styles.lock}>🔒</Text>
      <Text style={styles.title}>3/3 matches this week</Text>
      <Text style={styles.body}>Quality over quantity. Your matches are waiting in Connections.</Text>
      <Text style={styles.micro}>Resets in</Text>
      <Text style={styles.timer}>{formatCountdown(remaining)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  lock: { fontSize: 60 },
  title: { ...Type.headline(24), color: Colors.textPrimary },
  body: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  timer: { ...Type.headline(28), color: Colors.accent, fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 4: Create `app/(tabs)/discover.tsx`**

```typescript
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
import { MatchSuccessOverlay } from '@/src/features/discover/MatchSuccessOverlay';
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
import { useDiscover } from '@/src/features/discover/useDiscover';
import { useServices } from '@/src/services/ServicesContext';

export default function DiscoverScreen() {
  const { currentUser, allUsers } = useServices();
  const d = useDiscover();

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Discover</Text>
        <Text style={styles.counter}>{d.weekly}/{MatchingConfig.weeklyLimit}</Text>
      </View>
      {d.loading ? (
        <View style={styles.center}><ActivityIndicator color={Colors.accent} /></View>
      ) : d.isAtLimit ? (
        <MatchLimitView />
      ) : d.isDeckEmpty ? (
        <View style={styles.center}>
          <Text style={styles.empty}>Check back soon</Text>
          <Text style={styles.emptySub}>New people join every week. Try updating your tags to expand your reach.</Text>
        </View>
      ) : (
        <>
          <SwipeDeck
            candidates={d.candidates}
            currentIndex={d.index}
            onSwipeRight={d.swipeRight}
            onSwipeLeft={d.swipeLeft}
          />
          <View style={styles.actions}>
            <CircleBtn icon="×" color={Colors.accentSecondary} onPress={() => { Haptics.impactAsync(); d.swipeLeft(); }} />
            <CircleBtn icon="♥" color={Colors.success} onPress={() => { Haptics.impactAsync(); d.swipeRight(); }} />
          </View>
        </>
      )}
      {d.newMatch && currentUser && (
        <MatchSuccessOverlay
          match={d.newMatch}
          allUsers={allUsers}
          currentUserID={currentUser.id}
          onDismiss={d.dismissMatch}
        />
      )}
    </SafeAreaView>
  );
}

function CircleBtn({ icon, color, onPress }: { icon: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.circle, { shadowColor: color }]}>
      <Text style={[styles.circleIcon, { color }]}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, paddingTop: Spacing.sm },
  title: { ...Type.headline(24), color: Colors.textPrimary, flex: 1 },
  counter: { ...Type.micro(), color: Colors.textSecondary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  empty: { ...Type.headline(22), color: Colors.textPrimary },
  emptySub: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg, paddingBottom: Spacing.lg },
  circle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 4,
  },
  circleIcon: { fontSize: 26, fontWeight: '700' },
});
```

- [ ] **Step 5: Commit**

```bash
git add src/features/discover app/(tabs)/discover.tsx
git commit -m "feat: add discover screen, hook, and match overlays"
```

---

## Task 15 — Tabs Layout + Connections + Profile

**Files:**
- Create: `app/(tabs)/_layout.tsx` (replaces template version)
- Create: `app/(tabs)/connections.tsx`
- Create: `app/(tabs)/profile.tsx`
- Create: `src/features/conversations/ConversationRow.tsx`

- [ ] **Step 1: Replace `app/(tabs)/_layout.tsx`**

```typescript
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { Colors } from '@/src/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.surface2 },
      }}>
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>🔥</Text>,
        }}
      />
      <Tabs.Screen
        name="connections"
        options={{
          title: 'Connections',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>💬</Text>,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>👤</Text>,
        }}
      />
    </Tabs>
  );
}
```

- [ ] **Step 2: Create `src/features/conversations/ConversationRow.tsx`**

```typescript
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Conversation, User } from '@/src/models/types';
import { timeAgo } from '@/src/utils/time';

interface Props {
  conversation: Conversation;
  partner: User;
}

export function ConversationRow({ conversation, partner }: Props) {
  return (
    <View style={styles.row}>
      <Avatar name={partner.name} size={50} />
      <View style={styles.text}>
        <Text style={styles.name}>{partner.name}</Text>
        <Text style={styles.last} numberOfLines={1}>
          {conversation.lastMessage || 'Say hello!'}
        </Text>
      </View>
      <Text style={styles.time}>{timeAgo(conversation.lastMessageTimestamp)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 10, paddingHorizontal: Spacing.sm, backgroundColor: Colors.surface, borderRadius: 12, marginBottom: 8 },
  text: { flex: 1 },
  name: { ...Type.label(), color: Colors.textPrimary },
  last: { ...Type.body(14), color: Colors.textSecondary, marginTop: 2 },
  time: { ...Type.micro(), color: Colors.textSecondary },
});
```

- [ ] **Step 3: Create `app/(tabs)/connections.tsx`**

```typescript
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { ConversationRow } from '@/src/features/conversations/ConversationRow';
import type { Conversation } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function Connections() {
  const router = useRouter();
  const { messaging, currentUser, allUsers } = useServices();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!currentUser) return;
      messaging.fetchConversations(currentUser.id).then((c) => {
        setConvs(c);
        setLoaded(true);
      });
    }, [messaging, currentUser]),
  );

  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.title}>Connections</Text>
      {loaded && convs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>No connections yet</Text>
          <Text style={styles.emptySub}>Start swiping to find your people.</Text>
        </View>
      ) : (
        <FlatList
          data={convs}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const partnerID = item.participantIDs.find((id) => id !== currentUser.id);
            const partner = allUsers.find((u) => u.id === partnerID);
            if (!partner) return null;
            return (
              <Pressable onPress={() => router.push(`/chat/${item.id}`)}>
                <ConversationRow conversation={item} partner={partner} />
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  title: { ...Type.headline(32), color: Colors.textPrimary, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  list: { paddingBottom: Spacing.lg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyIcon: { fontSize: 60 },
  emptyTitle: { ...Type.headline(22), color: Colors.textPrimary },
  emptySub: { ...Type.body(), color: Colors.textSecondary },
});
```

- [ ] **Step 4: Create `app/(tabs)/profile.tsx`**

```typescript
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { IntentCategoryIcons, IntentCategoryLabels } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function Profile() {
  const { currentUser } = useServices();
  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Avatar name={currentUser.name} size={100} />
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
  name: { ...Type.headline(28), color: Colors.textPrimary, marginTop: Spacing.sm },
  badge: { backgroundColor: 'rgba(108, 99, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.chip },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.md },
  stat: { alignItems: 'center', gap: 4 },
  statValue: { ...Type.headline(22), color: Colors.textPrimary },
  statLabel: { ...Type.micro(), color: Colors.textSecondary },
});
```

- [ ] **Step 5: Commit**

```bash
git add app/(tabs) src/features/conversations/ConversationRow.tsx
git commit -m "feat: add tabs layout, connections, and profile screens"
```

---

## Task 16 — Chat Screen

**Files:**
- Create: `src/features/conversations/useChat.ts`
- Create: `app/chat/[id].tsx`

- [ ] **Step 1: Create `src/features/conversations/useChat.ts`**

```typescript
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    messaging.fetchConversations(currentUser.id).then((all) => {
      const conv = all.find((c) => c.id === conversationID) ?? null;
      setConversation(conv);
    });
    messaging.fetchMessages(conversationID).then(setMessages);
  }, [conversationID, currentUser, messaging]);

  const send = async (text?: string) => {
    if (!currentUser || sendingRef.current) return;
    const content = (text ?? input).trim();
    if (!content) return;
    sendingRef.current = true;
    setInput('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const msg = await messaging.sendMessage(content, conversationID, currentUser.id);
    setMessages((prev) => [...prev, msg]);
    sendingRef.current = false;
  };

  const showPrompts = messages.filter((m) => !m.isPrompt).length === 0;
  const prompts = conversation?.assignedPrompts ?? [];

  return { conversation, messages, input, setInput, send, showPrompts, prompts };
}
```

- [ ] **Step 2: Create `app/chat/[id].tsx`**

```typescript
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useChat } from '@/src/features/conversations/useChat';
import type { Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentUser, allUsers } = useServices();
  const chat = useChat(id);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    if (chat.messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [chat.messages.length]);

  if (!currentUser) return null;

  const partnerID = chat.conversation?.participantIDs.find((p) => p !== currentUser.id);
  const partner = allUsers.find((u) => u.id === partnerID);

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen options={{ title: partner?.name ?? 'Chat' }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          data={chat.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <MessageBubble msg={item} isMe={item.senderID === currentUser.id} />}
        />
        {chat.showPrompts && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prompts}>
            {chat.prompts.map((p) => (
              <Pressable key={p} onPress={() => chat.setInput(p)}>
                <View style={styles.promptChip}>
                  <Text style={styles.promptText} numberOfLines={2}>
                    {p}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <View style={styles.inputRow}>
          <TextInput
            value={chat.input}
            onChangeText={chat.setInput}
            placeholder="Message…"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={() => chat.send()}
            disabled={chat.input.trim().length === 0}
            style={styles.sendBtn}>
            <Text style={[styles.sendIcon, chat.input.trim().length === 0 && { color: Colors.textSecondary }]}>
              ↑
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({ msg, isMe }: { msg: Message; isMe: boolean }) {
  return (
    <View style={[styles.bubbleRow, isMe ? styles.alignRight : styles.alignLeft]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
        <Text style={styles.bubbleText}>{msg.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  list: { padding: Spacing.sm, gap: Spacing.xs },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  alignRight: { justifyContent: 'flex-end' },
  alignLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', paddingHorizontal: Spacing.sm, paddingVertical: 10, borderRadius: 16 },
  bubbleMe: { backgroundColor: Colors.accent },
  bubbleThem: { backgroundColor: Colors.surface },
  bubbleText: { ...Type.body(), color: Colors.textPrimary },
  prompts: { padding: Spacing.xs, gap: Spacing.xs },
  promptChip: {
    backgroundColor: 'rgba(108, 99, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.chip,
    maxWidth: 220,
  },
  promptText: { ...Type.micro(), color: Colors.accent },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    color: Colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Type.body(),
  },
  sendBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: Colors.accent, fontSize: 28, fontWeight: '700' },
});
```

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/useChat.ts app/chat/[id].tsx
git commit -m "feat: add chat screen with prompts and keyboard handling"
```

---

## Task 17 — README + Run Verification

**Files:**
- Create: `README.md`

- [ ] **Step 1: Replace `README.md`**

```markdown
# Arete (React Native / Expo)

Networking/matching MVP. Develop on Windows, ship to iOS App Store via EAS Build — no Mac required.

## Run on your iPhone (live, with hot reload)

```bash
cd arete_rn
npm install        # if not already
npm start
```

In the terminal, scan the QR code with the **Expo Go** app on your iPhone (free, in the App Store). The app loads instantly; saved file changes hot-reload.

> First launch shows the 6-step onboarding flow. Subsequent launches go straight to the main tabs.

## Ship to App Store (no Mac)

1. Create an Expo account at https://expo.dev (free).
2. Install EAS CLI: `npm install -g eas-cli`
3. Log in: `eas login`
4. Initialize: `eas build:configure`
5. Build for iOS: `eas build --platform ios`
   - First time, EAS prompts for an Apple Developer account ($99/year, separate purchase) and walks through certificates.
   - Builds run on Expo's macOS servers; takes ~20 min.
6. Submit: `eas submit --platform ios --latest`

That's the whole pipeline. No Mac, no Xcode.

## Project structure

```
app/                    expo-router routes (file-based)
  ├─ index.tsx          splash → onboarding or tabs
  ├─ onboarding/        6-step profile setup
  ├─ (tabs)/            Discover, Connections, Profile
  └─ chat/[id].tsx      individual conversation
src/
  ├─ models/            TypeScript types
  ├─ constants/         theme, prompts, config
  ├─ services/          mock service layer + Context provider
  ├─ components/        reusable UI bits
  ├─ features/          per-feature hooks & components
  └─ utils/             time/date helpers
```

## Mock data

All data is in-memory and seeded from `src/services/mockData.ts`:
- 10 seed users
- Pre-existing match between Alex (current user) and Sam (swipe right on Sam to demo the match flow)
- 1 seed conversation visible in Connections

There is no backend. To wire up a real one (Firebase, Supabase, your own API), swap the `MockAuth`/`MockMatching`/`MockMessaging` classes in `src/services/ServicesContext.tsx` for live implementations of the same interfaces — no UI changes required.
```

- [ ] **Step 2: Run app and smoke-test**

```bash
npm start
```

Open Expo Go on iPhone → scan QR → verify:
- Onboarding renders, progress bar visible from step 2 onward
- Bio step requires ≥50 chars
- Preview shows your card
- Submitting drops into Discover tab
- Swipe right on Sam (he's seeded to like you back) → match overlay
- Tap Connections → see existing conversation with Sam
- Open chat → prompt chips show (on the auto-created conversation from the new match)
- Send a message → it appears at the bottom

If anything errors, the Expo Go app shows a red box with the error — copy that error text for fixing.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README with run + EAS Build instructions"
```
