import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StorageService } from '../storage/storage.service';
import { VerificationsService } from './verifications.service';

/**
 * Politica de retencao: o arquivo enviado e apagado do storage apos a janela
 * configurada (24h por padrao). O laudo continua no banco; so a midia some.
 * Reduz custo de armazenamento e limita a exposicao de material sensivel.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly storage: StorageService,
    private readonly verifications: VerificationsService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async purge(): Promise<void> {
    const removed = await this.storage.purgeExpired();
    if (!removed.length) return;
    await this.verifications.markPurged(removed);
    this.logger.log(`Retencao aplicada em ${removed.length} arquivo(s).`);
  }
}
