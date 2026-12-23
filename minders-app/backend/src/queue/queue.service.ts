import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { AppConfig, CONFIG } from '../config/configuration';

export interface AnalysisJob {
  verificationId: string;
}

export type JobHandler = (job: AnalysisJob) => Promise<void>;

/**
 * Fila de processamento assíncrono.
 *
 * A análise de mídia não pode bloquear a requisição HTTP: o app envia o arquivo,
 * recebe 202 com um id, e consulta o resultado depois. Dois drivers:
 *
 *  - `memory` (padrão): fila em processo, com limite de concorrência. Suficiente
 *    para uma instância e é o que permite rodar tudo sem Redis instalado.
 *  - `bullmq`: ativado quando REDIS_URL existe. Mesma interface, mas a fila passa
 *    a ser compartilhada entre instâncias e sobrevive a reinício do processo.
 *
 * Em ambos os casos o estado de cada job também vive na tabela `verifications`,
 * então o histórico e o polling do app não dependem do driver escolhido.
 */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private handler: JobHandler | null = null;

  private readonly pending: AnalysisJob[] = [];
  private running = 0;
  private bullQueue: any = null;
  private bullWorker: any = null;

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  get driver(): 'memory' | 'bullmq' {
    return this.config.queue.driver;
  }

  /** Registrado pelo VerificationsService na subida da aplicação. */
  async setHandler(handler: JobHandler): Promise<void> {
    this.handler = handler;
    if (this.driver === 'bullmq') await this.startBull();
  }

  private async startBull(): Promise<void> {
    if (this.bullWorker) return;
    try {
      const { Queue, Worker } = await import('bullmq');
      const connection = { url: this.config.queue.redisUrl! };
      this.bullQueue = new Queue('minders-analysis', { connection } as any);
      this.bullWorker = new Worker(
        'minders-analysis',
        async (job: any) => {
          await this.handler?.(job.data as AnalysisJob);
        },
        { connection, concurrency: this.config.queue.concurrency } as any,
      );
      this.logger.log('Fila: BullMQ (Redis)');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `REDIS_URL está configurado mas o BullMQ não pôde iniciar (${message}). Instale com "npm i bullmq" ou remova REDIS_URL para usar a fila em memória.`,
      );
      throw error;
    }
  }

  async enqueue(job: AnalysisJob): Promise<void> {
    if (this.driver === 'bullmq' && this.bullQueue) {
      await this.bullQueue.add('analyze', job, {
        attempts: 2,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      });
      return;
    }
    this.pending.push(job);
    this.drain();
  }

  private drain(): void {
    while (this.running < this.config.queue.concurrency && this.pending.length > 0) {
      const job = this.pending.shift()!;
      this.running++;
      void this.run(job).finally(() => {
        this.running--;
        this.drain();
      });
    }
  }

  private async run(job: AnalysisJob): Promise<void> {
    if (!this.handler) {
      this.logger.error('Job recebido antes do handler ser registrado.');
      return;
    }
    try {
      await this.handler(job);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Falha ao processar verificação ${job.verificationId}: ${message}`);
    }
  }

  /** Usado nos testes e no encerramento: espera a fila em memória esvaziar. */
  async drained(timeoutMs = 60000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while ((this.pending.length > 0 || this.running > 0) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.bullWorker?.close();
    await this.bullQueue?.close();
  }
}
