import type { Match, User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import type { MatchingService } from './types';
import { seedUsers } from './mockData';

type Action = 'like' | 'pass';

export class MockMatching implements MatchingService {
  private users: User[];
  private swipes: Map<string, Map<string, Action>> = new Map();

  constructor(users: User[] = seedUsers) {
    this.users = users.map((u) => ({ ...u }));
    for (const u of this.users) {
      const m = new Map<string, Action>();
      u.matchedUserIDs.forEach((id) => m.set(id, 'like'));
      u.passedUserIDs.forEach((id) => m.set(id, 'pass'));
      this.swipes.set(u.id, m);
    }
  }

  registerCurrentUser(user: User): void {
    const idx = this.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      // Preserve any swipes the user has made in this session by keeping the existing swipes map.
      this.users[idx] = { ...user };
    } else {
      this.users.unshift({ ...user });
      const m = new Map<string, Action>();
      user.matchedUserIDs.forEach((id) => m.set(id, 'like'));
      user.passedUserIDs.forEach((id) => m.set(id, 'pass'));
      this.swipes.set(user.id, m);
    }
  }

  async fetchCandidates(forUser: User): Promise<User[]> {
    // Exclude self and anyone the user has already swiped on. Do NOT exclude capped users —
    // they stay visible so other users can queue pending right-swipes for next reset.
    const excluded = new Set<string>([forUser.id, ...forUser.matchedUserIDs, ...forUser.passedUserIDs]);
    return this.users
      .filter((u) => !excluded.has(u.id) && u.isActive)
      .sort((a, b) => this.score(b, forUser) - this.score(a, forUser));
  }

  async swipeRight(candidateID: string, currentUserID: string): Promise<Match | null> {
    const me = this.users.find((u) => u.id === currentUserID);
    if (!me) return null;

    // Block: at cap → right-swipes do nothing, not even recorded.
    if (me.weeklyMatchCount >= MatchingConfig.weeklyLimit) return null;

    // Record the swipe — this queues a "like" even if the candidate can't accept right now.
    this.recordSwipe(currentUserID, candidateID, 'like');

    // Candidate capped: swipe is queued (recorded above) but no match created.
    const candidate = this.users.find((u) => u.id === candidateID);
    if (!candidate || candidate.weeklyMatchCount >= MatchingConfig.weeklyLimit) return null;

    // Mutual check
    const candidateLikedMe = this.swipes.get(candidateID)?.get(currentUserID) === 'like';
    if (!candidateLikedMe) return null;

    // Confirmed match: increment both parties' weekly counts and create the Match object.
    this.bumpMatchCount(currentUserID);
    this.bumpMatchCount(candidateID);

    const convID = `conv_${Math.random().toString(36).slice(2, 10)}`;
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
      this.users[idx] = {
        ...this.users[idx],
        passedUserIDs: [...this.users[idx].passedUserIDs, candidateID],
      };
    }
  }

  getPendingLikeCount(userID: string): number {
    let count = 0;
    for (const [swiperID, m] of this.swipes.entries()) {
      if (swiperID === userID) continue;
      if (m.get(userID) !== 'like') continue;
      const myResponse = this.swipes.get(userID)?.get(swiperID);
      // Pending means: they liked me AND I haven't decided yet (no swipe recorded from me on them).
      // A 'pass' from me means I've responded; a 'like' from me means it's already a match — neither is pending.
      if (myResponse === undefined) count++;
    }
    return count;
  }

  private recordSwipe(swiperID: string, targetID: string, action: Action) {
    if (!this.swipes.has(swiperID)) this.swipes.set(swiperID, new Map());
    this.swipes.get(swiperID)!.set(targetID, action);
  }

  private bumpMatchCount(userID: string) {
    const idx = this.users.findIndex((u) => u.id === userID);
    if (idx >= 0) {
      this.users[idx] = {
        ...this.users[idx],
        weeklyMatchCount: this.users[idx].weeklyMatchCount + 1,
      };
    }
  }

  private score(candidate: User, current: User): number {
    const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
    let s = shared * 10;
    if (candidate.intentCategory === current.intentCategory) s += 5;
    return s;
  }
}
