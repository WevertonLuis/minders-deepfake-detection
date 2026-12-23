import { Controller, Get, Inject } from '@nestjs/common';
import { AppConfig, CONFIG } from '../config/configuration';
import { DatabaseService } from '../database/database.service';
import { DetectionService } from '../detection/detection.service';
import { QueueService } from '../queue/queue.service';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly queue: QueueService,
    private readonly detection: DetectionService,
  ) {}

  @Get()
  async health() {
    let database = 'down';
    try {
      await this.db.query('SELECT 1');
      database = 'up';
    } catch {
      database = 'down';
    }

    const provider = this.detection.activeProvider();
    return {
      status: database === 'up' ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      database: { status: database, driver: this.db.driver },
      queue: { driver: this.queue.driver, concurrency: this.config.queue.concurrency },
      detection: { provider: provider.name, version: provider.version, trainedModel: provider.name !== 'baseline' },
      storage: { driver: this.config.storage.driver, retentionHours: this.config.storage.retentionHours },
      freeMonthlyLimit: this.config.quota.freeMonthlyLimit,
    };
  }
}
