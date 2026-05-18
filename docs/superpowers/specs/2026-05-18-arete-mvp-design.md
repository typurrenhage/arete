# Arete App — MVP Design Spec
**Date:** 2026-05-18  
**Status:** Approved

---

## Overview

Arete is a professional/interest-based matching app for iOS. Users match with others based on shared tags and intentions — 3 curated matches per week, quality over quantity. UX is swipe-based (Tinder feel), intent is professional (LinkedIn/Bumble BFF energy).

This spec covers the **MVP** — mock-first, no Firebase, fully functional in simulator. Firebase drops in as a second pass by swapping service implementations.

---

## Architecture

**Pattern:** MVVM + Protocol-based service layer  
**UI:** SwiftUI (iOS 16+), dark mode only  
**State:** `@StateObject` / `@ObservedObject` ViewModels, `@AppStorage` for onboarding persistence  
**Concurrency:** async/await throughout

### Service Layer

Each service is defined as a protocol. Mock implementations live in `Services/Mock/`. Firebase implementations are stubbed as empty files in `Services/Firebase/` — ready to fill in next iteration.

```
AuthServiceProtocol        → MockAuthService
MatchingServiceProtocol    → MockMatchingService
MessagingServiceProtocol   → MockMessagingService
```

A top-level `AppServices` class (injected as `@EnvironmentObject`) holds the live instances. Switching mock → Firebase means changing one initializer in `AppMain.swift`.

### ViewModels depend only on protocols — never concrete types.

---

## MVP Scope

### IN
- Full 7-step onboarding flow with `@AppStorage` resume and all validation
- Auto-sign-in as a seeded mock user (no login screen for MVP). First launch → onboarding flow. Completing onboarding writes to `MockAuthService` and sets an `@AppStorage` flag (`hasCompletedOnboarding`). Subsequent launches skip onboarding and go directly to `MainTabView`.
- Swipe/Discover: draggable card stack, match detection, weekly limit (local counter)
- Conversations list + basic chat with prompt chips on new conversations
- Profile view (read-only)
- Tab bar: Discover / Connections / Profile
- Full design system: dark theme, colors, typography, spacing per spec

### OUT (next iteration)
- Firebase (Auth, Firestore, Storage, Functions)
- Push notifications
- Report/Block flow
- Meeting nudge inline card
- Profile edit
- Image upload (placeholder avatar shown)
- Animated confetti on match success (plain overlay for MVP)

---

## File Structure

```
AreteApp/
├── App/
│   ├── AreteApp.swift            # @main, injects AppServices
│   └── AppServices.swift         # ServiceLocator — swap mock↔Firebase here
├── Models/
│   ├── User.swift
│   ├── Match.swift
│   ├── Message.swift
│   └── Conversation.swift
├── Services/
│   ├── Protocols/
│   │   ├── AuthServiceProtocol.swift
│   │   ├── MatchingServiceProtocol.swift
│   │   └── MessagingServiceProtocol.swift
│   ├── Mock/
│   │   ├── MockAuthService.swift
│   │   ├── MockMatchingService.swift
│   │   ├── MockMessagingService.swift
│   │   └── MockData.swift         # Seed users, matches, messages
│   └── Firebase/                  # Stubbed — fill in next iteration
│       ├── FirebaseAuthService.swift
│       ├── FirebaseMatchingService.swift
│       └── FirebaseMessagingService.swift
├── Core/
│   ├── Onboarding/
│   │   ├── OnboardingCoordinator.swift
│   │   ├── OnboardingStep1_Welcome.swift
│   │   ├── OnboardingStep2_Name.swift
│   │   ├── OnboardingStep3_Photo.swift
│   │   ├── OnboardingStep4_Tags.swift
│   │   ├── OnboardingStep5_Intent.swift
│   │   ├── OnboardingStep6_Bio.swift
│   │   └── OnboardingStep7_Preview.swift
│   ├── Main/
│   │   └── MainTabView.swift
│   ├── Discover/
│   │   ├── DiscoverView.swift
│   │   ├── DiscoverViewModel.swift
│   │   ├── CardView.swift
│   │   ├── CardStackView.swift
│   │   └── MatchSuccessOverlay.swift
│   ├── Conversations/
│   │   ├── ConversationsListView.swift
│   │   ├── ConversationsViewModel.swift
│   │   ├── ChatView.swift
│   │   └── ChatViewModel.swift
│   └── Profile/
│       └── ProfileView.swift
├── Components/
│   ├── TagChipView.swift
│   ├── AvatarView.swift
│   ├── PrimaryButton.swift
│   └── CountdownTimerView.swift
└── Utilities/
    ├── Constants.swift
    ├── DesignSystem.swift         # Colors, fonts, spacing
    └── Extensions.swift
```

---

## Data Models

### User
```swift
struct User: Codable, Identifiable {
    let id: String
    var name: String
    var profileImageURL: String?
    var bio: String                  // max 300 chars
    var tags: [String]               // max 10
    var intent: String
    var intentCategory: IntentCategory
    var weeklyMatchCount: Int        // 0–3, resets Wednesday 7pm
    var matchedUserIDs: [String]
    var passedUserIDs: [String]
    var isActive: Bool
}

enum IntentCategory: String, Codable, CaseIterable {
    case cofounder = "Looking for a Cofounder"
    case brainstorm = "Brainstorming Partner"
    case accountability = "Accountability Partner"
    case justChat = "Just Chatting"
    case mentorship = "Mentorship"
    case collaboration = "Collaboration"
}
```

