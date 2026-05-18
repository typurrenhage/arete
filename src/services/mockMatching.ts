import type { Match, User } from '@/src/models/types';
import { random3Prompts } from '@/src/constants/prompts';
import type { MatchingService } from './types';
import { seedUsers } from './mockData';

type Action = 'like' | 'pass';

export class MockMatching implements MatchingService {
  private users: User[];
  private swipes: Map<string, Map<string, Action>> = new Map();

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

  generatePrompts(): string[] {
    return random3Prompts();
  }
}
