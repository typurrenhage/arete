# Arete — Connection Lifecycle & Expansion Design

**Date:** 2026-06-08
**Status:** Design approved in brainstorm; pending spec review → implementation plan
**Author:** Ty Purrenhage (+ Claude)
**Frameworks applied:** B=MAP / improve-retention · UX Heuristics (Krug + Nielsen) · Design of Everyday Things (Norman) · Microinteractions (Saffer) · Refactoring UI

---

## 1. Problem

Arete is excellent at *getting to* a connection (mutual swipe → match → standing-question unlock → chat is ~5 taps and well-prompted). It has **no mechanism to sustain a connection after it forms.** Realtime chat + a single push notification is the entire post-match surface. Two features that would fight fizzle already exist in code but are switched **off**:

- `FeatureFlags.SHOW_MEET_NUDGE = false` — escalate to meeting after 3 days
- `FeatureFlags.SHOW_LEGACY_PROMPTS = false` — conversation starters

(See [src/constants/config.ts](src/constants/config.ts).)

So "connections fizzle like a free Discord" is not a risk — it is the current default. There is no anchored reason to return to a *specific* person, no signal of whether a connection is alive, and no way to expand the graph through trust.

### The five lenses converge on one diagnosis

| Lens | Weak point that causes fizzle | Now → Target |
|---|---|---|
| **B=MAP** | No anchored prompt to return to a person; no celebration loop; relies on the post-match motivation spike that always recedes | Sustain 2 → 8 |
| **UX Heuristics** | "Friends" tab fails the Trunk Test *for the relationship*: no visibility of warm/cold, no "your turn" | Relationship 4 → 8 |
| **Everyday Things** | Wide Gulf of Execution post-match: "I matched — now what do I *do*?" No signifier for what sustains a connection | 3 → 8 |
| **Microinteractions** | Match has no signature moment; the relationship has no loops — feels identical on day 1 and day 30 | 3 → 8 |
| **Refactoring UI** | Friends/chat is flat — every conversation looks equal regardless of health; the context card (best asset) is under-used | 5 → 8 |

---

## 2. Unifying thesis

> **Arete is the anti-free-for-all. Every connection — 1:1 or group — is earned, scarce, and tended. Nothing is open, nothing is random, nothing is noise.**

This emerged from two founder insights:
1. **Friction belongs on *maintaining* a connection, not on *creating* one.** Buy-in is investment in the relationship after it forms, never a gate at the door.
2. **Open + big + random = no buy-in = fizzle** (the free-Discord failure). Masterminds work because cost filters for committed people. Good small groups are few, committed, and genuinely beneficial.

Both the 1:1 cap (3/week) and group access (invite-only, earned) are the *same lever* — scarcity/investment — applied at two scales. This is the product's spine.

---

## 3. North star

A **two-tier** star (the two founder goals are sequential, not competing):

| Tier | Definition (measurable) | Role |
|---|---|---|
| **Primary — "Living connection"** | Both people sent a message on **3+ separate days** | The daily optimization target; the direct antidote to fizzle; matches the "real conversations" tagline; fully trackable in-app. |
| **Aspirational — "Graduated connection"** | A call/IRL meet happened | Strongest-connection tier; **earned + opt-in**, surfaced only to already-warm pairs, never pushed. |

---

## 4. Guardrails (hard constraints on every initiative)

- **Friction stays OFF creating a connection.**
- **Everything is 1:1 or small-group and private.** No feed, no public profiles-with-counts, no posts, no leaderboards, no "X viewed you," no doomscroll surface. ("No noise" = nothing in the app but the connections themselves.)
- **No public group chats. No directory. No discovery.** A Circle lives only in its members' inboxes and is join-by-invite only — enforced at the DB layer.
- **Escalation is mutual + signal-gated + face-saving.** No one can be visibly rejected.
- **Calm, recoverable, never anxious.** No "Don't lose your streak!" dark patterns. A cooling connection is normal and revivable, not a failure.