### Match
```swift
struct Match: Codable, Identifiable {
    let id: String
    let userIDs: [String]
    let createdAt: Date
    var conversationID: String
}
```

### Message
```swift
struct Message: Codable, Identifiable {
    let id: String
    let senderID: String
    let text: String
    let timestamp: Date
    var isPrompt: Bool
}
```

### Conversation
```swift
struct Conversation: Codable, Identifiable {
    let id: String
    var participantIDs: [String]
    var lastMessage: String
    var lastMessageTimestamp: Date
    var assignedPrompts: [String]    // 3 randomly assigned from prompt bank
}
```

---

## Service Protocols

```swift
protocol AuthServiceProtocol {
    var currentUser: User? { get }
    func signIn() async throws -> User        // Mock: returns seed user instantly
}

protocol MatchingServiceProtocol {
    func fetchCandidates(for user: User) async throws -> [User]
    func swipeRight(on candidateID: String, currentUserID: String) async throws -> Match?  // Returns Match if mutual, nil otherwise. Service mutates in-memory weeklyMatchCount.
    func swipeLeft(on candidateID: String, currentUserID: String) async throws
}

protocol MessagingServiceProtocol {
    func fetchConversations(for userID: String) async throws -> [Conversation]
    func fetchMessages(for conversationID: String) async throws -> [Message]
    func sendMessage(_ text: String, in conversationID: String, from senderID: String) async throws -> Message
}
```

---

## Matching Algorithm (Mock)

```swift
func scoreUser(_ candidate: User, against current: User) -> Int {
    var score = 0
    let sharedTags = Set(candidate.tags).intersection(Set(current.tags))
    score += sharedTags.count * 10
    if candidate.intentCategory == current.intentCategory { score += 5 }
    return score
}
// Filter: exclude matched, passed, own ID. Sort by score. Return top 10.
```

---

## Onboarding

- 7 steps, progress bar always visible (stays at 95% on final step, animates to 100% on submit)
- Each step stored to `@AppStorage` immediately — resume on relaunch
- Validation per step (name required, min 3 tags, bio 50–300 chars, intent required)
- Psychological hooks per spec (identity affirmation after 3 tags, effort cue on bio step)
- On submit: writes profile to `MockAuthService`, navigates to `MainTabView`

---

## Swipe / Discover Screen

- Card stack: top card fully visible, 2 cards peeking behind
- Drag gesture: rotate up to 15°, show CONNECT (green) / PASS (red) label past 100pt threshold
- Spring animation back to center if below threshold
- On swipe right: call `swipeRight` — if mutual like, show `MatchSuccessOverlay`
- Match limit: if `weeklyMatchCount >= 3`, show locked state with countdown to next Wednesday 7pm
- Empty deck: friendly message + edit-tags suggestion

---

## Chat

- Prompt chips shown above input bar when conversation has 0 messages (3 from hardcoded bank of 20)
- Chips disappear after first real message sent
- Own messages: right-aligned, accent color. Partner messages: left-aligned, gray.
- Send button active only when text non-empty

---

## Design System

| Token | Value |
|---|---|
| Background | `#0A0A0A` |
| Surface | `#141414` |
| Surface2 | `#1E1E1E` |
| Accent | `#6C63FF` |
| AccentSecondary | `#FF6584` |
| Success | `#43D9A2` |
| Text Primary | `#FFFFFF` |
| Text Secondary | `#8A8A8A` |
| Corner radius (cards) | 20pt |
| Corner radius (buttons) | 14pt |
| Corner radius (chips) | 8pt |
| Spacing grid | 8pt |
| Button height | 56pt |

Typography: SF Pro Rounded Bold (headlines), SF Pro Text Regular (body)  
Animations: spring(stiffness: 300, damping: 30) for cards, 0.3s ease for transitions

---

## Constants

```swift
struct Constants {
    struct Matching {
        static let weeklyMatchLimit = 3
        static let swipeThreshold: CGFloat = 100
        static let maxRotationDegrees: Double = 15
    }
    struct Profile {
        static let maxTags = 10; static let minTags = 3
        static let maxBioLength = 300; static let minBioLength = 50
        static let maxIntentLength = 200; static let maxNameLength = 30
    }
    struct Prompts {
        static let all: [String] = [ /* 20 prompts from spec */ ]
        static func random3() -> [String] { Array(all.shuffled().prefix(3)) }
    }
}
```

---

## Mock Seed Data

`MockData.swift` seeds 10 users with varied tags, intents, bios. The current user is always `mockUsers[0]`. Seed includes 2 pre-existing conversations with messages so Connections tab is non-empty on first launch.

---

## Firebase Migration Path

To go live:
1. Add `GoogleService-Info.plist` to Xcode project
2. Implement `FirebaseAuthService`, `FirebaseMatchingService`, `FirebaseMessagingService`
3. In `AppServices.swift`, swap `MockXService()` → `FirebaseXService()`
4. No ViewModel or View changes required

---

## Build Order

1. Models + Constants + DesignSystem
2. Service protocols + Mock implementations + seed data
3. AppServices + AreteApp entry point
4. Onboarding (all 7 steps)
5. MainTabView + Discover (card stack + swipe gestures + match logic)
6. Conversations list + Chat
7. Profile view
8. Polish: animations, haptics, empty states
