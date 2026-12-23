import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  plan: 'free' | 'premium';
  plan_expires_at: Date | null;
  created_at: Date;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'premium';
  planExpiresAt: string | null;
  createdAt: string;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    plan: row.plan,
    planExpiresAt: row.plan_expires_at ? new Date(row.plan_expires_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  async create(email: string, name: string, passwordHash: string): Promise<UserRow> {
    const id = randomUUID();
    const { rows } = await this.db.query<UserRow>(
      `INSERT INTO users (id, email, name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, email.toLowerCase().trim(), name.trim(), passwordHash],
    );
    return rows[0];
  }

  findByEmail(email: string): Promise<UserRow | null> {
    return this.db.one<UserRow>('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
  }

  findById(id: string): Promise<UserRow | null> {
    return this.db.one<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
  }

  async setPlan(userId: string, plan: 'free' | 'premium', expiresAt: Date | null): Promise<void> {
    await this.db.query('UPDATE users SET plan = $1, plan_expires_at = $2 WHERE id = $3', [plan, expiresAt, userId]);
  }

  /** Um plano premium vencido volta a valer como gratuito. */
  effectivePlan(user: UserRow): 'free' | 'premium' {
    if (user.plan !== 'premium') return 'free';
    if (!user.plan_expires_at) return 'premium';
    return new Date(user.plan_expires_at).getTime() > Date.now() ? 'premium' : 'free';
  }
}