---

## 5. Scope decisions

**In scope (first build):** the 1:1 connection lifecycle — Phase 0 + Phase 1 below.
**In scope (deliberate fast-follows):** Graduation nudge (D1), Introductions, Circles.
**Deferred (spec-first, not on a delegated guess):**
- **C3 private warmth indicator** — the one mechanic that can tip into streak-anxiety; needs a tight standalone spec before committing.
- **C1(b) per-connection deepening ritual** — evolution of the weekly beat once (a) proves out.

**Out of scope:** paid Circles (not being considered right now).

---

## 6. The connection lifecycle (1:1 layer)

Organized by the stages a connection moves through. Recommended option is **bold**.

### Stage 1 — CREATE (refine only)

**A1 · Match signature moment.** Give the mutual-match overlay ([src/features/discover/MatchOverlayScreen.tsx](src/features/discover/MatchOverlayScreen.tsx)) a small branded celebration (B=MAP celebration + Saffer signature moment), with the **shared tags as the visual hero** (Refactoring UI hierarchy — the "why you two" proof).
- Options: **(a) α mark animates in + shared-tags emphasized** · (b) richer motion/haptic · (c) leave as-is.

**A2 · One-tap unlock.** The standing-question gate ([app/match/[id]/unlock.tsx](app/match/[id]/unlock.tsx)) is friction at peak motivation, but it is also the investment mechanic and powers the context card. Keep it; de-cost the re-answer.
- Options: **(a) pre-fill saved answer + one-tap "Use this & open chat"** · (b) fully skippable · (c) keep mandatory typing.

### Stage 2 — OPEN (the blank-page problem)

**B1 · A shared, reusable opener (the app generates nothing).** *Replaces the earlier "generate per-pair openers" idea.* There is **one global conversation prompt** active for a set period (e.g. a week), pinned as the starter in every new chat. You write your answer **once**, reuse it across conversations via one-tap "use my answer," and refine it anytime — every future chat gets the improved version.
- **Rationale (founder):** a reused, iterated answer beats a freshly-authored-per-chat one — more thought goes in, and it removes the repetitive blank-page tax of crafting a new opener for every match. The app's only job is to rotate the prompt and store the reusable answer (same pattern as the existing standing question).
- **This is the same single rotating prompt as C1** — at *new*-conversation time it's the opener; when it rotates it re-surfaces in *existing* living connections as the beat. One mechanism, two moments.
- B=MAP: collapses the opener to a one-tap Starter Step while *raising* quality. Norman: the pinned prompt is the signifier for "what to do here." Reuses `SHOW_LEGACY_PROMPTS` plumbing ([app/chat/[id].tsx](app/chat/[id].tsx)).

**B2 · Elevate the context card.** The two standing answers are the best "comfortable texting" asset. Pin it, give it real visual weight, make it the launch point for B1.
- Options: **(a) persistent pinned + collapsible** · (b) show once at top.

### Stage 3 — SUSTAIN (the core gap)

**C1 · The weekly shared beat** *(headline)*. **The same single rotating prompt as B1** — when it rotates (set period) the new prompt re-surfaces in existing living connections as a fresh, shared thing to respond to. A **mutual anchor moment** (Tiny Habits) so the relationship doesn't depend on one person to restart it. Reuses `standing_questions` rotation pattern ([supabase/17_redesign_reset_and_standing_question.sql](supabase/17_redesign_reset_and_standing_question.sql)).
- **Decision: (a) global prompt, same for everyone, rotating on a set cadence.** (b) per-connection deepening = deferred.

**C2 · Tap-back reactions** *(the tiniest sustain behavior)*. One-tap reactions on messages. When someone has nothing to write, a tap keeps the thread warm instead of letting it die (B=MAP Starter Step). Private, 1:1.
- Options: **(a) small reaction set, tap-and-hold** · (b) double-tap ❤ only.

