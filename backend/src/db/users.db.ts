import { Injectable } from '@nestjs/common';
import { User } from '../users/user.entity';

@Injectable()
export class UsersDb {
  private users: Map<string, User> = new Map();

  /**
   * Find user by ID
   */
  findById(id: string): User | undefined {
    return this.users.get(id);
  }

  /**
   * Find user by email
   */
  findByEmail(email: string): User | undefined {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return undefined;
  }

  /**
   * Create a new user
   */
  create(user: Omit<User, 'id' | 'createdAt'>): User {
    const newUser: User = {
      id: this.generateId(),
      ...user,
      createdAt: new Date(),
    };
    this.users.set(newUser.id, newUser);
    return newUser;
  }

  /**
   * Get all users (for testing purposes)
   */
  getAll(): User[] {
    return Array.from(this.users.values());
  }

  /**
   * Generate unique ID (using simple UUID-like approach)
   */
  private generateId(): string {
    return (
      'user_' +
      Math.random().toString(36).substr(2, 9) +
      Date.now().toString(36)
    );
  }
}
