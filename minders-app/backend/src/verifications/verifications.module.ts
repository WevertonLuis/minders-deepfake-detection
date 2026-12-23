import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DetectionModule } from '../detection/detection.module';
import { QueueModule } from '../queue/queue.module';
import { StorageModule } from '../storage/storage.module';
import { UsersModule } from '../users/users.module';
import { RetentionService } from './retention.service';
import { VerificationsController } from './verifications.controller';
import { VerificationsService } from './verifications.service';

@Module({
  imports: [AuthModule, UsersModule, StorageModule, DetectionModule, QueueModule],
  controllers: [VerificationsController],
  providers: [VerificationsService, RetentionService],
  exports: [VerificationsService],
})
export class VerificationsModule {}
