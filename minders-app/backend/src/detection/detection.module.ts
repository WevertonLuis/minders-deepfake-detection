import { Module } from '@nestjs/common';
import { DetectionService } from './detection.service';
import { BaselineProvider } from './providers/baseline.provider';
import { HiveProvider } from './providers/hive.provider';
import { SensityProvider } from './providers/sensity.provider';

@Module({
  providers: [DetectionService, BaselineProvider, HiveProvider, SensityProvider],
  exports: [DetectionService],
})
export class DetectionModule {}
