import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AppConfig, CONFIG } from '../config/configuration';
import { DatabaseService } from '../database/database.service';
import { PublicUser, toPublicUser, UserRow, UsersService } from '../users/users.service';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const SCRYPT_KEYLEN = 64;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthResponse extends AuthTokens {
  user: PublicUser;
}

/**
 * Autenticação com JWT de acesso + refresh token rotativo.
 *
 * A senha é derivada com scrypt (módulo crypto do próprio Node) — sem
 * dependência nativa para compilar. O refresh token é aleatório, guardado no
 * banco apenas como hash, e é revogado a cada uso (rotação), de modo que um
 * token vazado deixa de valer assim que o legítimo for usado.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly users: UsersService,
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN);
    return `scrypt$${salt}$${derived.toString('hex')}`;
  }

  private async verifyPassword(password: string, stored: string): Promise<boolean> {
    const [algorithm, salt, hash] = stored.split('$');
    if (algorithm !== 'scrypt' || !salt || !hash) return false;
    const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(hash, 'hex');
    if (expected.length !== derived.length) return false;
    return timingSafeEqual(expected, derived);
  }

  private async issueTokens(user: UserRow): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, plan: this.users.effectivePlan(user) },
      { secret: this.config.jwt.accessSecret, expiresIn: this.config.jwt.accessTtl as never },
    );

    const refreshToken = randomBytes(48).toString('base64url');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + this.config.jwt.refreshTtlDays * 86400_000);

    await this.db.query(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [randomUUID(), user.id, tokenHash, expiresAt],
    );

    return { accessToken, refreshToken, expiresIn: this.config.jwt.accessTtl };
  }

  async register(email: string, name: string, password: string): Promise<AuthResponse> {
    const existing = await this.users.findByEmail(email);
    if (existing) throw new ConflictException('Este e-mail já está cadastrado.');

    const passwordHash = await this.hashPassword(password);
    const user = await this.users.create(email, name, passwordHash);
    const tokens = await this.issueTokens(user);
    return { ...tokens, user: toPublicUser(user) };
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await this.users.findByEmail(email);
    if (!user) throw new UnauthorizedException('E-mail ou senha incorretos.');

    const valid = await this.verifyPassword(password, user.password_hash);
    if (!valid) throw new UnauthorizedException('E-mail ou senha incorretos.');

    const tokens = await this.issueTokens(user);
    return { ...tokens, user: toPublicUser(user) };
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const record = await this.db.one<{ id: string; user_id: string; expires_at: Date; revoked_at: Date | null }>(
      'SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1',
      [tokenHash],
    );

    if (!record || record.revoked_at || new Date(record.expires_at).getTime() < Date.now()) {
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }

    // rotação: o token usado é revogado e um novo par é emitido
    await this.db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [record.id]);

    const user = await this.users.findById(record.user_id);
    if (!user) throw new UnauthorizedException('Usuário não encontrado.');

    const tokens = await this.issueTokens(user);
    return { ...tokens, user: toPublicUser(user) };
  }

  async logout(userId: string): Promise<void> {
    await this.db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [
      userId,
    ]);
  }
}
