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