**C3 · Private warmth signal** — **DEFERRED** (spec-first; risk of streak-anxiety).

**C4 · Scarcity framing.** Present the inbox as a small tended garden ("your living connections"), not an inbox. Mostly copy + ordering.

### Stage 4 — GRADUATE (gentle escalation)

**D1 · Mutual, signal-gated meet/Zoom.** Reimagine the dormant `SHOW_MEET_NUDGE`. The old version fired on a **timer** (mistimed → bad feelings). Instead, surface "I'd be up for meeting" **only when both signals are warm**, as a **double-opt-in reveal — like the match itself**: if you express interest and they don't, it quietly never surfaces as a rejection.
- **Built (Phase 2, migration 23):** warm gate = **both messaged on 2+ distinct days** (founder choice); **reveal-only — no scheduling helper** (founder choice: just celebrate the mutual interest, coordinate freely in chat). Stored as `matches.user_a/b_meet_at`; mutual-state push fires once; reveal is live via matches realtime.
- Options chosen: **(c) mutual double-opt-in reveal** · (b) gentle one-sided when warm · (a) old timer (rejected).

### Stage 5 — TEND (the Friends tab)

**E1 · Friends tab redesign around health.** Today it is a flat last-message list ([app/(tabs)/connections.tsx](app/(tabs)/connections.tsx)). Add **"your turn / their turn"** (Nielsen visibility-of-status), surface this week's beat, and use hierarchy so living connections read differently from cooling ones.
- Options: **(a) health-aware: living / new / cooling + "your turn" badge** · (b) ritual-first · (c) keep last-message sort.

**E2 · Event-based re-engagement (not time-spam).** Add anchor-based push only: "Your weekly question with [name] is ready" — never "We miss you!". Respects prompt fatigue.
- Options: **(a) ritual + "your turn" notifications, user-controllable** · (b) none.

---

## 7. Introductions (expansion via trust — first fast-follow)

A trust-weighted way to create *new 1:1s*. Reuses the match conceptual model, so there is zero new mental model (Nielsen consistency).

- **Trigger:** an "Introduce…" action inside a 1:1 chat — "Know someone [name] should meet?"
- **Flow:** you pick another of *your* connections + optionally a one-line "why you two." Both people get a vouched intro card; **each opts in**; if both say yes → a new 1:1 opens, pre-seeded with your note as its context card. **Face-saving** — if one doesn't bite, it quietly fades; no visible rejection.
- **Why strong (B=MAP):** a vouched connection clears the Action Line far more easily than a cold algorithmic match — trust raises both motivation and confidence. Also a genuine **growth lever** (intros pull in new people and deepen the introducer's bonds).
- **Rules:** you can only introduce people you're connected to; **does not burn the 3/week cap** (intros are higher-trust than the algorithm; gating them would kill the feature); rate-limited against spam.
- **Where it lives (entry points):**
  - **Primary — a connection's profile** ([app/profile/[id].tsx](app/profile/[id].tsx)): an "Introduce [name] to…" button → pick C from your connections → add a one-line *why* → send.
  - **Secondary — inside the 1:1 chat** ([app/chat/[id].tsx](app/chat/[id].tsx)) header/overflow: same action, for when the idea strikes mid-conversation.
  - **Incoming intros → a small "Introductions" section in the Friends tab** ([app/(tabs)/connections.tsx](app/(tabs)/connections.tsx)): shows the voucher + note + the other person's card; accept or pass. Both accept → new 1:1 opens, pre-seeded with the note.
  - **No public surface, no directory.**

---

## 8. Circles (small earned-access groups — second fast-follow)

The founder's three group vignettes ("you should meet this guy" / "small gc to discuss X" / "NYC gc we hang out") reduce to **invite-only small groups oriented toward meeting up**. Built on the "earned access, no money" buy-in stack.

### Hard constraints
- **Invite-only. No public directory, no discovery.** A Circle exists only in its members' inboxes; the only way in is an invite. Enforced at the DB layer (no query returns a Circle you're not a member/invitee of). *This is the load-bearing constraint — it removes the "random people just join" failure that actually kills Discords.*
- **Purpose + cadence bound** — a Circle has a topic or place and a rhythm; its core object is the **next hangout/meetup**, not an endless feed.
- **No size cap; no forced removal.** Members self-govern growth (they decide whether to keep inviting), and no one is ever auto-removed for going quiet. The app imposes the *gate* (invite-only), not the *size* or the *purge*.
- Secondary surface — never competes with the 1:1 core.

