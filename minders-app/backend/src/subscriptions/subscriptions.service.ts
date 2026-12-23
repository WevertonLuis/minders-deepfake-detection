import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { UsersService } from '../users/users.service';

const TRIAL_DAYS = 7;

export interface SubscriptionStatus {
  plan: 'free' | 'premium';
  status: string | null;
  currentPeriodEnd: string | null;
  provider: string | null;
  priceBRL: number;
}

/**
 * Assinatura Premium.
 *
 * O teste grátis de 7 dias é ativado aqui, sem cobrança — é o que o modelo
 * freemium precisa para funcionar de ponta a ponta na entrega. A cobrança em si
 * (Mercado Pago / Stripe) entra como um provedor nesta mesma tabela: o webhook
 * atualiza `status` e `current_period_end`, e o resto da aplicação não muda,
 * porque quem decide o acesso é sempre UsersService.effectivePlan.
 */
@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
  ) {}

  async status(userId: string): Promise<SubscriptionStatus> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado.');

    const subscription = await this.db.one<{
      status: string;
      provider: string;
      current_period_end: Date | null;
    }>('SELECT status, provider, current_period_end FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [
      userId,
    ]);

    return {
      plan: this.users.effectivePlan(user),
      status: subscription?.status ?? null,
      provider: subscription?.provider ?? null,
      currentPeriodEnd: subscription?.current_period_end
        ? new Date(subscription.current_period_end).toISOString()
        : null,
      priceBRL: 39.9,
    };
  }

  async startTrial(userId: string): Promise<SubscriptionStatus> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado.');
    if (this.users.effectivePlan(user) === 'premium') {
      throw new ConflictException('Seu plano Premium já está ativo.');
    }

    const previous = await this.db.one<{ id: string }>(
      "SELECT id FROM subscriptions WHERE user_id = $1 AND provider = 'trial' LIMIT 1",
      [userId],
    );
    if (previous) throw new ConflictException('O teste grátis já foi usado nesta conta.');

    const expiresAt = new Date(Date.now() + TRIAL_DAYS * 86400_000);
    await this.db.query(
      `INSERT INTO subscriptions (id, user_id, provider, provider_reference, status, current_period_end)
       VALUES ($1, $2, 'trial', NULL, 'trialing', $3)`,
      [randomUUID(), userId, expiresAt],
    );
    await this.users.setPlan(userId, 'premium', expiresAt);

    return this.status(userId);
  }

  async cancel(userId: string): Promise<SubscriptionStatus> {
    await this.db.query(
      "UPDATE subscriptions SET status = 'canceled', updated_at = now() WHERE user_id = $1 AND status IN ('trialing', 'active')",
      [userId],
    );
    await this.users.setPlan(userId, 'free', null);
    return this.status(userId);
  }
}
