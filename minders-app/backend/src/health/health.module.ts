import { Module } from '@nestjs/common';
import { DetectionModule } from '../detection/detection.module';
import { QueueModule } from '../queue/queue.module';
import { HealthController } from './health.controller';

@Module({
  imports: [QueueModule, DetectionModule],
  controllers: [HealthController],
})
export class HealthModule {}