### Buy-in rationale
Money works as a commitment device + filter. For Arete the essential filter is **invite-only + a real person vouching you in** — that alone removes the "open, big, random" failure mode the founder identified. Size and ongoing activity are left to members' own judgment rather than enforced by the app, which keeps Circles from ever feeling punitive (consistent with "calm, recoverable, never anxious").

---

## 9. Data model implications

*(Design altitude — exact columns finalized in the implementation plan. New migrations get the next number after 18, per project convention — no `migrations/` subdir.)*

**1:1 sustain layer**
- **Reactions (C2):** new `message_reactions` (message_id, user_id, emoji, created_at); RLS so only conversation participants read/write. Realtime subscription alongside messages.
- **Conversation prompt + beat (B1 + C1, one system):** a rotating `conversation_prompts` table (one active per period) + per-user `prompt_answers` (user_id, prompt_id, answer — the user's *reusable, editable* answer). New chats show the active prompt as the opener with one-tap "use my answer"; on rotation the new prompt re-surfaces in existing living connections as the beat. Reuses the `standing_questions` rotation pattern.
- **Friends-health (E1):** "your turn" = last message sender ≠ me; "living" = both messaged on 3+ distinct days. Compute client-side from messages for MVP, or a DB view if perf requires.

**Introductions**
- `introductions` (id, introducer_id, invitee_a_id, invitee_b_id, note, a_accepted, b_accepted, created_at, resulting_match_id). On both-accept → create match + conversation via the existing creation path. Excluded from `weekly_match_count`. RLS + rate limit.

**Circles**
- `circles` (id, name, topic/place, cadence, created_by, active, created_at) — no `max_members`
- `circle_members` (circle_id, user_id, joined_at) — no active-spot/status logic
- `circle_invites` (circle_id, inviter_id, invitee_id, status, created_at)
- `circle_messages` (circle_id, sender_id, text, created_at)
- **RLS is the enforcement of "no public":** SELECT on `circles` allowed only if the requester is a member or has a pending invite. There is no list-all endpoint.

---

## 10. Recommended sequencing

| Phase | Initiatives | Theme | Notes |
|---|---|---|---|
| **0 — Turn on what's built** | A1, A2, B1, B2 | Stop chats dying at message 0; celebrate the match | Mostly wiring up existing assets/flags |
| **1 — Sustain core** ⭐ | C2, C1(a), C4, E1, E2 | The anti-fizzle engine | The approved first build |
| **2 — Graduate** | D1 + scheduling helper | Warm pairs → calls/IRL, safely | Secondary north star |
| **3 — Introductions** | §7 | Growth via trust | Can move earlier if the growth lever is wanted sooner |
| **4 — Circles** | §8 | Earned-access small groups | After 1:1 retention is proven |
| **Deferred** | C3, C1(b), paid Circles | — | Spec-first when revisited |

---

## 11. Manual gates (founder verifies)

- Apply new SQL migrations in Supabase (numbered after `18_`).
- `npx tsc --noEmit` after each code change (per [AGENTS.md](AGENTS.md)).
- Two-account simulator flow to verify: match → opener → reaction → weekly beat → both-warm meet reveal.
- Branch per feature (`feat/...`) before non-trivial code.

---

## 12. Open questions

- C1 beat cadence/visibility details (every living connection? opt-out?) — finalize in plan.
- Reaction set (which emojis) — small and brand-appropriate.
